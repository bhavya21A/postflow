-- Staged migration: deploy with the new Worker, not the legacy OAuth writers.
begin;

-- The entitlement foundation may already exist from the safe owner-grant rollout.
create table if not exists private.apnaflow_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  lifetime_owner boolean not null default false,
  trial_started_at timestamptz,
  paid_until timestamptz
);
alter table private.apnaflow_entitlements enable row level security;
revoke all on private.apnaflow_entitlements from public, anon, authenticated;
grant usage on schema private to service_role;
grant select, insert, update on private.apnaflow_entitlements to service_role;

-- A claim is retained after disconnection (and even account deletion), to prevent
-- reusing the same provider identity for a second trial. Only a verified,
-- support-managed transfer may change the owner. Keep IDs private.
create table private.apnaflow_channel_claims (
  platform public.platform_name not null,
  provider_account_id text not null,
  original_user_id uuid not null,
  claimed_at timestamptz not null default now(),
  primary key (platform, provider_account_id)
);
alter table private.apnaflow_channel_claims enable row level security;
revoke all on private.apnaflow_channel_claims from public, anon, authenticated;

-- Fail safely if existing data requires manual reconciliation. Never pick
-- an arbitrary owner or silently revoke an existing channel.
insert into private.apnaflow_channel_claims(platform, provider_account_id, original_user_id)
select distinct platform, provider_account_id, user_id from public.connected_accounts;

create unique index apnaflow_one_channel_per_platform
on public.connected_accounts(user_id, platform) where status <> 'revoked';
create unique index apnaflow_one_live_channel_owner
on public.connected_accounts(platform, provider_account_id) where status <> 'revoked';

create or replace function public.apnaflow_entitlement(p_user_id uuid, p_start_trial boolean default false)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  e private.apnaflow_entitlements%rowtype;
  result_status text;
begin
  if p_start_trial then
    insert into private.apnaflow_entitlements(user_id, trial_started_at)
    values (p_user_id, now())
    on conflict (user_id) do update set trial_started_at = coalesce(private.apnaflow_entitlements.trial_started_at, excluded.trial_started_at)
    where not private.apnaflow_entitlements.lifetime_owner
      and private.apnaflow_entitlements.paid_until is null
      and private.apnaflow_entitlements.trial_started_at is null;
  end if;
  select * into e from private.apnaflow_entitlements where user_id = p_user_id;
  result_status := case
    when e.lifetime_owner then 'owner'
    when e.paid_until > now() then 'paid'
    when e.trial_started_at + interval '7 days' > now() then 'trial'
    when e.trial_started_at is null and e.paid_until is null then 'not_started'
    else 'expired'
  end;
  return jsonb_build_object('status', result_status, 'trial_ends_at', e.trial_started_at + interval '7 days',
      'paid_until', e.paid_until, 'has_access', result_status in ('owner','paid','trial'));
end $$;

-- The Meta login is permanently tied to one ApnaFlow user. Retain the claim
-- even when every channel is disconnected or the user's auth row is deleted.
-- A Meta app-scoped user ID and the OAuth app ID together identify the login.
create table private.apnaflow_meta_bindings (
  user_id uuid primary key,
  meta_app_id text not null,
  meta_user_id text not null,
  display_name text,
  bound_at timestamptz not null default now(),
  unique (meta_app_id,meta_user_id)
);
alter table private.apnaflow_meta_bindings enable row level security;
revoke all on private.apnaflow_meta_bindings from public,anon,authenticated;

-- Historical channel rows have no verified parent identity. They remain in
-- the database and history, but must be reauthorized before a new publish.
alter table public.connected_accounts add column identity_verified_at timestamptz;

-- Only service-role RPCs may invoke this private helper. The Worker verifies
-- provider tokens before passing these IDs; the database enforces the binding
-- in the same transaction as channel selection.
create function private.apnaflow_assert_channel_login(
  p_user_id uuid, p_platform public.platform_name, p_login_id text,
  p_meta_app_id text, p_login_name text, p_bind boolean
) returns void language plpgsql security invoker set search_path = '' as $$
declare existing private.apnaflow_meta_bindings%rowtype; claimant uuid;
begin
  if nullif(p_login_id,'') is null then raise exception 'identity_verification_required'; end if;
  if p_platform='youtube' then
    if not exists(select 1 from auth.identities i where i.user_id=p_user_id and i.provider='google'
        and i.provider_id=p_login_id and i.identity_data->>'email_verified'='true') then
      raise exception 'youtube_google_account_mismatch';
    end if;
    return;
  end if;
  if p_platform not in ('instagram','facebook') or nullif(p_meta_app_id,'') is null then
    raise exception 'identity_verification_required';
  end if;
  -- Both platforms share a lock, so concurrent first connections cannot choose
  -- two different Meta identities for the same Google account.
  perform pg_advisory_xact_lock(hashtextextended('apnaflow-meta:' || p_user_id::text,0));
  select * into existing from private.apnaflow_meta_bindings where user_id=p_user_id;
  if found and (existing.meta_app_id <> p_meta_app_id or existing.meta_user_id <> p_login_id) then
    raise exception 'meta_account_locked';
  end if;
  select user_id into claimant from private.apnaflow_meta_bindings where meta_app_id=p_meta_app_id and meta_user_id=p_login_id;
  if claimant is not null and claimant <> p_user_id then raise exception 'meta_account_already_claimed'; end if;
  if p_bind then
    insert into private.apnaflow_meta_bindings(user_id,meta_app_id,meta_user_id,display_name)
      values(p_user_id,p_meta_app_id,p_login_id,p_login_name) on conflict do nothing;
    -- A concurrent claim from another Google account may have won the unique
    -- constraint after our initial read: validate the row after the insert.
    select * into existing from private.apnaflow_meta_bindings where user_id=p_user_id;
    if not found then raise exception 'meta_account_already_claimed'; end if;
    if existing.meta_app_id <> p_meta_app_id or existing.meta_user_id <> p_login_id then
      raise exception 'meta_account_locked';
    end if;
  end if;
end $$;
revoke all on function private.apnaflow_assert_channel_login(uuid,public.platform_name,text,text,text,boolean) from public,anon,authenticated;

create function public.apnaflow_meta_binding_status(p_user_id uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('bound',true,'name',display_name)
     from private.apnaflow_meta_bindings where user_id=p_user_id),jsonb_build_object('bound',false))
$$;
revoke all on function public.apnaflow_meta_binding_status(uuid) from public,anon,authenticated;
grant execute on function public.apnaflow_meta_binding_status(uuid) to service_role;

-- Serialize account links and disconnections by user/platform. Provider claims
-- are globally unique. Credentials and channel status are saved in one transaction.
create function public.apnaflow_connect_channel(
  p_user_id uuid, p_platform public.platform_name, p_provider_account_id text,
  p_username text, p_display_name text, p_scopes text[], p_token_expires_at timestamptz,
  p_access_token_ciphertext text, p_refresh_token_ciphertext text,
  p_login_id text, p_meta_app_id text, p_login_name text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  claimant uuid;
  account_id uuid;
  old_account public.connected_accounts%rowtype;
begin
  if nullif(p_provider_account_id,'') is null or nullif(p_access_token_ciphertext,'') is null then
    raise exception 'invalid_channel';
  end if;
  if p_platform='youtube' and nullif(p_refresh_token_ciphertext,'') is null then raise exception 'youtube_refresh_required'; end if;
  perform private.apnaflow_assert_channel_login(p_user_id,p_platform,p_login_id,p_meta_app_id,p_login_name,true);
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || p_platform::text, 0));
  insert into private.apnaflow_channel_claims(platform,provider_account_id,original_user_id)
  values (p_platform,p_provider_account_id,p_user_id) on conflict do nothing;
  select original_user_id into claimant from private.apnaflow_channel_claims
    where platform=p_platform and provider_account_id=p_provider_account_id;
  if claimant is distinct from p_user_id then raise exception 'channel_already_claimed'; end if;

  for old_account in select * from public.connected_accounts
    where user_id=p_user_id and platform=p_platform and status <> 'revoked'
      and provider_account_id <> p_provider_account_id for update
  loop
    if exists(select 1 from public.publishing_jobs
      where connected_account_id=old_account.id and status in ('queued','uploading','processing')) then
      raise exception 'channel_has_pending_jobs';
    end if;
    update public.connected_accounts set status='revoked', updated_at=now() where id=old_account.id;
    delete from private.provider_credentials where connected_account_id=old_account.id;
  end loop;

  insert into public.connected_accounts(user_id,platform,provider_account_id,username,display_name,status,scopes,token_expires_at,identity_verified_at)
  values(p_user_id,p_platform,p_provider_account_id,p_username,p_display_name,'connected',p_scopes,p_token_expires_at,now())
  on conflict (user_id,platform,provider_account_id) do update set
      username=excluded.username,display_name=excluded.display_name,status='connected',
      scopes=excluded.scopes,token_expires_at=excluded.token_expires_at,identity_verified_at=now(),updated_at=now()
  returning id into account_id;
  insert into private.provider_credentials(connected_account_id,access_token_ciphertext,refresh_token_ciphertext,encryption_key_version)
  values(account_id,p_access_token_ciphertext,p_refresh_token_ciphertext,'v1')
  on conflict (connected_account_id) do update set
      access_token_ciphertext=excluded.access_token_ciphertext,
      refresh_token_ciphertext=excluded.refresh_token_ciphertext,
      encryption_key_version='v1',updated_at=now();
  return jsonb_build_object('id',account_id);
end $$;

create function public.apnaflow_disconnect_channel(p_user_id uuid,p_account_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a public.connected_accounts%rowtype;
begin
  select * into a from public.connected_accounts where id=p_account_id and user_id=p_user_id;
  if not found then raise exception 'channel_not_found'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || a.platform::text,0));
  select * into a from public.connected_accounts where id=p_account_id and user_id=p_user_id for update;
  if not found then raise exception 'channel_not_found'; end if;
  if exists(select 1 from public.publishing_jobs where connected_account_id=a.id and status in ('queued','uploading','processing')) then
    raise exception 'channel_has_pending_jobs';
  end if;
  update public.connected_accounts set status='revoked',updated_at=now() where id=a.id;
  delete from private.provider_credentials where connected_account_id=a.id;
  return jsonb_build_object('ok',true);
end $$;

-- Prevent a publish job from racing with channel replacement/disconnection.
create function private.apnaflow_validate_job_channel()
returns trigger language plpgsql security definer set search_path = '' as $$
declare account_state public.account_status;
begin
  if new.status in ('queued','uploading','processing') then
    select status into account_state from public.connected_accounts
      where id=new.connected_account_id and user_id=new.user_id and identity_verified_at is not null for update;
    if account_state is distinct from 'connected'::public.account_status then
      raise exception 'channel_not_connected';
    end if;
  end if;
  return new;
end $$;
create trigger apnaflow_job_requires_connected_channel before insert or update of status, connected_account_id
on public.publishing_jobs for each row execute function private.apnaflow_validate_job_channel();

-- Short-lived OAuth choices for authorizing exactly one of multiple provider
-- accounts. Only encrypted credentials are staged; no credentials in URLs.
create table private.apnaflow_channel_choices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform public.platform_name not null,
  candidates jsonb not null,
  login_id text not null,
  meta_app_id text,
  login_name text,
  expires_at timestamptz not null default now() + interval '10 minutes'
);
alter table private.apnaflow_channel_choices enable row level security;
revoke all on private.apnaflow_channel_choices from public, anon, authenticated;

create function public.apnaflow_stage_choices(p_user_id uuid, p_platform public.platform_name, p_candidates jsonb, p_login_id text, p_meta_app_id text, p_login_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare choice_id uuid;
begin
  perform private.apnaflow_assert_channel_login(p_user_id,p_platform,p_login_id,p_meta_app_id,p_login_name,false);
  delete from private.apnaflow_channel_choices where expires_at < now() or (user_id=p_user_id and platform=p_platform);
  insert into private.apnaflow_channel_choices(user_id,platform,candidates,login_id,meta_app_id,login_name)
  values(p_user_id,p_platform,p_candidates,p_login_id,p_meta_app_id,p_login_name) returning id into choice_id;
  return jsonb_build_object('id',choice_id);
end $$;

create function public.apnaflow_get_choices(p_user_id uuid,p_choice_id uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('platform',c.platform,'login_name',c.login_name,'meta_bound',exists(select 1 from private.apnaflow_meta_bindings b where b.user_id=c.user_id),'candidates',
    (select jsonb_agg(jsonb_build_object('id',item->>'provider_account_id','name',item->>'display_name','username',item->>'username'))
      from jsonb_array_elements(c.candidates) item))
  from private.apnaflow_channel_choices c
  where c.id=p_choice_id and c.user_id=p_user_id and c.expires_at>now()
$$;

create function public.apnaflow_choose_channel(p_user_id uuid,p_choice_id uuid,p_provider_account_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c private.apnaflow_channel_choices%rowtype; item jsonb; chosen jsonb;
begin
  select * into c from private.apnaflow_channel_choices where id=p_choice_id and user_id=p_user_id and expires_at>now() for update;
  if not found then raise exception 'choice_expired'; end if;
  select v into item from jsonb_array_elements(c.candidates) v where v->>'provider_account_id'=p_provider_account_id;
  if item is null then raise exception 'invalid_choice'; end if;
  chosen := public.apnaflow_connect_channel(p_user_id,c.platform,p_provider_account_id,item->>'username',item->>'display_name',
    array(select jsonb_array_elements_text(item->'scopes')), (item->>'token_expires_at')::timestamptz,
    item->>'access_token_ciphertext',item->>'refresh_token_ciphertext',c.login_id,c.meta_app_id,c.login_name);
  delete from private.apnaflow_channel_choices where id=c.id;
  return chosen;
end $$;

revoke all on function public.apnaflow_entitlement(uuid,boolean), public.apnaflow_connect_channel(uuid,public.platform_name,text,text,text,text[],timestamptz,text,text,text,text,text),
public.apnaflow_disconnect_channel(uuid,uuid), public.apnaflow_stage_choices(uuid,public.platform_name,jsonb,text,text,text),
public.apnaflow_get_choices(uuid,uuid), public.apnaflow_choose_channel(uuid,uuid,text)
from public, anon, authenticated;
grant execute on function public.apnaflow_entitlement(uuid,boolean), public.apnaflow_connect_channel(uuid,public.platform_name,text,text,text,text[],timestamptz,text,text,text,text,text),
public.apnaflow_disconnect_channel(uuid,uuid), public.apnaflow_stage_choices(uuid,public.platform_name,jsonb,text,text,text),
public.apnaflow_get_choices(uuid,uuid), public.apnaflow_choose_channel(uuid,uuid,text) to service_role;
revoke all on function private.apnaflow_validate_job_channel() from public, anon, authenticated;

-- Shared storage accounting: reserve bytes before writing to R2, serialized
-- across users. Existing objects must be reconciled with media_files before launch.
alter table public.media_files drop constraint media_files_status_check;
alter table public.media_files add constraint media_files_status_check
  check (status in ('pending','ready','failed','deleted','deleting'));
create index apnaflow_retention_media_idx on public.media_files(created_at) where status in ('ready','deleting');
create function public.apnaflow_reserve_media(p_user_id uuid,p_id uuid,p_object_key text,p_filename text,p_mime_type text,p_size bigint,p_observed_bytes bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare ready_bytes bigint; pending_bytes bigint; 
begin
  if p_size <= 0 or p_observed_bytes < 0 then raise exception 'invalid_media_size'; end if;
  perform pg_advisory_xact_lock(hashtextextended('apnaflow-shared-storage',0));
  select coalesce(sum(size_bytes) filter (where status in ('ready','deleting','failed')),0),
    coalesce(sum(size_bytes) filter (where status='pending'),0)
    into ready_bytes,pending_bytes from public.media_files;
  if greatest(ready_bytes,p_observed_bytes) + pending_bytes + p_size > 107374182400 then
    raise exception 'storage_limit_reached';
  end if;
  insert into public.media_files(id,user_id,object_key,filename,mime_type,size_bytes,status)
    values(p_id,p_user_id,p_object_key,p_filename,p_mime_type,p_size,'pending');
  return jsonb_build_object('id',p_id);
end $$;

create function public.apnaflow_claim_media_delete(p_user_id uuid,p_media_id uuid,p_expired_only boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.media_files%rowtype;
begin
  select * into m from public.media_files where id=p_media_id and (p_user_id is null or user_id=p_user_id) for update;
  if not found then raise exception 'media_not_found'; end if;
  if m.status='deleted' then return jsonb_build_object('already_deleted',true); end if;
  if p_expired_only and m.status<>'deleting' and m.created_at>now()-interval '30 days' then raise exception 'media_not_expired'; end if;
  if m.status not in ('ready','deleting','failed') then raise exception 'media_not_ready'; end if;
  if exists(select 1 from public.posts p join public.publishing_jobs j on j.post_id=p.id
    where p.media_id=m.id and p.user_id=m.user_id and j.status in ('queued','uploading','processing')) then
    raise exception 'media_has_pending_jobs';
  end if;
  update public.media_files set status='deleting' where id=m.id;
  return jsonb_build_object('id',m.id,'object_key',m.object_key,'user_id',m.user_id);
end $$;

-- Serialize publishing with deletion as well as channel switching.
create or replace function private.apnaflow_validate_job_channel()
returns trigger language plpgsql security definer set search_path = '' as $$
declare account_state public.account_status; media_state text;
begin
  if new.status in ('queued','uploading','processing') then
    select status into account_state from public.connected_accounts
      where id=new.connected_account_id and user_id=new.user_id and identity_verified_at is not null for update;
    if account_state is distinct from 'connected'::public.account_status then raise exception 'channel_not_connected'; end if;
    select m.status into media_state from public.posts p join public.media_files m on m.id=p.media_id and m.user_id=p.user_id
      where p.id=new.post_id and p.user_id=new.user_id for update of m;
    if media_state is distinct from 'ready' then raise exception 'media_not_ready'; end if;
  end if;
  return new;
end $$;

revoke all on function public.apnaflow_reserve_media(uuid,uuid,text,text,text,bigint,bigint),
public.apnaflow_claim_media_delete(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.apnaflow_reserve_media(uuid,uuid,text,text,text,bigint,bigint),
public.apnaflow_claim_media_delete(uuid,uuid,boolean) to service_role;

commit;

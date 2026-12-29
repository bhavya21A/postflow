-- Keep existing binding rows, enforce one lock per verified authority.
begin;
alter table private.apnaflow_meta_bindings add column authorization_kind text generated always as
  (case when meta_app_id like 'instagram-%' then 'instagram' else 'facebook' end) stored;
alter table private.apnaflow_meta_bindings drop constraint apnaflow_meta_bindings_pkey;
alter table private.apnaflow_meta_bindings add primary key (user_id,authorization_kind);
create or replace function private.apnaflow_assert_channel_login(
  p_user_id uuid, p_platform public.platform_name, p_login_id text,
  p_meta_app_id text, p_login_name text, p_bind boolean
) returns void language plpgsql security definer set search_path = '' as $$
declare existing private.apnaflow_meta_bindings%rowtype; claimant uuid; kind text;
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
  kind := case when p_meta_app_id ~ '^instagram-(unified|login):[0-9]+$' then 'instagram' when p_meta_app_id ~ '^[0-9]+$' then 'facebook' else null end;
  if kind is null or (kind='instagram' and p_platform<>'instagram') or p_login_id !~ '^[0-9]+$' then raise exception 'identity_verification_required'; end if;
  -- Serialize both grants; each authority has its own identity lock.
  perform pg_advisory_xact_lock(hashtextextended('apnaflow-meta:' || p_user_id::text,0));
  select * into existing from private.apnaflow_meta_bindings where user_id=p_user_id and authorization_kind=kind;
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
    select * into existing from private.apnaflow_meta_bindings where user_id=p_user_id and authorization_kind=kind;
    if not found then raise exception 'meta_account_already_claimed'; end if;
    if existing.meta_app_id <> p_meta_app_id or existing.meta_user_id <> p_login_id then
      raise exception 'meta_account_locked';
    end if;
  end if;
end $$;
create or replace function public.apnaflow_connect_channel(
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
  if p_platform='instagram' and p_meta_app_id ~ '^instagram-(unified|login):[0-9]+$' and p_login_id<>p_provider_account_id then
    raise exception 'identity_verification_required';
  end if;
  if p_platform='instagram' and exists(select 1 from private.apnaflow_meta_bindings
    where user_id=p_user_id and authorization_kind='instagram' and meta_user_id<>p_provider_account_id) then
    raise exception 'meta_account_locked';
  end if;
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
create or replace function public.apnaflow_meta_binding_status(p_user_id uuid)
returns jsonb language sql security definer set search_path='' as $$
  select jsonb_build_object(
    'bound',count(*)>0,
    'name',coalesce(max(display_name) filter(where authorization_kind='facebook'),max(display_name) filter(where authorization_kind='instagram')),
    'facebook_bound',count(*) filter(where authorization_kind='facebook')>0,
    'facebook_name',max(display_name) filter(where authorization_kind='facebook'),
    'instagram_bound',count(*) filter(where authorization_kind='instagram')>0,
    'instagram_name',max(display_name) filter(where authorization_kind='instagram'),
    'instagram_method',max(split_part(meta_app_id,':',1)) filter(where authorization_kind='instagram')
  ) from private.apnaflow_meta_bindings where user_id=p_user_id;
$$;
create or replace function public.apnaflow_stage_choices(p_user_id uuid, p_platform public.platform_name, p_candidates jsonb, p_login_id text, p_meta_app_id text, p_login_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare choice_id uuid; anchor private.apnaflow_meta_bindings%rowtype; item jsonb;
begin
  if p_platform='instagram' then
    perform pg_advisory_xact_lock(hashtextextended('apnaflow-meta:' || p_user_id::text,0));
    select * into anchor from private.apnaflow_meta_bindings where user_id=p_user_id and authorization_kind='instagram';
    if found then
      select coalesce(jsonb_agg(v),'[]'::jsonb) into p_candidates from jsonb_array_elements(p_candidates) v where v->>'provider_account_id'=anchor.meta_user_id;
      if jsonb_array_length(p_candidates)=0 then raise exception 'meta_account_locked'; end if;
    end if;
  end if;
  if p_platform='instagram' and p_meta_app_id ~ '^instagram-unified:[0-9]+$' and p_login_id='asset-selection' then
    if jsonb_typeof(p_candidates)<>'array' or jsonb_array_length(p_candidates) not between 1 and 100 then raise exception 'invalid_choice'; end if;
    for item in select v from jsonb_array_elements(p_candidates) v loop
      perform private.apnaflow_assert_channel_login(p_user_id,p_platform,item->>'provider_account_id',p_meta_app_id,item->>'display_name',false);
    end loop;
  else
    perform private.apnaflow_assert_channel_login(p_user_id,p_platform,p_login_id,p_meta_app_id,p_login_name,false);
  end if;
  delete from private.apnaflow_channel_choices where expires_at < now() or (user_id=p_user_id and platform=p_platform);
  insert into private.apnaflow_channel_choices(user_id,platform,candidates,login_id,meta_app_id,login_name)
  values(p_user_id,p_platform,p_candidates,p_login_id,p_meta_app_id,p_login_name) returning id into choice_id;
  return jsonb_build_object('id',choice_id);
end $$;
create or replace function public.apnaflow_choose_channel(p_user_id uuid,p_choice_id uuid,p_provider_account_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c private.apnaflow_channel_choices%rowtype; item jsonb; chosen jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('apnaflow-meta:' || p_user_id::text,0));
  select * into c from private.apnaflow_channel_choices where id=p_choice_id and user_id=p_user_id and expires_at>now() for update;
  if not found then raise exception 'choice_expired'; end if;
  select v into item from jsonb_array_elements(c.candidates) v where v->>'provider_account_id'=p_provider_account_id;
  if item is null then raise exception 'invalid_choice'; end if;
  if c.platform='instagram' and c.meta_app_id ~ '^instagram-unified:[0-9]+$' and c.login_id='asset-selection' then
    c.login_id := p_provider_account_id;
    c.login_name := 'Instagram @' || coalesce(item->>'username',p_provider_account_id);
  end if;
  chosen := public.apnaflow_connect_channel(p_user_id,c.platform,p_provider_account_id,item->>'username',item->>'display_name',
    array(select jsonb_array_elements_text(item->'scopes')), (item->>'token_expires_at')::timestamptz,
    item->>'access_token_ciphertext',item->>'refresh_token_ciphertext',c.login_id,c.meta_app_id,c.login_name);
  delete from private.apnaflow_channel_choices where id=c.id;
  return chosen;
end $$;
create or replace function public.apnaflow_get_choices(p_user_id uuid,p_choice_id uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('platform',c.platform,'login_name',c.login_name,'meta_bound',exists(select 1 from private.apnaflow_meta_bindings b where b.user_id=c.user_id and b.authorization_kind=case when c.meta_app_id like 'instagram-%' then 'instagram' else 'facebook' end),'authorization_kind',case when c.platform='youtube' then 'google' when c.meta_app_id like 'instagram-%' then 'instagram' else 'facebook' end,'candidates',
    (select jsonb_agg(jsonb_build_object('id',item->>'provider_account_id','name',item->>'display_name','username',item->>'username'))
      from jsonb_array_elements(c.candidates) item))
  from private.apnaflow_channel_choices c
  where c.id=p_choice_id and c.user_id=p_user_id and c.expires_at>now()
$$;
commit;


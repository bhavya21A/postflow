-- Keep a verified Creator destination bound across disconnect/reconnect.
-- Existing service-only SECURITY DEFINER RPCs retain their access grants and search_path.
CREATE OR REPLACE FUNCTION public.apnaflow_connect_channel(p_user_id uuid, p_platform platform_name, p_provider_account_id text, p_username text, p_display_name text, p_scopes text[], p_token_expires_at timestamp with time zone, p_access_token_ciphertext text, p_refresh_token_ciphertext text, p_login_id text, p_meta_app_id text, p_login_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  -- The first verified destination permanently occupies the current Creator slot,
  -- even if credentials are revoked. Unverified legacy rows do not create slots.
  if exists(select 1 from public.connected_accounts
    where user_id=p_user_id and platform=p_platform and identity_verified_at is not null
      and provider_account_id<>p_provider_account_id) then
    raise exception 'channel_slot_locked';
  end if;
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
end $function$;

CREATE OR REPLACE FUNCTION public.apnaflow_stage_choices(p_user_id uuid, p_platform platform_name, p_candidates jsonb, p_login_id text, p_meta_app_id text, p_login_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if p_platform<>'youtube' then perform pg_advisory_xact_lock(hashtextextended('apnaflow-meta:' || p_user_id::text,0)); end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || p_platform::text, 0));
  if exists(select 1 from public.connected_accounts a where a.user_id=p_user_id and a.platform=p_platform and a.identity_verified_at is not null) then
    select coalesce(jsonb_agg(v),'[]'::jsonb) into p_candidates
    from jsonb_array_elements(p_candidates) v
    where exists(select 1 from public.connected_accounts a where a.user_id=p_user_id and a.platform=p_platform and a.identity_verified_at is not null and a.provider_account_id=v->>'provider_account_id');
    if jsonb_array_length(p_candidates)=0 then raise exception 'channel_slot_locked'; end if;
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
end $function$;

CREATE OR REPLACE FUNCTION public.apnaflow_get_choices(p_user_id uuid, p_choice_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object('platform',c.platform,'login_name',c.login_name,'meta_bound',exists(select 1 from private.apnaflow_meta_bindings b where b.user_id=c.user_id and b.authorization_kind=case when c.meta_app_id like 'instagram-%' then 'instagram' else 'facebook' end),'authorization_kind',case when c.platform='youtube' then 'google' when c.meta_app_id like 'instagram-%' then 'instagram' else 'facebook' end,'candidates',
    (select jsonb_agg(jsonb_build_object('id',item->>'provider_account_id','name',item->>'display_name','username',item->>'username'))
      from jsonb_array_elements(c.candidates) item where not exists(select 1 from public.connected_accounts a where a.user_id=c.user_id and a.platform=c.platform and a.identity_verified_at is not null and a.provider_account_id<>item->>'provider_account_id')))
  from private.apnaflow_channel_choices c
  where c.id=p_choice_id and c.user_id=p_user_id and c.expires_at>now()
$function$;

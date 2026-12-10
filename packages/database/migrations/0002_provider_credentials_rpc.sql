-- Store provider credentials in the private schema through service-role-only RPC.
-- Run this migration in the PostFlow Supabase SQL Editor after reviewing it.
create or replace function public.postflow_store_provider_credentials(
  p_connected_account_id uuid,
  p_access_token_ciphertext text,
  p_refresh_token_ciphertext text,
  p_encryption_key_version text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  insert into private.provider_credentials (
    connected_account_id,
    access_token_ciphertext,
    refresh_token_ciphertext,
    encryption_key_version,
    updated_at
  )
  values (
    p_connected_account_id,
    p_access_token_ciphertext,
    p_refresh_token_ciphertext,
    p_encryption_key_version,
    now()
  )
  on conflict (connected_account_id) do update set
    access_token_ciphertext = excluded.access_token_ciphertext,
    refresh_token_ciphertext = coalesce(excluded.refresh_token_ciphertext, private.provider_credentials.refresh_token_ciphertext),
    encryption_key_version = excluded.encryption_key_version,
    updated_at = now();
end;
$$;

revoke all on function public.postflow_store_provider_credentials(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.postflow_store_provider_credentials(uuid, text, text, text) to service_role;

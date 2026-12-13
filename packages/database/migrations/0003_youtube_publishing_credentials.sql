-- YouTube publishing credential retrieval.
-- Ciphertext stays in the private schema; only the Worker service role may retrieve it.
create or replace function public.postflow_get_provider_credentials(
  p_connected_account_id uuid
)
returns table (
  access_token_ciphertext text,
  refresh_token_ciphertext text,
  encryption_key_version text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  return query
    select
      pc.access_token_ciphertext,
      pc.refresh_token_ciphertext,
      pc.encryption_key_version
    from private.provider_credentials pc
    where pc.connected_account_id = p_connected_account_id;
end;
$$;

revoke all on function public.postflow_get_provider_credentials(uuid) from public, anon, authenticated;
grant execute on function public.postflow_get_provider_credentials(uuid) to service_role;

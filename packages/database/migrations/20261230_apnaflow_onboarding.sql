-- Personalization only; does not grant membership or start a trial.
begin;
create table public.apnaflow_onboarding (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_session_id uuid,
  first_seen_at timestamptz not null default now()
);
alter table public.apnaflow_onboarding enable row level security;
revoke all on public.apnaflow_onboarding from public, anon, authenticated;
grant select on public.apnaflow_onboarding to authenticated;
grant insert (user_id, first_session_id) on public.apnaflow_onboarding to authenticated;

-- Accounts that had already signed in before rollout are returning users.
insert into public.apnaflow_onboarding (user_id, first_seen_at)
select id, coalesce(created_at, now()) from auth.users
where last_sign_in_at is not null
on conflict (user_id) do nothing;

create policy apnaflow_onboarding_read_own on public.apnaflow_onboarding
for select to authenticated using ((select auth.uid()) = user_id);
create policy apnaflow_onboarding_insert_own on public.apnaflow_onboarding
for insert to authenticated with check (
  (select auth.uid()) = user_id
  and first_session_id is not null
  and first_session_id = nullif((select auth.jwt())->>'session_id', '')::uuid
);

create function public.apnaflow_onboarding_state()
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid := nullif(auth.jwt()->>'session_id', '')::uuid;
  initial_sid uuid;
begin
  if uid is null or sid is null then
    raise exception 'Authenticated session required' using errcode = '42501';
  end if;
  insert into public.apnaflow_onboarding(user_id, first_session_id)
  values (uid, sid) on conflict (user_id) do nothing;
  select first_session_id into initial_sid from public.apnaflow_onboarding where user_id = uid;
  return coalesce(initial_sid = sid, false);
end $$;
revoke all on function public.apnaflow_onboarding_state() from public, anon, authenticated;
grant execute on function public.apnaflow_onboarding_state() to authenticated;
commit;

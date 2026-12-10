-- PostFlow initial schema.
-- Apply in a Supabase development project first. Review before production use.
create extension if not exists pgcrypto;

create type public.post_status as enum ('draft', 'ready', 'publishing', 'published', 'partially_published', 'failed', 'archived');
create type public.platform_name as enum ('instagram', 'youtube', 'facebook');
create type public.job_status as enum ('queued', 'uploading', 'processing', 'published', 'failed', 'cancelled');
create type public.account_status as enum ('connected', 'expired', 'revoked', 'error');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform public.platform_name not null,
  provider_account_id text not null,
  username text,
  display_name text,
  status public.account_status not null default 'connected',
  scopes text[] not null default '{}',
  token_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, platform, provider_account_id),
  unique (id, user_id)
);

create table public.media_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  object_key text not null unique,
  filename text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  duration_seconds numeric,
  width integer,
  height integer,
  status text not null default 'pending' check (status in ('pending', 'ready', 'failed', 'deleted')),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_id uuid,
  status public.post_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (id, user_id),
  constraint posts_media_owner_fk foreign key (media_id, user_id)
    references public.media_files(id, user_id) on delete set null (media_id)
);

create table public.platform_posts (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  platform public.platform_name not null,
  title text,
  caption text,
  hashtags jsonb not null default '[]'::jsonb,
  tags jsonb not null default '[]'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (post_id, platform),
  unique (id, post_id)
);

create table public.publishing_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued', 'processing', 'completed', 'partially_completed', 'failed', 'cancelled')),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (user_id, idempotency_key),
  unique (id, user_id),
  unique (id, user_id, post_id),
  foreign key (post_id, user_id) references public.posts(id, user_id) on delete cascade
);

create table public.publishing_jobs (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  user_id uuid not null,
  platform_post_id uuid not null,
  post_id uuid not null,
  connected_account_id uuid not null,
  status public.job_status not null default 'queued',
  provider_post_id text,
  provider_post_url text,
  attempts integer not null default 0 check (attempts >= 0),
  error_code text,
  error_message text,
  retry_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (batch_id, user_id, post_id) references public.publishing_batches(id, user_id, post_id) on delete cascade,
  foreign key (platform_post_id, post_id) references public.platform_posts(id, post_id) on delete cascade,
  foreign key (connected_account_id, user_id) references public.connected_accounts(id, user_id) on delete restrict
);

create index connected_accounts_user_idx on public.connected_accounts(user_id);
create index media_files_user_created_idx on public.media_files(user_id, created_at desc);
create index posts_user_created_idx on public.posts(user_id, created_at desc);
create index publishing_batches_user_created_idx on public.publishing_batches(user_id, created_at desc);
create index publishing_jobs_batch_idx on public.publishing_jobs(batch_id);

-- OAuth credentials are isolated in a non-exposed schema. Only the Worker/service role
-- should access this schema. Store authenticated ciphertext, never plaintext tokens.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.provider_credentials (
  connected_account_id uuid primary key references public.connected_accounts(id) on delete cascade,
  access_token_ciphertext text not null,
  refresh_token_ciphertext text,
  encryption_key_version text not null,
  updated_at timestamptz not null default now()
);
revoke all on all tables in schema private from public, anon, authenticated;

-- RLS for all user-facing tables.
alter table public.profiles enable row level security;
alter table public.connected_accounts enable row level security;
alter table public.media_files enable row level security;
alter table public.posts enable row level security;
alter table public.platform_posts enable row level security;
alter table public.publishing_batches enable row level security;
alter table public.publishing_jobs enable row level security;

create policy "Users can read own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users can read own connected accounts" on public.connected_accounts
  for select using (auth.uid() = user_id);
create policy "Users can read own media" on public.media_files
  for select using (auth.uid() = user_id);
create policy "Users can manage own posts" on public.posts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can manage platform posts for own posts" on public.platform_posts
  for all using (exists (select 1 from public.posts p where p.id = platform_posts.post_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.posts p where p.id = platform_posts.post_id and p.user_id = auth.uid()));

create policy "Users can read own publishing batches" on public.publishing_batches
  for select using (auth.uid() = user_id);
create policy "Users can read own publishing jobs" on public.publishing_jobs
  for select using (auth.uid() = user_id);

-- Profiles are created automatically when Supabase Auth creates a user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Note: backend writes to publishing_batches/jobs using a privileged server credential.
-- Never expose a Supabase service-role key to the browser. The Worker must enforce
-- user ownership before every privileged write.

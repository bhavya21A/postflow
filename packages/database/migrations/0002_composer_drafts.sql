-- Server-side composer drafts.
-- Drafts remain available until every selected destination has confirmed publishing.
create table if not exists public.composer_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_id uuid,
  content jsonb not null default '{}'::jsonb,
  selected_platforms text[] not null default '{}'::text[],
  platform_status jsonb not null default '{}'::jsonb,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  constraint composer_drafts_content_object check (jsonb_typeof(content) = 'object'),
  constraint composer_drafts_platform_status_object check (jsonb_typeof(platform_status) = 'object')
);

create index if not exists composer_drafts_user_status_updated_idx
  on public.composer_drafts(user_id, status, updated_at desc);

alter table public.composer_drafts enable row level security;
revoke all on public.composer_drafts from anon, authenticated;

-- Durable scheduled publishing; service-only access through the authenticated Worker.
create table public.apnaflow_scheduled_posts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null,
 media_id uuid not null references public.media_files(id),
 connected_account_id uuid not null,
 provider_account_id text not null,
 platform text not null check (platform in ('instagram','facebook','youtube')),
 payload jsonb not null,
 scheduled_at timestamptz not null,
 status text not null default 'scheduled' check (status in ('scheduled','dispatching','published','failed','attention','cancelled')),
 created_at timestamptz not null default now(),
 claimed_at timestamptz,
 finished_at timestamptz,
 result_url text,
 error_message text,
 unique(user_id,request_id,platform)
);
alter table public.apnaflow_scheduled_posts enable row level security;
revoke all on public.apnaflow_scheduled_posts from public, anon, authenticated;
grant select, insert, update on public.apnaflow_scheduled_posts to service_role;
create index apnaflow_scheduled_due on public.apnaflow_scheduled_posts(scheduled_at) where status='scheduled';
create index apnaflow_scheduled_owner on public.apnaflow_scheduled_posts(user_id,created_at desc);
create index apnaflow_scheduled_media on public.apnaflow_scheduled_posts(media_id) where status in ('scheduled','dispatching');
create index apnaflow_scheduled_account on public.apnaflow_scheduled_posts(connected_account_id) where status='dispatching';

create function public.apnaflow_enqueue_schedule(p_user_id uuid,p_request_id uuid,p_media_id uuid,p_scheduled_at timestamptz,p_destinations jsonb)
returns setof public.apnaflow_scheduled_posts language plpgsql security invoker set search_path='' as $$
declare d jsonb; a public.connected_accounts%rowtype; m public.media_files%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || p_request_id::text,0));
 if exists(select 1 from public.apnaflow_scheduled_posts s where s.user_id=p_user_id and s.request_id=p_request_id) then
   if (select count(*) from public.apnaflow_scheduled_posts s where s.user_id=p_user_id and s.request_id=p_request_id) <> jsonb_array_length(p_destinations)
      or exists(select 1 from jsonb_array_elements(p_destinations) x where not exists(select 1 from public.apnaflow_scheduled_posts s where s.user_id=p_user_id and s.request_id=p_request_id and s.platform=x->>'platform' and s.payload=x->'payload' and s.media_id=p_media_id and s.scheduled_at=p_scheduled_at))
   then raise exception 'schedule_request_conflict'; end if;
   return query select * from public.apnaflow_scheduled_posts s where s.user_id=p_user_id and s.request_id=p_request_id;
   return;
 end if;
 if p_scheduled_at < now()+interval '1 minute' or p_scheduled_at > now()+interval '30 days' then raise exception 'invalid_schedule_time'; end if;
 if jsonb_typeof(p_destinations)<>'array' or jsonb_array_length(p_destinations) not between 1 and 3 then raise exception 'invalid_destinations'; end if;
 select * into m from public.media_files where id=p_media_id and user_id=p_user_id for update;
 if not found or m.status<>'ready' then raise exception 'media_not_ready'; end if;
 for d in select value from jsonb_array_elements(p_destinations) order by value->>'platform' loop
   select * into a from public.connected_accounts where id=(d->'payload'->>'connected_account_id')::uuid and user_id=p_user_id and platform::text=d->>'platform' for update;
   if not found or a.status<>'connected' or a.identity_verified_at is null then raise exception 'channel_not_connected'; end if;
   if a.platform::text in ('instagram','facebook') and m.mime_type not in ('video/mp4','video/quicktime') then raise exception 'unsupported_video_format'; end if;
   if a.platform::text='instagram' and m.size_bytes>1073741824 then raise exception 'unsupported_video_format'; end if;
   insert into public.apnaflow_scheduled_posts(user_id,request_id,media_id,connected_account_id,provider_account_id,platform,payload,scheduled_at)
   values(p_user_id,p_request_id,p_media_id,a.id,a.provider_account_id,a.platform::text,d->'payload',p_scheduled_at);
 end loop;
 return query select * from public.apnaflow_scheduled_posts s where s.user_id=p_user_id and s.request_id=p_request_id;
end $$;

create function public.apnaflow_claim_schedule()
returns setof public.apnaflow_scheduled_posts language plpgsql security invoker set search_path='' as $$
begin
 update public.apnaflow_scheduled_posts set status='attention',finished_at=now(),error_message='Dispatch outcome unknown. Check the channel and history before creating another post.'
 where status='dispatching' and claimed_at<now()-interval '20 minutes';
 update public.apnaflow_scheduled_posts set status='attention',finished_at=now(),error_message='Scheduled window missed. Review before scheduling again.'
 where status='scheduled' and scheduled_at<now()-interval '1 hour';
 return query with next as (
 select id from public.apnaflow_scheduled_posts where status='scheduled' and scheduled_at<=now() order by scheduled_at,id limit 3 for update skip locked
 ) update public.apnaflow_scheduled_posts s set status='dispatching',claimed_at=now() from next where s.id=next.id returning s.*;
end $$;

create function public.apnaflow_protect_scheduled_media() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.status='ready' and new.status<>'ready' and exists(select 1 from public.apnaflow_scheduled_posts s where s.media_id=old.id and s.status in ('scheduled','dispatching')) then raise exception 'media_has_pending_jobs'; end if;
 return new;
end $$;
create trigger apnaflow_protect_scheduled_media before update of status on public.media_files for each row execute function public.apnaflow_protect_scheduled_media();

-- Protect account identity while dispatch is in flight; queued jobs revalidate at execution.
create function public.apnaflow_protect_scheduled_account() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if (new.status is distinct from old.status or new.provider_account_id is distinct from old.provider_account_id or new.user_id is distinct from old.user_id) and exists(select 1 from public.apnaflow_scheduled_posts s where s.connected_account_id=old.id and s.status='dispatching') then raise exception 'channel_has_pending_jobs'; end if;
 return new;
end $$;
create trigger apnaflow_protect_scheduled_account before update of status,provider_account_id,user_id on public.connected_accounts for each row execute function public.apnaflow_protect_scheduled_account();
revoke all on function public.apnaflow_enqueue_schedule(uuid,uuid,uuid,timestamptz,jsonb),public.apnaflow_claim_schedule(),public.apnaflow_protect_scheduled_media(),public.apnaflow_protect_scheduled_account() from public,anon,authenticated;
grant execute on function public.apnaflow_enqueue_schedule(uuid,uuid,uuid,timestamptz,jsonb),public.apnaflow_claim_schedule(),public.apnaflow_protect_scheduled_media(),public.apnaflow_protect_scheduled_account() to service_role;

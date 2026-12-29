-- Keep each Cron invocation within a modest platform subrequest budget.
create or replace function public.apnaflow_claim_schedule()
returns setof public.apnaflow_scheduled_posts language plpgsql security invoker set search_path='' as $$
begin
 update public.apnaflow_scheduled_posts set status='attention',finished_at=now(),error_message='Dispatch outcome unknown. Check the channel and history before creating another post.'
 where status='dispatching' and claimed_at<now()-interval '20 minutes';
 update public.apnaflow_scheduled_posts set status='attention',finished_at=now(),error_message='Scheduled window missed. Review before scheduling again.'
 where status='scheduled' and scheduled_at<now()-interval '1 hour';
 return query with next as (
 select id from public.apnaflow_scheduled_posts where status='scheduled' and scheduled_at<=now() order by scheduled_at,id limit 1 for update skip locked
 ) update public.apnaflow_scheduled_posts s set status='dispatching',claimed_at=now() from next where s.id=next.id returning s.*;
end $$;


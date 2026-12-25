-- =====================================================================
-- 27 · Backup reminder as a phone notification
-- Safe to run more than once. Run it in Supabase → SQL Editor → Run.
-- Needs 10_push.sql (already run). Only dme_push_pending() changes: when a
-- full backup is due, Admins get a notification every day at 9 am (Pakistan
-- time) until one is downloaded. No records are changed.
-- =====================================================================
-- everything waiting to be sent, one row per device and notification
create or replace function public.dme_push_pending() returns jsonb
language sql stable security definer set search_path = public as $$
with staff as (
  select lower(s ->> 'email') as email, s ->> 'name' as name, coalesce(s ->> 'role', 'Viewer') as role,
         coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(s -> 'sections', '[]'::jsonb)) x), '{}') as sections
  from dme_records r, jsonb_array_elements(case when jsonb_typeof(r.data) = 'array' then r.data else '[]'::jsonb end) s
  where r.coll = 'meta' and r.id = 'staff' and not r.deleted and coalesce(s ->> 'email', '') <> ''
),
tasks as (select id, data d from dme_records where coll = 'tasks' and not deleted),
ev as (
  -- a task given to someone by someone else
  select 'task_new:' || t.id as nid, 'task_new' as kind, 'New task for you' as title, t.d ->> 'title' as body, './#task-' || t.id as url,
         coalesce((t.d -> 'notes' -> 0 ->> 'at')::timestamptz, (t.d ->> 'created')::timestamptz) as at, t.d ->> 'assignee' as to_name, null::text as section
  from tasks t where coalesce(t.d ->> 'status', '') <> 'Done' and coalesce(t.d ->> 'by', '') <> coalesce(t.d ->> 'assignee', '')
  union all
  -- an update asked for and not yet given
  select 'task_ask:' || t.id || ':' || (t.d -> 'asked' ->> 'at'), 'task_ask', 'Update requested by ' || coalesce(t.d -> 'asked' ->> 'by', ''), t.d ->> 'title', './#task-' || t.id,
         (t.d -> 'asked' ->> 'at')::timestamptz, t.d ->> 'assignee', null
  from tasks t where t.d -> 'asked' ->> 'at' is not null and coalesce(t.d ->> 'status', '') <> 'Done'
    and not exists (select 1 from jsonb_array_elements(coalesce(t.d -> 'notes', '[]'::jsonb)) n
                    where not coalesce((n ->> 'sys')::boolean, false) and n ->> 'by' = t.d ->> 'assignee' and n ->> 'at' > t.d -> 'asked' ->> 'at')
  union all
  -- the assignee's update, for whoever asked (or set the task)
  select 'task_reply:' || t.id || ':' || (n ->> 'at'), 'task_reply', 'Update from ' || (n ->> 'by'), (t.d ->> 'title') || ': ' || left(n ->> 'text', 120), './#task-' || t.id,
         (n ->> 'at')::timestamptz, coalesce(t.d -> 'asked' ->> 'by', t.d ->> 'by'), null
  from tasks t, jsonb_array_elements(coalesce(t.d -> 'notes', '[]'::jsonb)) n
  where not coalesce((n ->> 'sys')::boolean, false) and n ->> 'by' = t.d ->> 'assignee' and coalesce(t.d -> 'asked' ->> 'by', t.d ->> 'by') <> (t.d ->> 'assignee')
  union all
  -- due today (sent from 8 am, Pakistan time)
  select 'task_due:' || t.id || ':' || (t.d ->> 'due'), 'task_due', 'Task due today', t.d ->> 'title', './#task-' || t.id,
         ((t.d ->> 'due') || ' 08:00')::timestamp at time zone 'Asia/Karachi', t.d ->> 'assignee', null
  from tasks t where t.d ->> 'due' = to_char(now() at time zone 'Asia/Karachi', 'YYYY-MM-DD') and coalesce(t.d ->> 'status', '') <> 'Done'
    and (now() at time zone 'Asia/Karachi')::time >= '08:00'
  union all
  -- online observership applications
  select 'obs_new:' || v.id, 'obs_new', 'New observership application', coalesce(v.data ->> 'name', '') || coalesce(' · ' || (v.data ->> 'unit'), ''), './#obs-' || v.id,
         (v.data ->> 'regAt')::timestamptz, null, 'pgts'
  from dme_records v where v.coll = 'visitors' and not v.deleted and v.data ->> 'kind' = 'obs' and v.data ->> 'regAt' is not null
  union all
  -- rotation registrations from the form
  select 'rot_new:' || v.id, 'rot_new', 'New rotation registration', coalesce(v.data ->> 'name', '') || coalesce(' · ' || (v.data ->> 'inst'), ''), './#rot-' || v.id,
         (v.data ->> 'regAt')::timestamptz, null, 'pgts'
  from dme_records v where v.coll = 'visitors' and not v.deleted and coalesce(v.data ->> 'kind', '') <> 'obs' and v.data ->> 'src' = 'form' and v.data ->> 'regAt' is not null
  union all
  -- PGT registrations waiting to be verified
  select 'pgt_new:' || p.id, 'pgt_new', 'New PGT registration', 'Dr. ' || coalesce(p.data ->> 'name', '') || coalesce(' · ' || (p.data ->> 'spec'), ''), './#pgt-' || p.id,
         coalesce((p.data ->> 'regAt')::timestamptz, (p.data ->> 'submitted')::timestamptz), null, 'verify'
  from dme_records p where p.coll = 'pgts' and not p.deleted and p.data ->> 'reg' = 'Pending'
  union all
  -- workshop registrations
  select 'ws_reg:' || w.id || ':' || (g ->> 'id'), 'ws_reg', 'New workshop registration', coalesce(g -> 'a' ->> 'name', 'Participant') || ' · ' || coalesce(w.data ->> 'title', ''), './#ws-' || w.id,
         (g ->> 'at')::timestamptz, null, 'workshops'
  from dme_records w, jsonb_array_elements(coalesce(w.data -> 'regs', '[]'::jsonb)) g
  where w.coll = 'workshops' and not w.deleted and g ->> 'at' is not null
  union all
  -- problems recorded in the app (Admins)
  select 'problem:' || e.id || ':' || coalesce(e.data ->> 'last', ''), 'problem', 'Problem recorded in the app', left(e.data ->> 'why', 140), './#settings-data',
         (e.data ->> 'last')::timestamptz, null, '__admin'
  from dme_records e where e.coll = 'errs' and not e.deleted and e.data ->> 'fixed' is null and e.data ->> 'last' is not null
  union all
  -- full backup due: every day at 9 am, Pakistan time, until one is downloaded (Admins)
  select 'backup:' || k.today, 'backup', case when k.days = 7 then 'Weekly backup due' else 'Backup due' end,
         case when k.last is null then 'No full backup has been downloaded yet.' else 'The last full backup was ' || (k.today - k.last) || ' day' || case when k.today - k.last = 1 then '' else 's' end || ' ago.' end
           || ' Tap to download one.', './#settings-data', (k.today + time '09:00') at time zone 'Asia/Karachi', null, '__admin'
  from (select (now() at time zone 'Asia/Karachi')::date as today,
               ((nullif(r.data -> 'lastBackup' ->> 'at', ''))::timestamptz at time zone 'Asia/Karachi')::date as last,
               case when r.data ->> 'backup_days' ~ '^[0-9]{1,4}$' then (r.data ->> 'backup_days')::int else 7 end as days
        from dme_records r where r.coll = 'meta' and r.id = 'settings' and not r.deleted) k
  where (k.last is null or k.today - k.last >= k.days) and (now() at time zone 'Asia/Karachi')::time >= '09:00'
),
due as (
  select s.endpoint, s.sub, ev.nid, ev.title, ev.body, ev.url
  from dme_push_subs s join staff st on st.email = lower(s.email), ev
  where ev.kind = any (s.kinds) and ev.at > s.created and ev.at > now() - interval '3 days'
    and (case when ev.to_name is not null then ev.to_name = st.name
              when ev.section = '__admin' then st.role = 'Admin'
              else st.role = 'Admin' or ev.section = any (st.sections) end)
    and not exists (select 1 from dme_push_sent x where x.endpoint = s.endpoint and x.nid = ev.nid)
  union all
  select s.endpoint, s.sub, q.nid, q.title, q.body, q.url
  from dme_push_queue q join dme_push_subs s on lower(s.email) = lower(q.email)
  where not exists (select 1 from dme_push_sent x where x.endpoint = s.endpoint and x.nid = q.nid)
)
select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'sub', sub, 'nid', nid, 'title', title, 'body', body, 'url', url)), '[]'::jsonb)
from (select * from due limit 100) d $$;

revoke all on function public.dme_push_pending() from public, anon, authenticated;
grant execute on function public.dme_push_pending() to service_role;

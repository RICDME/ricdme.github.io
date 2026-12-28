-- =====================================================================
-- 28 · View-only link for the Medical Superintendent — Dec 2026
-- Safe to run more than once. Run it in Supabase → SQL Editor → Run.
-- Needs 12_biometric.sql (already run). No records are changed.
-- A link (?ms=<key>) opens PGT attendance, the daily report and the trends, live, without signing in. It can only
-- read, and only what those pages need: no CNIC, email, documents, home details, leave reasons or remarks leave the
-- database. An Admin makes the link, sees when it was last opened and can switch it off at any time.
--   dme_ms_link      the links (nobody can read this table directly)
--   dme_ms_links     Admins: the links, with when each was last opened
--   dme_ms_link_new  Admins: make a link
--   dme_ms_link_del  Admins: switch a link off (it stops at once)
--   dme_ms_get       with the link's key: PGTs, supervisors' names, leave dates, rotations, duties, holidays
--   dme_ms_punch     with the link's key: the PGTs' punches in a range of dates (at most 62 days)
-- =====================================================================
create table if not exists public.dme_ms_link (
  id         bigserial primary key,
  key        text not null unique,
  label      text not null default '',
  created    timestamptz not null default now(),
  created_by text,
  last_seen  timestamptz,
  opens      int not null default 0
);
alter table public.dme_ms_link enable row level security;
revoke all on public.dme_ms_link from public, anon, authenticated;

-- only the named fields of a record
create or replace function public.dme_ms_pick(d jsonb, ks text[]) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
    from jsonb_each(case when jsonb_typeof(d) = 'object' then d else '{}'::jsonb end) e where e.key = any (ks) $$;

create or replace function public.dme_ms_links() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if public.dme_role() is distinct from 'Admin' then return jsonb_build_object('error', 'not_admin'); end if;
  return jsonb_build_object('links', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'key', key, 'label', label,
    'created', created, 'by', created_by, 'seen', last_seen, 'opens', opens) order by id) from dme_ms_link), '[]'::jsonb));
end $$;

create or replace function public.dme_ms_link_new(p_label text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''); i bigint;
begin
  if public.dme_role() is distinct from 'Admin' then return jsonb_build_object('error', 'not_admin'); end if;
  if (select count(*) from dme_ms_link) >= 20 then return jsonb_build_object('error', 'too_many'); end if;
  insert into dme_ms_link (key, label, created_by)
    values (k, left(coalesce(nullif(trim(p_label), ''), 'Medical Superintendent'), 80), public.dme_email()) returning id into i;
  return jsonb_build_object('ok', true, 'id', i, 'key', k);
end $$;

create or replace function public.dme_ms_link_del(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if public.dme_role() is distinct from 'Admin' then return jsonb_build_object('error', 'not_admin'); end if;
  delete from dme_ms_link where id = p_id;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- everything the pages need, trimmed; with p_since (the stamp of the last answer) only {same} when nothing changed
create or replace function public.dme_ms_get(p_key text, p_since text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_label text; st text; r jsonb; m jsonb;
begin
  select id, label into v_id, v_label from dme_ms_link where key = p_key and length(coalesce(p_key, '')) >= 32;
  if v_id is null then return jsonb_build_object('error', 'not_found'); end if;
  update dme_ms_link set last_seen = now(), opens = opens + case when coalesce(p_since, '') = '' then 1 else 0 end where id = v_id;
  m := jsonb_build_object(
    'seen', (select max(last_seen) from dme_bio_key where not revoked),
    'last', (select to_char(max(ts), 'YYYY-MM-DD HH24:MI:SS') from dme_bio_punch));
  select to_char(max(updated_at) at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS.US') into st from dme_records
   where coll in ('pgts', 'faculty', 'status', 'rots', 'trots', 'sups', 'leaves', 'bioduty', 'bioex', 'biorev')
      or (coll = 'meta' and id in ('settings', 'specs', 'sites'));
  if coalesce(p_since, '') <> '' and p_since = st then return jsonb_build_object('ok', true, 'same', true, 'machine', m); end if;
  select coalesce(jsonb_agg(jsonb_build_object('coll', t.coll, 'id', t.id, 'ord', t.ord, 'data', t.d)), '[]'::jsonb) into r from (
    select coll, id, ord, case coll
        when 'pgts' then dme_ms_pick(data, array['id', 'name', 'spec', 'program', 'start', 'dur', 'override', 'reg', 'bioNo', 'mobile', 'noRot'])
        when 'faculty' then dme_ms_pick(data, array['id', 'title', 'name'])
        when 'status' then dme_ms_pick(data, array['id', 'pid', 'status', 'date'])
        when 'rots' then dme_ms_pick(data, array['id', 'pid', 'start', 'ret', 'site'])
        when 'trots' then dme_ms_pick(data, array['id', 'pid', 'start', 'end', 'out', 'place', 'dept'])
        when 'sups' then dme_ms_pick(data, array['id', 'pid', 'fid', 'from', 'to'])
        when 'leaves' then dme_ms_pick(data, array['id', 'pid', 'type', 'start', 'end'])
        when 'bioduty' then dme_ms_pick(data, array['id', 'pid', 'd', 'k', 'n', 'src', 'rev'])
        when 'bioex' then dme_ms_pick(data, array['id', 'pid', 'date', 'why'])
        when 'biorev' then dme_ms_pick(data, array['id', 'v', 'spec', 'from', 'to', 'sentAt', 'ansAt', 'ansBy', 'closed'])
          || case when jsonb_typeof(data -> 'applied') = 'object' then jsonb_build_object('applied', dme_ms_pick(data -> 'applied', array['at', 'by', 'pc', 'abs'])) else '{}'::jsonb end
      end as d
      from dme_records
     where not deleted and coll in ('pgts', 'faculty', 'status', 'rots', 'trots', 'sups', 'leaves', 'bioduty', 'bioex', 'biorev')
       and (coll <> 'biorev' or data ->> 'v' = '4') and (coll <> 'pgts' or data ->> 'reg' = 'Verified')
    union all
    select coll, id, ord, case when id = 'settings'
        then dme_ms_pick(data, array['bioHol', 'hols', 'leave_recent'])
          || jsonb_build_object('bio', coalesce(dme_ms_pick(data -> 'bio', array['day', 'start', 'grace', 'off', 'early', 'dup', 'min', 'mc', 'duties', 'dept', 'auto', 'xs', 'brd']), '{}'::jsonb))
        else data end
      from dme_records where not deleted and coll = 'meta' and id in ('settings', 'specs', 'sites')) t;
  return jsonb_build_object('ok', true, 'label', v_label, 'stamp', st, 'machine', m, 'rows', r);
end $$;

create or replace function public.dme_ms_punch(p_key text, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if length(coalesce(p_key, '')) < 32 or not exists (select 1 from dme_ms_link where key = p_key) then return jsonb_build_object('error', 'not_found'); end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 62 then return jsonb_build_object('error', 'range'); end if;
  return jsonb_build_object('users', '[]'::jsonb,
    'rows', coalesce((select jsonb_agg(jsonb_build_object('u', b.uid, 't', to_char(b.ts, 'YYYY-MM-DD HH24:MI:SS'), 's', b.st, 'v', b.vf) order by b.ts)
      from dme_bio_punch b where b.ts >= p_from and b.ts < p_to + 2
       and btrim(b.uid) in (select btrim(p.data ->> 'bioNo') from dme_records p where p.coll = 'pgts' and not p.deleted and p.data ->> 'reg' = 'Verified' and p.data ->> 'bioNo' is not null)), '[]'::jsonb));
end $$;

revoke all on function public.dme_ms_pick(jsonb, text[]) from public, anon, authenticated;
revoke all on function public.dme_ms_links() from public, anon;
revoke all on function public.dme_ms_link_new(text) from public, anon;
revoke all on function public.dme_ms_link_del(bigint) from public, anon;
revoke all on function public.dme_ms_get(text, text) from public;
revoke all on function public.dme_ms_punch(text, date, date) from public;
grant execute on function public.dme_ms_links(), public.dme_ms_link_new(text), public.dme_ms_link_del(bigint) to authenticated;
grant execute on function public.dme_ms_get(text, text), public.dme_ms_punch(text, date, date) to anon, authenticated;

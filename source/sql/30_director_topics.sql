-- =====================================================================
-- 30 · The Director's topics for the Executive Director — Jan 2027
-- Safe to run more than once. Run it in Supabase → SQL Editor → Run.
-- No records are changed. The topics and decisions are kept in a table of their own, not with the office's records,
-- so they never reach another person's screen: each person can read and change only what was saved with their own login.
--   dme_ed_topic   the topics (nobody can read this table directly)
--   dme_ed_list    my topics
--   dme_ed_save    save one of my topics (refused if it was changed on another device meanwhile)
--   dme_ed_del     delete one of my topics
-- =====================================================================
create table if not exists public.dme_ed_topic (
  owner      text not null,
  id         text not null,
  data       jsonb not null,
  rev        int not null default 1,
  updated_at timestamptz not null default now(),
  primary key (owner, id)
);
alter table public.dme_ed_topic enable row level security;
revoke all on public.dme_ed_topic from public, anon, authenticated;

create or replace function public.dme_ed_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me text := lower(coalesce(public.dme_email(), ''));
begin
  if me = '' or public.dme_role() is distinct from 'Admin' then return jsonb_build_object('error', 'not_allowed'); end if;
  return jsonb_build_object('ok', true, 'topics', coalesce((select jsonb_agg(t.data || jsonb_build_object('id', t.id, 'rev', t.rev) order by t.updated_at, t.id)
    from dme_ed_topic t where t.owner = me), '[]'::jsonb));
end $$;

-- p_rev: the version this change was made on (0 for a new topic)
create or replace function public.dme_ed_save(p_id text, p_data jsonb, p_rev int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me text := lower(coalesce(public.dme_email(), '')); r int;
begin
  if me = '' or public.dme_role() is distinct from 'Admin' then return jsonb_build_object('error', 'not_allowed'); end if;
  if coalesce(p_id, '') = '' or length(p_id) > 60 or jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text) > 60000 then
    return jsonb_build_object('error', 'bad'); end if;
  if coalesce(p_rev, 0) = 0 then
    insert into dme_ed_topic (owner, id, data) values (me, p_id, p_data - 'id' - 'rev') on conflict (owner, id) do nothing returning rev into r;
  else
    update dme_ed_topic set data = p_data - 'id' - 'rev', rev = rev + 1, updated_at = now() where owner = me and id = p_id and rev = p_rev returning rev into r;
  end if;
  if r is null then return jsonb_build_object('error', 'changed'); end if;
  return jsonb_build_object('ok', true, 'rev', r);
end $$;

create or replace function public.dme_ed_del(p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me text := lower(coalesce(public.dme_email(), ''));
begin
  if me = '' or public.dme_role() is distinct from 'Admin' then return jsonb_build_object('error', 'not_allowed'); end if;
  delete from dme_ed_topic where owner = me and id = p_id;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.dme_ed_list() from public, anon;
revoke all on function public.dme_ed_save(text, jsonb, int) from public, anon;
revoke all on function public.dme_ed_del(text) from public, anon;
grant execute on function public.dme_ed_list(), public.dme_ed_save(text, jsonb, int), public.dme_ed_del(text) to authenticated;

-- =====================================================================
-- 25 · Fingerprint attendance: more than one machine — Dec 2026
-- Safe to run more than once. Run it in Supabase → SQL Editor → Run.
-- Needs 12_biometric.sql first. Punches and people were already kept per machine (serial number);
-- this adds what each machine last reported, so the app can show every machine on its own.
--   dme_bio_dev        one row per machine (serial number): last report from the office computer
--   dme_bio_dev_info   the bridge (with its key, bridge 1.6): a machine's report
--   dme_bio_devs       staff: every machine and its last report
-- Fingerprints themselves never come here: the office computer copies them from machine to machine
-- over the office network.
-- =====================================================================
create table if not exists public.dme_bio_dev (
  sn      text primary key,
  seen    timestamptz,
  info    jsonb,
  key_id  bigint
);
alter table public.dme_bio_dev enable row level security;

create or replace function public.dme_bio_dev_info(p_key text, p_sn text, p_info jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k bigint; s text := left(trim(coalesce(p_sn, '')), 40);
begin
  select id into k from dme_bio_key where hash = dme_bio_hash(p_key) and not revoked;
  if k is null then return jsonb_build_object('error', 'bad_key'); end if;
  if s = '' or s !~ '^[0-9A-Za-z._ -]{1,40}$' then return jsonb_build_object('error', 'bad_sn'); end if;
  if p_info is not null and length(p_info::text) > 4000 then return jsonb_build_object('error', 'too_long'); end if;
  insert into dme_bio_dev (sn, seen, info, key_id) values (s, now(), p_info, k)
  on conflict (sn) do update set seen = now(), info = excluded.info, key_id = excluded.key_id;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.dme_bio_dev_info(text, text, jsonb) from public;
grant execute on function public.dme_bio_dev_info(text, text, jsonb) to anon, authenticated;

create or replace function public.dme_bio_devs() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if public.dme_role() is null then return jsonb_build_object('error', 'not_staff'); end if;
  return jsonb_build_object('list', coalesce((select jsonb_agg(jsonb_build_object('sn', d.sn, 'seen', d.seen, 'info', d.info,
      'key', d.key_id, 'pc', k.label, 'off', coalesce(k.revoked, true),
      'users', (select count(*) from dme_bio_user u where u.sn = d.sn),
      'last', (select max(ts) from dme_bio_punch p where p.sn = d.sn)) order by d.seen)
    from dme_bio_dev d left join dme_bio_key k on k.id = d.key_id), '[]'::jsonb));
end $$;
revoke all on function public.dme_bio_devs() from public;
grant execute on function public.dme_bio_devs() to authenticated;

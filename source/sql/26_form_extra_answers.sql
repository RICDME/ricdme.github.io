-- =====================================================================
-- 26 · Questions added to the observership and PGT registration forms — Dec 2026
-- Safe to run more than once. Run it in Supabase → SQL Editor → Run.
-- The DME&T office can now add its own questions to the online observership form
-- and the PGT registration form (Settings → Online forms → "Questions on the form").
-- The questions are kept in the settings (forms.obs.xq, forms.pgt.xq), which the
-- forms already read. The answers need these two functions to be saved:
--   dme_submit_obs_x   the observership form: the same as dme_submit_obs, plus the added answers
--   dme_submit_pgt_x   the PGT registration form: the same as dme_submit_pgt, plus the added answers
-- Both call the existing function unchanged, then keep only answers to questions that are in the
-- settings (text cut to 4000 letters) on the new record, under "x", with each question's wording under "xt".
-- Until this is run, the forms still work and send the usual details without the added answers.
-- =====================================================================
create or replace function public.dme_x_clean(q jsonb, x jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare e jsonb; k text; v jsonb; t text; outx jsonb := '{}'::jsonb; outt jsonb := '{}'::jsonb;
begin
  if q is null or x is null or jsonb_typeof(q) <> 'array' or jsonb_typeof(x) <> 'object' then
    return jsonb_build_object('x', outx, 'xt', outt); end if;
  for e in select a from jsonb_array_elements(q) a where jsonb_typeof(a) = 'object' limit 200 loop
    k := e ->> 'k';
    if coalesce(k, '') = '' or length(k) > 60 or not (x ? k) or coalesce(e ->> 'type', '') in ('sched', 'roster', 'items') then continue; end if;
    v := x -> k; t := jsonb_typeof(v);
    if t = 'string' then v := to_jsonb(left(trim(v #>> '{}'), 4000));
    elsif t = 'number' then v := v;
    elsif t = 'array' then
      v := (select coalesce(jsonb_agg(to_jsonb(left(a #>> '{}', 500))), '[]'::jsonb)
              from (select a from jsonb_array_elements(v) a where jsonb_typeof(a) in ('string', 'number') limit 50) s);
    else continue; end if;
    if v = '""'::jsonb or v = '[]'::jsonb then continue; end if;
    outx := outx || jsonb_build_object(k, v);
    outt := outt || jsonb_build_object(k, left(coalesce(nullif(e ->> 't', ''), k), 300));
  end loop;
  return jsonb_build_object('x', outx, 'xt', outt);
end $$;
revoke all on function public.dme_x_clean(jsonb, jsonb) from public, anon, authenticated;

create or replace function public.dme_submit_obs_x(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; c jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' or length(coalesce(p -> 'x', '{}'::jsonb)::text) > 30000 then
    return jsonb_build_object('error', 'invalid'); end if;
  r := dme_submit_obs(p - 'x');
  if coalesce(r ->> 'ok', '') = 'true' and jsonb_typeof(p -> 'x') = 'object' then
    select dme_x_clean(data -> 'forms' -> 'obs' -> 'xq', p -> 'x') into c from dme_records where coll = 'meta' and id = 'settings' and not deleted;
    if c is not null and c -> 'x' <> '{}'::jsonb then
      update dme_records set data = data || jsonb_build_object('x', c -> 'x', 'xt', c -> 'xt')
       where coll = 'visitors' and not deleted and data ->> 'kind' = 'obs' and data ->> 'src' = 'form'
         and data #>> '{fees,0,challan}' = r ->> 'challan';
    end if;
  end if;
  return r;
end $$;
revoke all on function public.dme_submit_obs_x(jsonb) from public;
grant execute on function public.dme_submit_obs_x(jsonb) to anon, authenticated;

create or replace function public.dme_submit_pgt_x(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; c jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' or length(coalesce(p -> 'x', '{}'::jsonb)::text) > 30000 then
    return jsonb_build_object('error', 'invalid'); end if;
  r := dme_submit_pgt(p - 'x');
  if coalesce(r ->> 'ok', '') = 'true' and jsonb_typeof(p -> 'x') = 'object' then
    select dme_x_clean(data -> 'forms' -> 'pgt' -> 'xq', p -> 'x') into c from dme_records where coll = 'meta' and id = 'settings' and not deleted;
    if c is not null and c -> 'x' <> '{}'::jsonb then
      update dme_records set data = data || jsonb_build_object('x', c -> 'x', 'xt', c -> 'xt')
       where coll = 'pgts' and not deleted and data ->> 'reg' = 'Pending' and data ->> 'code' = r ->> 'ref';
    end if;
  end if;
  return r;
end $$;
revoke all on function public.dme_submit_pgt_x(jsonb) from public;
grant execute on function public.dme_submit_pgt_x(jsonb) to anon, authenticated;

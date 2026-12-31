-- =====================================================================
-- 29 · Observership form: requested start date — Dec 2026
-- Safe to run more than once. Run it in Supabase → SQL Editor → Run.
-- Works whether or not 26 was run (it repeats the two functions of 26 the observership form needs).
-- No existing records are changed.
-- The online observership form now asks for the date the applicant wants to start; the end date is worked out from the
-- duration. dme_submit_obs_x: the same as before, and also keeps the requested start date ("reqStart") on the new record.
-- Until this is run the form still works, but the requested date is only on the applicant's printed form.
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
declare r jsonb; c jsonb; ds text := coalesce(p ->> 'reqStart', ''); today text := to_char(now() at time zone 'Asia/Karachi', 'YYYY-MM-DD');
begin
  if p is null or jsonb_typeof(p) <> 'object' or length(coalesce(p -> 'x', '{}'::jsonb)::text) > 30000 then
    return jsonb_build_object('error', 'invalid'); end if;
  -- a real date, from today up to a year ahead (forms opened before this update do not send one)
  if ds <> '' then
    if ds !~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' or ds < today or ds > to_char((now() at time zone 'Asia/Karachi') + interval '1 year', 'YYYY-MM-DD') then
      return jsonb_build_object('error', 'bad_start'); end if;
    begin perform ds::date; exception when others then return jsonb_build_object('error', 'bad_start'); end;
  end if;
  r := dme_submit_obs(p - 'x' - 'reqStart');
  if coalesce(r ->> 'ok', '') = 'true' and ds <> '' then
    update dme_records set data = data || jsonb_build_object('reqStart', ds)
     where coll = 'visitors' and not deleted and data ->> 'kind' = 'obs' and data ->> 'src' = 'form'
       and data #>> '{fees,0,challan}' = r ->> 'challan';
  end if;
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

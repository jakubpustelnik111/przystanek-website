-- Kompas: zdarzenia z zachowania użytkowników na stronie (wersja 1, 13.12.2026)
-- Zbierane TYLKO po zgodzie odwiedzającego. Bez danych osobowych: bez wartości pól formularza, bez IP.

create table if not exists public.ux_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  site text not null check (char_length(site) between 1 and 40),
  sid text not null check (char_length(sid) between 6 and 40),
  path text check (char_length(path) <= 120),
  type text not null check (char_length(type) between 1 and 30),
  target text check (char_length(target) <= 160),
  val numeric check (val between -1000000 and 1000000),
  device text check (char_length(device) <= 10),
  meta jsonb check (meta is null or pg_column_size(meta) <= 1500)
);
create index if not exists ux_events_site_at on public.ux_events (site, at);
create index if not exists ux_events_sid on public.ux_events (sid);

alter table public.ux_events enable row level security;
drop policy if exists "ux_insert_anon" on public.ux_events;
create policy "ux_insert_anon" on public.ux_events for insert to anon, authenticated
  with check (at > now() - interval '5 minutes' and at < now() + interval '5 minutes');
drop policy if exists "ux_select_admin" on public.ux_events;
create policy "ux_select_admin" on public.ux_events for select to authenticated using (public.is_admin());
grant insert on public.ux_events to anon, authenticated;
grant select on public.ux_events to authenticated;

-- Podsumowanie za okres (do raportów). Tylko dla właściciela bazy (MCP / panel SQL), nie dla gości.
-- p_urz: null = wszystkie urządzenia, 'mobile' = telefon, 'desktop' = komputer.
drop function if exists public.kompas_raport(text, timestamptz, timestamptz);
create or replace function public.kompas_raport(p_site text, p_od timestamptz, p_do timestamptz, p_urz text default null)
returns jsonb language sql stable security definer set search_path = public as $$
with e as (select * from ux_events where site = p_site and at >= p_od and at < p_do and (p_urz is null or device = p_urz)),
s as (select sid, min(device) device, min(at) start, max(at) koniec,
             bool_or(type='goal' and target='wybor_daty') data_wybrana,
             bool_or(type='form_start') form_start,
             bool_or(type='form_submit') form_submit,
             bool_or(type='form_result' and (meta->>'ok')::boolean) form_ok,
             bool_or(type='view' and path like '/rezerwacje/%') rez_view
      from e group by sid)
select jsonb_build_object(
 'okres', jsonb_build_object('od', p_od, 'do', p_do),
 'urzadzenie', coalesce(p_urz, 'wszystkie'),
 'sesje', (select count(*) from s),
 'urzadzenia', (select coalesce(jsonb_object_agg(coalesce(device,'?'), n),'{}') from (select device, count(*) n from s group by device) x),
 'odslony', (select coalesce(jsonb_object_agg(path, n),'{}') from (select path, count(*) n from e where type='view' group by path order by n desc limit 15) x),
 'zrodla', (select coalesce(jsonb_object_agg(z, n),'{}') from (select coalesce(meta->>'ref','(bezpośrednio)') z, count(*) n from e where type='view' and (meta->>'first')::boolean group by 1 order by n desc limit 10) x),
 'lejek_rezerwacji', jsonb_build_object(
    'wszystkie_sesje', (select count(*) from s),
    'zobaczyly_rezerwacje', (select count(*) from s where rez_view),
    'wybraly_date', (select count(*) from s where data_wybrana),
    'zaczely_formularz', (select count(*) from s where form_start),
    'kliknely_wyslij', (select count(*) from s where form_submit),
    'wyslaly_poprawnie', (select count(*) from s where form_ok)),
 'przewiniecie', (select coalesce(jsonb_object_agg(path, d),'{}') from (select path, jsonb_build_object('25',count(*) filter (where val>=25),'50',count(*) filter (where val>=50),'75',count(*) filter (where val>=75),'100',count(*) filter (where val>=100),'odslon',count(*)) d from (select sid, path, max(val) val from e where type='scroll' group by sid, path) y group by path) x),
 'sekcje', (select coalesce(jsonb_agg(x order by sesje desc),'[]') from (select path, target sekcja, count(distinct sid) sesje, round(avg(val)) sredni_czas_s from e where type='section' group by path, target) x),
 'klikniecia', (select coalesce(jsonb_agg(x order by n desc),'[]') from (select path, target, count(*) n, count(distinct sid) sesje from e where type in ('click','goal','outbound') group by path, target order by n desc limit 40) x),
 'wsciekle_klikniecia', (select coalesce(jsonb_agg(x order by n desc),'[]') from (select path, target, count(*) n from e where type='rage' group by path, target order by n desc limit 15) x),
 'martwe_klikniecia', (select coalesce(jsonb_agg(x order by n desc),'[]') from (select path, target, count(*) n, count(distinct sid) sesje from e where type='deadclick' group by path, target order by n desc limit 20) x),
 'pola_formularza', (select coalesce(jsonb_agg(x order by target),'[]') from (select target, count(distinct sid) sesje, count(*) filter (where (meta->>'filled')::boolean) wypelnione, round(avg(val)/1000.0,1) sredni_czas_s from e where type='field' group by target) x),
 'opcje', (select coalesce(jsonb_object_agg(target, n),'{}') from (select target, count(*) filter (where val=1) n from e where type='option' group by target) x),
 'komunikaty_formularza', (select coalesce(jsonb_agg(x order by n desc),'[]') from (select target, (meta->>'ok')::boolean ok, count(*) n from e where type='form_result' group by 1,2) x),
 'bledy_js', (select coalesce(jsonb_agg(x order by n desc),'[]') from (select target, count(*) n from e where type='error' group by target order by n desc limit 10) x),
 'czas_aktywny_s', (select jsonb_build_object('mediana', percentile_cont(0.5) within group (order by val), 'srednia', round(avg(val))) from (select sid, sum(val) val from e where type='time' group by sid) x)
);
$$;
revoke all on function public.kompas_raport(text, timestamptz, timestamptz, text) from public, anon, authenticated;

-- Sprzątanie: zdarzenia starsze niż 180 dni (wywoływane przez raport tygodniowy).
create or replace function public.kompas_sprzatanie() returns integer language sql security definer set search_path = public as $$
  with d as (delete from ux_events where at < now() - interval '180 days' returning 1) select count(*)::int from d;
$$;
revoke all on function public.kompas_sprzatanie() from public, anon, authenticated;

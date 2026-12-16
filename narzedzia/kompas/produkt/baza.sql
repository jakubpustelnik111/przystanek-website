-- Kompas 2.0 – baza dla wielu klientów (jedna centralna baza Supabase).
-- Uruchamiać PO narzedzia/kompas/kompas.sql (tabela ux_events, funkcja is_admin()).
-- Skrypt jest idempotentny: można go uruchomić ponownie.
--
-- Co dodaje:
--  * kompas_strony – lista stron klientów (klucz strony, domeny, marka do raportu, lejek, Clarity)
--  * zapis zdarzeń tylko z aktywnej strony i z jej zarejestrowanej domeny (nagłówek Origin)
--  * kompas_raport() z ogólnym lejkiem klienta, powrotami, kampaniami (UTM) i formularzami

-- 1. Strony klientów ---------------------------------------------------------
create table if not exists public.kompas_strony (
  site       text primary key check (site ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  nazwa      text not null,                        -- nazwa klienta do raportu
  domeny     text[] not null default '{}',         -- np. {firma.pl} (subdomeny, np. www., też pasują)
  aktywna    boolean not null default true,        -- false = zapis wyłączony
  marka      jsonb not null default '{}'::jsonb,   -- {"kolor_glowny":"#..","kolor_akcent":"#..","kolor_akcent2":"#.."}
  cel        text,                                 -- główny cel strony prostymi słowami, np. „zapytanie o wycenę”
  lejek      jsonb not null default '[]'::jsonb,   -- kroki drogi do celu, opis niżej
  clarity    boolean not null default false,       -- czy pobierać dane z Microsoft Clarity (sekret CLARITY_TOKEN_<SITE>)
  kontakt    text,                                 -- osoba po stronie klienta (bez danych odwiedzających)
  utworzono  timestamptz not null default now()
);
-- Lejek: tablica kroków w kolejności, każdy {"nazwa":"...", "typ":"...", "wartosc":"..."}:
--   typ "strona"     – wizyta otworzyła adres zaczynający się od wartosc, np. "/kontakt"
--   typ "cel"        – zdarzenie celu o nazwie wartosc (data-kompas-cel albo konfiguracja cele)
--   typ "form_start" – zaczęto wypełniać formularz (wartosc = nazwa formularza albo pusta = dowolny)
--   typ "form_wyslij"– kliknięto wysłanie formularza (wartosc jw.)
--   typ "form_ok"    – formularz wysłany poprawnie (wartosc jw.)
--   typ "telefon" / "e-mail" – kliknięto numer telefonu / adres e-mail
comment on table public.kompas_strony is 'Kompas: strony klientów (klucz site, domeny, marka i lejek do raportu).';

alter table public.kompas_strony enable row level security;
drop policy if exists kompas_strony_admin on public.kompas_strony;
create policy kompas_strony_admin on public.kompas_strony for select to authenticated using (public.is_admin());
revoke all on public.kompas_strony from anon, authenticated;
grant select on public.kompas_strony to authenticated;

-- 2. Zapis tylko z zarejestrowanej domeny ------------------------------------
create or replace function public.kompas_zapis_ok(p_site text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  o text := lower(coalesce(current_setting('request.headers', true)::json->>'origin', ''));
  h text;
begin
  h := split_part(split_part(o, '://', 2), ':', 1);
  return exists (
    select 1 from kompas_strony s
    where s.site = p_site and s.aktywna
      and (cardinality(s.domeny) = 0
           or exists (select 1 from unnest(s.domeny) d where h = lower(d) or h like '%.' || lower(d))));
end $$;
revoke all on function public.kompas_zapis_ok(text) from public;
grant execute on function public.kompas_zapis_ok(text) to anon, authenticated;

drop policy if exists "ux_insert_anon" on public.ux_events;
create policy "ux_insert_anon" on public.ux_events for insert to anon, authenticated
  with check (at > now() - interval '5 minutes' and at < now() + interval '5 minutes'
              and public.kompas_zapis_ok(site));

-- 3. Raport ------------------------------------------------------------------
-- p_urz: null = wszystkie urządzenia, 'mobile' = telefon, 'desktop' = komputer, 'tablet'.
drop function if exists public.kompas_raport(text, timestamptz, timestamptz);
create or replace function public.kompas_raport(p_site text, p_od timestamptz, p_do timestamptz, p_urz text default null)
returns jsonb language sql stable security definer set search_path = public as $$
with e as (select * from ux_events where site = p_site and at >= p_od and at < p_do and (p_urz is null or device = p_urz)),
s as (select sid, min(device) device, min(at) start, max(at) koniec,
             bool_or(type='goal' and target='wybor_daty') data_wybrana,
             bool_or(type='form_start') form_start,
             bool_or(type='form_submit') form_submit,
             bool_or(type='form_result' and (meta->>'ok')::boolean) form_ok,
             bool_or(type='view' and path like '/rezerwacje/%') rez_view,
             bool_or(type='view' and (meta->>'powrot')::boolean) powrot,
             max((meta->>'wizyta')::int) filter (where type='view') wizyta
      from e group by sid),
k as (select lejek from kompas_strony where site = p_site),
kroki as (
  select i, x->>'nazwa' nazwa, x->>'typ' typ, coalesce(x->>'wartosc','') w
  from k, jsonb_array_elements(k.lejek) with ordinality as t(x, i))
select jsonb_build_object(
 'okres', jsonb_build_object('od', p_od, 'do', p_do),
 'urzadzenie', coalesce(p_urz, 'wszystkie'),
 'sesje', (select count(*) from s),
 'urzadzenia', (select coalesce(jsonb_object_agg(coalesce(device,'?'), n),'{}') from (select device, count(*) n from s group by device) x),
 'powroty', jsonb_build_object(
    'nowe_wizyty', (select count(*) from s where not coalesce(powrot,false)),
    'powracajace', (select count(*) from s where powrot),
    'wizyty_2_3', (select count(*) from s where wizyta between 2 and 3),
    'wizyty_4_plus', (select count(*) from s where wizyta >= 4)),
 'odslony', (select coalesce(jsonb_object_agg(path, n),'{}') from (select path, count(*) n from e where type='view' group by path order by n desc limit 15) x),
 'zrodla', (select coalesce(jsonb_object_agg(z, n),'{}') from (select coalesce(meta->>'utm_source', meta->>'ref','(bezpośrednio)') z, count(*) n from e where type='view' and (meta->>'first')::boolean group by 1 order by n desc limit 12) x),
 'kampanie', (select coalesce(jsonb_agg(x order by n desc),'[]') from (select meta->>'utm_source' zrodlo, meta->>'utm_medium' medium, meta->>'utm_campaign' kampania, count(*) n from e where type='view' and (meta->>'first')::boolean and meta ? 'utm_source' group by 1,2,3 order by n desc limit 15) x),
 'lejek', (select coalesce(jsonb_agg(jsonb_build_object('krok', i, 'nazwa', nazwa, 'wizyty',
     (select count(distinct ev.sid) from e ev where
        case kroki.typ
          when 'strona'      then ev.type='view' and ev.path like kroki.w || '%'
          when 'cel'         then ev.type='goal' and ev.target = kroki.w
          when 'form_start'  then ev.type='form_start' and (kroki.w = '' or ev.target = kroki.w)
          when 'form_wyslij' then ev.type='form_submit' and (kroki.w = '' or ev.target = kroki.w)
          when 'form_ok'     then ev.type='form_result' and (ev.meta->>'ok')::boolean and (kroki.w = '' or ev.meta->>'form' = kroki.w)
          when 'telefon'     then ev.type='outbound' and ev.target = 'telefon'
          when 'e-mail'      then ev.type='outbound' and ev.target = 'e-mail'
          else false end)) order by i), '[]') from kroki),
 'lejek_rezerwacji', jsonb_build_object(
    'wszystkie_sesje', (select count(*) from s),
    'zobaczyly_rezerwacje', (select count(*) from s where rez_view),
    'wybraly_date', (select count(*) from s where data_wybrana),
    'zaczely_formularz', (select count(*) from s where form_start),
    'kliknely_wyslij', (select count(*) from s where form_submit),
    'wyslaly_poprawnie', (select count(*) from s where form_ok)),
 'formularze', (select coalesce(jsonb_agg(x order by start desc),'[]') from (
    select f, count(distinct sid) filter (where type='form_start') start,
              count(distinct sid) filter (where type='form_submit') wyslij,
              count(distinct sid) filter (where type='form_result' and (meta->>'ok')::boolean) ok
    from (select sid, type, meta, case when type='form_result' then meta->>'form' else target end f from e where type in ('form_start','form_submit','form_result')) y group by f) x),
 'przewiniecie', (select coalesce(jsonb_object_agg(path, d),'{}') from (select path, jsonb_build_object('25',count(*) filter (where val>=25),'50',count(*) filter (where val>=50),'75',count(*) filter (where val>=75),'100',count(*) filter (where val>=100),'odslon',count(*)) d from (select sid, path, max(val) val from e where type='scroll' group by sid, path) y group by path) x),
 'sekcje', (select coalesce(jsonb_agg(x order by sesje desc),'[]') from (select path, target sekcja, count(distinct sid) sesje, round(avg(val)) sredni_czas_s from e where type='section' group by path, target) x),
 'cele', (select coalesce(jsonb_object_agg(target, n),'{}') from (select target, count(distinct sid) n from e where type='goal' group by target) x),
 'klikniecia', (select coalesce(jsonb_agg(x order by n desc),'[]') from (select path, target, count(*) n, count(distinct sid) sesje from e where type in ('click','goal','outbound') group by path, target order by n desc limit 40) x),
 'wsciekle_klikniecia', (select coalesce(jsonb_agg(x order by n desc),'[]') from (select path, target, count(*) n from e where type='rage' group by path, target order by n desc limit 15) x),
 'martwe_klikniecia', (select coalesce(jsonb_agg(x order by n desc),'[]') from (select path, target, count(*) n, count(distinct sid) sesje from e where type='deadclick' group by path, target order by n desc limit 20) x),
 'pola_formularza', (select coalesce(jsonb_agg(x order by target),'[]') from (select meta->>'form' formularz, target, count(distinct sid) sesje, count(*) filter (where (meta->>'filled')::boolean) wypelnione, round(avg(val)/1000.0,1) sredni_czas_s from e where type='field' group by 1, target) x),
 'opcje', (select coalesce(jsonb_object_agg(target, n),'{}') from (select target, count(*) filter (where val=1) n from e where type='option' group by target) x),
 'komunikaty_formularza', (select coalesce(jsonb_agg(x order by n desc),'[]') from (select target, (meta->>'ok')::boolean ok, count(*) n from e where type='form_result' group by 1,2) x),
 'bledy_js', (select coalesce(jsonb_agg(x order by n desc),'[]') from (select target, count(*) n from e where type='error' group by target order by n desc limit 10) x),
 'czas_aktywny_s', (select jsonb_build_object('mediana', percentile_cont(0.5) within group (order by val), 'srednia', round(avg(val))) from (select sid, sum(val) val from e where type='time' group by sid) x)
);
$$;
revoke all on function public.kompas_raport(text, timestamptz, timestamptz, text) from public, anon, authenticated;

-- 4. Pomocnicze: lista klientów z liczbą wizyt (dla właściciela) --------------
create or replace function public.kompas_klienci(p_dni int default 7) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'site', s.site, 'nazwa', s.nazwa, 'aktywna', s.aktywna, 'domeny', s.domeny, 'clarity', s.clarity,
    'wizyty', (select count(distinct sid) from ux_events e where e.site = s.site and e.at > now() - make_interval(days => p_dni)),
    'ostatnie_zdarzenie', (select max(at) from ux_events e where e.site = s.site)) order by s.site), '[]')
  from kompas_strony s;
$$;
revoke all on function public.kompas_klienci(int) from public, anon, authenticated;

-- 5. Strony zarejestrowane w tej bazie (przykład wpisu klienta – patrz nowy-klient.md) --
insert into public.kompas_strony (site, nazwa, domeny, marka, cel, lejek, clarity) values
 ('przystanek', 'Przystanek Duży Pokój', '{przystanekduzypokoj.pl}',
  '{"kolor_glowny":"#203566","kolor_akcent":"#de9100","kolor_akcent2":"#e8578f"}',
  'prośba o rezerwację sali',
  '[{"nazwa":"Otworzyli Rezerwacje","typ":"strona","wartosc":"/rezerwacje/"},
    {"nazwa":"Wybrali dzień w kalendarzu","typ":"cel","wartosc":"wybor_daty"},
    {"nazwa":"Zaczęli formularz","typ":"form_start","wartosc":"rezerwacja"},
    {"nazwa":"Kliknęli „Wyślij”","typ":"form_wyslij","wartosc":"rezerwacja"},
    {"nazwa":"Wysłali poprawnie","typ":"form_ok","wartosc":"rezerwacja"}]', true),
 ('demo', 'Kompas – strona demo', '{localhost}',
  '{"kolor_glowny":"#1f3a5f","kolor_akcent":"#e07a1f","kolor_akcent2":"#2a9d8f"}',
  'zapytanie o wycenę',
  '[{"nazwa":"Otworzyli Kontakt","typ":"strona","wartosc":"/#kontakt"},
    {"nazwa":"Zaczęli formularz","typ":"form_start","wartosc":""},
    {"nazwa":"Wysłali formularz","typ":"form_ok","wartosc":""}]', false)
on conflict (site) do nothing;

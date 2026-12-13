-- Kompas + Microsoft Clarity: dzienne dane z Clarity Data Export API.
-- 1) Uruchom ten plik w Supabase. 2) Wdróż clarity/clarity-pobierz.ts jako Edge Function
--    "clarity-pobierz" (verify_jwt = false). 3) W Edge Functions → Secrets dodaj CLARITY_TOKEN
--    (Clarity: Settings → Data Export → Generate new API token).
-- Limit Clarity: 10 zapytań na projekt dziennie, dane tylko z ostatnich 1–3 dni,
-- dlatego pobieramy raz na dobę i odkładamy historię tutaj.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.clarity_dzien (
  id bigserial primary key,
  site text not null default 'przystanek',
  dzien date not null,
  wymiar text not null default 'ogolem',   -- ogolem | URL | Device | Source
  dane jsonb not null,                     -- odpowiedź API bez zmian
  pobrano timestamptz not null default now(),
  unique (site, dzien, wymiar)
);
alter table public.clarity_dzien enable row level security;
drop policy if exists clarity_admin_czyta on public.clarity_dzien;
create policy clarity_admin_czyta on public.clarity_dzien for select using (public.is_admin());
revoke all on public.clarity_dzien from anon, authenticated;
grant select on public.clarity_dzien to authenticated;

-- Codziennie 4:07 UTC (5:07 zimą / 6:07 latem w Polsce). Podmień adres projektu.
select cron.schedule('clarity-pobierz-codziennie', '7 4 * * *',
  $$select net.http_post(url := 'https://PROJEKT.supabase.co/functions/v1/clarity-pobierz',
                         body := '{}'::jsonb, timeout_milliseconds := 60000)$$);

-- Podgląd do raportu (metryki ogółem dzień po dniu):
-- select dzien, m->>'metricName' metryka, m->'information'->0 wartosc
--   from clarity_dzien, jsonb_array_elements(dane) m
--  where site = 'przystanek' and wymiar = 'ogolem' and dzien > current_date - 7 order by dzien;

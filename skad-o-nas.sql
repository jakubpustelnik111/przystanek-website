-- 13.12.2026: nieobowiązkowe pytanie „Skąd o nas wiesz?” w formularzu rezerwacji (uruchomione w Supabase)
alter table public.reservations add column if not exists source text check (source is null or char_length(source) <= 80);
comment on column public.reservations.source is 'Skąd klient wie o sali (pole nieobowiązkowe w formularzu)';
grant insert (source) on public.reservations to anon, authenticated;
grant select (source), update (source) on public.reservations to authenticated;
notify pgrst, 'reload schema';
-- Podsumowanie odpowiedzi:
-- select coalesce(source,'nie podano') skad, count(*) from public.reservations group by 1 order by 2 desc;

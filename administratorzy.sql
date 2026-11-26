-- Lista administratorów strony (od 26.11.2026). Wykonane przez konektor Supabase (migracje admins_list, admins_tighten_grants).
-- Dodanie kolejnej osoby: 1) Supabase → Authentication → Users → Add user (mail + hasło),
--                         2) insert into public.admins(email, name) values ('mail@przyklad.pl','Imię');
-- Usunięcie: delete from public.admins where email = 'mail@przyklad.pl';
create table if not exists public.admins (
  email text primary key check (email = lower(email)),
  name text,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
insert into public.admins(email, name) values
  ('jakubpustelnik2006@gmail.com','Jakub'),
  ('robmydarta@gmail.com','Paweł')
on conflict (email) do nothing;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where a.email = lower(coalesce(auth.jwt() ->> 'email','')));
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- wszystkie reguły administratora sprawdzają teraz public.is_admin() zamiast jednego maila
alter policy "admin moze czytac" on public.reservations using (public.is_admin());
alter policy "admin moze usuwac" on public.reservations using (public.is_admin());
alter policy "admin moze edytowac" on public.reservations using (public.is_admin()) with check (public.is_admin());
alter policy "admin moze dodawac" on public.reservations with check (public.is_admin());
alter policy "r4b4n events admin delete" on public.r4b4n_events using (public.is_admin());
alter policy "r4b4n events admin insert" on public.r4b4n_events with check (public.is_admin());
alter policy "r4b4n events admin update" on public.r4b4n_events using (public.is_admin()) with check (public.is_admin());
alter policy "venue events admin delete" on public.venue_events using (public.is_admin());
alter policy "venue events admin insert" on public.venue_events with check (public.is_admin());
alter policy "venue events admin update" on public.venue_events using (public.is_admin()) with check (public.is_admin());
alter policy "posters admin delete" on storage.objects using (bucket_id = 'posters' and public.is_admin());
alter policy "posters admin insert" on storage.objects with check (bucket_id = 'posters' and public.is_admin());
-- visit_stats(): na początku `if not public.is_admin() then raise exception 'FORBIDDEN'`
revoke execute on function public.reservations_guard() from anon, authenticated;

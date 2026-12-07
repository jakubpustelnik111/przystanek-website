-- Link do wydarzenia na Facebooku przy wydarzeniach r4b4n. Wykonane 7.12.2026 przez konektor Supabase (migracja r4b4n_fb_url).
alter table public.r4b4n_events add column if not exists fb_url text;
alter table public.r4b4n_events drop constraint if exists r4b4n_events_fb_url_check;
alter table public.r4b4n_events add constraint r4b4n_events_fb_url_check check (fb_url is null or (fb_url ~ '^https?://' and char_length(fb_url) <= 500));

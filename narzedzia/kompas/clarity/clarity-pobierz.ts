// Edge Function "clarity-pobierz" (Supabase, verify_jwt = false) – Kompas 2.0, wiele stron.
// Raz na dobę pobiera dane z Microsoft Clarity (Data Export API) dla każdej aktywnej strony z kompas_strony.clarity = true
// i zapisuje je do clarity_dzien. Limit Clarity: 10 zapytań na projekt dziennie, dane z ostatnich 24 h; funkcja robi 4 na stronę.
// Tokeny: sekret CLARITY_TOKEN_<SITE> (wielkie litery, „-” → „_”, np. CLARITY_TOKEN_PANI_ANIA);
// dla strony „przystanek” działa też stary sekret CLARITY_TOKEN.
// Funkcja nie zwraca danych i dla każdej strony pobiera najwyżej raz w „oknie” zaczynającym się codziennie o 4:00 UTC,
// więc publiczny adres nie pozwala ani czytać danych, ani zużyć limitu, a ręczne pobranie wieczorem nie blokuje porannego.
import { createClient } from "jsr:@supabase/supabase-js@2";

const WYMIARY: (string | null)[] = [null, "URL", "Device", "Source"];
const API = "https://www.clarity.ms/export-data/api/v1/project-live-insights";

function token(site: string): string | undefined {
  return Deno.env.get("CLARITY_TOKEN_" + site.toUpperCase().replace(/-/g, "_")) ??
    (site === "przystanek" ? Deno.env.get("CLARITY_TOKEN") : undefined);
}

Deno.serve(async () => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: strony, error } = await db.from("kompas_strony").select("site").eq("aktywna", true).eq("clarity", true);
  if (error) return odp(500, { blad: error.message });

  const okno = new Date(); okno.setUTCHours(4, 0, 0, 0);
  if (okno.getTime() > Date.now()) okno.setUTCDate(okno.getUTCDate() - 1);
  // Dzień, którego dotyczą dane: data w Warszawie 12 h temu (przy pobraniu o 5:00 = wczoraj).
  const dzien = new Date(Date.now() - 12 * 3600e3).toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });

  const wynik: Record<string, unknown> = {};
  for (const { site } of strony ?? []) {
    const t = token(site);
    if (!t) { wynik[site] = "brak sekretu z tokenem"; continue; }
    const { data: ostatnie } = await db.from("clarity_dzien").select("pobrano")
      .eq("site", site).gte("pobrano", okno.toISOString()).limit(1);
    if (ostatnie && ostatnie.length) { wynik[site] = "pominięto – w tym oknie już pobrano"; continue; }
    const w: Record<string, string> = {};
    for (const wym of WYMIARY) {
      const r = await fetch(API + "?numOfDays=1" + (wym ? "&dimension1=" + wym : ""),
        { headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" } });
      const klucz = wym ?? "ogolem";
      if (!r.ok) { w[klucz] = "HTTP " + r.status; continue; }
      const dane = await r.json();
      const { error: e } = await db.from("clarity_dzien").upsert(
        { site, dzien, wymiar: klucz, dane, pobrano: new Date().toISOString() },
        { onConflict: "site,dzien,wymiar" });
      w[klucz] = e ? "błąd zapisu: " + e.message : "ok";
    }
    wynik[site] = w;
  }
  return odp(200, { dzien, wynik });
});

function odp(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

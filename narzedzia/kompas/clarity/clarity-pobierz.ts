// Edge Function "clarity-pobierz" (Supabase, verify_jwt = false).
// Pobiera dane z Microsoft Clarity (Data Export API) raz na dobę i zapisuje do clarity_dzien.
// Limit Clarity: 10 zapytań na projekt dziennie, dane z ostatnich 24 h.
// Funkcja nie zwraca danych, a drugie wywołanie w ciągu 20 h nic nie pobiera,
// więc publiczny adres nie pozwala ani czytać danych, ani zużyć limitu.
// Sekret: CLARITY_TOKEN. U klienta zmień SITE.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = "przystanek";
const WYMIARY: (string | null)[] = [null, "URL", "Device", "Source"];
const API = "https://www.clarity.ms/export-data/api/v1/project-live-insights";

Deno.serve(async () => {
  const token = Deno.env.get("CLARITY_TOKEN");
  if (!token) return odp(500, { blad: "brak sekretu CLARITY_TOKEN" });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const { data: ostatnie } = await db.from("clarity_dzien").select("pobrano")
    .eq("site", SITE).gt("pobrano", new Date(Date.now() - 20 * 3600e3).toISOString()).limit(1);
  if (ostatnie && ostatnie.length) return odp(200, { pominieto: "dane z ostatnich 20 h już są" });

  // Dzień, którego dotyczą dane: data w Warszawie 12 h temu (przy pobraniu o 5:00 = wczoraj).
  const dzien = new Date(Date.now() - 12 * 3600e3).toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
  const wynik: Record<string, string> = {};
  for (const w of WYMIARY) {
    const url = API + "?numOfDays=1" + (w ? "&dimension1=" + w : "");
    const r = await fetch(url, { headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" } });
    const klucz = w ?? "ogolem";
    if (!r.ok) { wynik[klucz] = "HTTP " + r.status; continue; }
    const dane = await r.json();
    const { error } = await db.from("clarity_dzien").upsert(
      { site: SITE, dzien, wymiar: klucz, dane, pobrano: new Date().toISOString() },
      { onConflict: "site,dzien,wymiar" });
    wynik[klucz] = error ? "blad zapisu: " + error.message : "ok";
  }
  return odp(200, { dzien, wynik });
});

function odp(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

// Strażnik strony Przystanek Duży Pokój
// Sprawdza: błędy JavaScript, błędy w konsoli, brakujące pliki (zdjęcia, CSS, JS),
// działanie bazy (kalendarz, wydarzenia) i najważniejsze elementy każdej zakładki.
// Uruchamia się w GitHub Actions: przy każdej zmianie (kopia lokalna) i codziennie (strona na żywo).
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.env.BASE_URL || "http://localhost:8767/";
const OUT = "raport";
fs.mkdirSync(OUT, { recursive: true });

// Co musi być widoczne w każdej zakładce
const WIDOKI = [
  { sciezka: "", nazwa: "start", wymagane: ["#v-start.on #wall .wtile", "#start-wydarzenia", "#kontakt", "nav a"] },
  { sciezka: "rezerwacje/", nazwa: "rezerwacje", wymagane: ["#v-rezerwacje.on #cal button", "#send", "#f-mail", "#v-rezerwacje .faq details"], tytul: /Wynajem sali/ },
  { sciezka: "r4b4n/", nazwa: "r4b4n", wymagane: ["#v-r4b4n.on #ecal .plain, #v-r4b4n.on #ecal button", "#v-r4b4n .gal .slide"], tytul: /r4b4n/ },
  { sciezka: "prywatnosc/", nazwa: "prywatnosc", wymagane: ["#v-prywatnosc.on h1"] },
  // stare linki z # (np. w bio Instagrama) mają przenosić na nowe adresy
  { sciezka: "#rezerwacje", nazwa: "stary-link-rezerwacje", wymagane: ["#v-rezerwacje.on #cal button"], adres: /\/rezerwacje\/$/ },
  { sciezka: "wynajem-sali/", nazwa: "stary-link-wynajem", wymagane: ["#v-rezerwacje.on #cal button"], adres: /\/rezerwacje\/$/ },
];
const URZADZENIA = [
  { nazwa: "komputer", viewport: { width: 1366, height: 900 } },
  { nazwa: "telefon", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
];
// Szum spoza strony, którego nie traktujemy jako usterki
const IGNORUJ = [/favicon/i, /ERR_BLOCKED_BY_CLIENT/i, /googletagmanager/i];

const problemy = [];
const zglos = (gdzie, co) => {
  const wpis = `- **${gdzie}**: ${co}`;
  if (problemy.includes(wpis)) return;
  problemy.push(wpis);
  console.log(`✗ ${gdzie}: ${co}`);
  // adnotacja widoczna na stronie uruchomienia w GitHub Actions także bez logowania
  if (process.env.GITHUB_ACTIONS) console.log(`::error title=Strażnik: ${gdzie}::${String(co).replace(/\r?\n/g, " ").slice(0, 400)}`);
};

const browser = await chromium.launch();
for (const u of URZADZENIA) {
  for (const w of WIDOKI) {
    const gdzie = `${u.nazwa} · /${w.sciezka}`;
    const ctx = await browser.newContext({ viewport: u.viewport, isMobile: !!u.isMobile, hasTouch: !!u.hasTouch });
    const page = await ctx.newPage();
    // test nie nabija licznika odwiedzin: strona uzna, że każda zakładka była już liczona w tej sesji
    await ctx.addInitScript(() => { for (const v of ["start", "rezerwacje", "r4b4n", "prywatnosc", "inne"]) sessionStorage.setItem("pdp_seen_" + v, "1"); });
    await page.route(/rpc\/track_visit/, r => r.fulfill({ status: 204, body: "" }));
    page.on("pageerror", e => zglos(gdzie, `błąd JavaScript: ${e.message}`));
    page.on("console", m => { if (m.type() === "error" && !IGNORUJ.some(x => x.test(m.text()))) zglos(gdzie, `błąd w konsoli: ${m.text().slice(0, 300)}`); });
    page.on("requestfailed", r => { const url = r.url(); if (!IGNORUJ.some(x => x.test(url))) zglos(gdzie, `nie wczytało się: ${url} (${r.failure()?.errorText})`); });
    page.on("response", r => {
      const url = r.url();
      if (r.status() >= 400 && !IGNORUJ.some(x => x.test(url))) zglos(gdzie, `HTTP ${r.status()}: ${url}`);
    });
    try {
      await page.goto(BASE + w.sciezka, { waitUntil: "networkidle", timeout: 45000 });
      await page.waitForTimeout(1500);
      for (const sel of w.wymagane) {
        const n = await page.locator(sel).count();
        if (!n) zglos(gdzie, `brak elementu na stronie: \`${sel}\``);
      }
      if (w.tytul && !w.tytul.test(await page.title())) zglos(gdzie, `zły tytuł strony: ${await page.title()}`);
      if (w.adres && !w.adres.test(page.url())) zglos(gdzie, `stary link nie przeniósł na nowy adres (jest: ${page.url()})`);
      // zdjęcia, które się nie wyświetliły (zepsuty plik lub zła ścieżka)
      const zepsute = await page.$$eval("img", imgs => imgs.filter(i => i.complete && i.naturalWidth === 0 && i.getAttribute("src")).map(i => i.getAttribute("src")));
      zepsute.forEach(s => zglos(gdzie, `zdjęcie się nie wyświetla: ${s}`));
      // tekst wychodzący poza ekran w poziomie (rozjechany układ)
      const szer = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (szer > 2) zglos(gdzie, `strona przewija się w bok o ${szer}px (coś wystaje poza ekran)`);
    } catch (e) {
      zglos(gdzie, `strona nie załadowała się: ${e.message.split("\n")[0]}`);
    }
    await page.screenshot({ path: `${OUT}/${u.nazwa}-${w.nazwa}.png`, fullPage: false });
    await ctx.close();
  }
}

// Baza danych: kalendarz i wydarzenia muszą odpowiadać
const src = fs.existsSync("js/main.js") ? fs.readFileSync("js/main.js", "utf8") : await (await fetch(BASE + "js/main.js")).text();
const url = (src.match(/SUPABASE_URL\s*=\s*"([^"]+)"/) || [])[1];
const key = (src.match(/SUPABASE_(?:ANON_)?KEY\s*=\s*"([^"]+)"/) || [])[1];
if (url && key) {
  for (const [nazwa, path, method] of [["kalendarz zajętych dni", "/rest/v1/rpc/busy_dates", "POST"], ["wydarzenia r4b4n", "/rest/v1/r4b4n_events?select=id&limit=1", "GET"], ["wydarzenia sali", "/rest/v1/venue_events?select=id&limit=1", "GET"]]) {
    try {
      const r = await fetch(url + path, { method, headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: method === "POST" ? "{}" : undefined });
      if (!r.ok) zglos("baza danych", `${nazwa}: HTTP ${r.status}`);
    } catch (e) { zglos("baza danych", `${nazwa}: brak połączenia (${e.message})`); }
  }
} else zglos("baza danych", "nie znalazłem adresu ani klucza Supabase w js/main.js");

await browser.close();
const unikalne = [...new Set(problemy)];
const raport = unikalne.length
  ? `## ❌ Strażnik znalazł ${unikalne.length} problem(ów)\n\nSprawdzana strona: ${BASE}\n\n${unikalne.join("\n")}\n\nZrzuty ekranu są w artefakcie „raport” tego uruchomienia.\n`
  : `## ✅ Strona działa\n\nSprawdzono ${WIDOKI.length} zakładki na komputerze i telefonie oraz bazę danych (${BASE}).\n`;
fs.writeFileSync(`${OUT}/raport.md`, raport);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, raport);
console.log(raport);
process.exit(unikalne.length ? 1 : 0);

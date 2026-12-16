"""Test Kompasu 2.0 w Chrome: baner, brak wysyłki bez zgody, pomiar po zgodzie, formularz, powroty, wykluczenie właściciela."""
# Uruchomienie: python3 test_kompas.py ../  (wymaga: pip install playwright && playwright install chromium)
import json, sys, threading, http.server, socketserver, functools, time
from playwright.sync_api import sync_playwright

DIR = sys.argv[1]
PORT = 8123
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=DIR)
H.log_message = lambda *a: None
srv = socketserver.TCPServer(("127.0.0.1", PORT), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://localhost:{PORT}/demo.html"

wyniki, zdarzenia = [], []
def ok(nazwa, warunek, extra=""):
    wyniki.append((nazwa, bool(warunek), extra)); print(("OK  " if warunek else "BŁĄD") + " " + nazwa + (" – " + str(extra) if extra else ""))

def kontekst(b, mobile=False):
    ctx = b.new_context(viewport={"width": 390, "height": 800} if mobile else {"width": 1280, "height": 900})
    zap = []
    def route(r):
        if r.request.method == "POST":
            zap.extend(json.loads(r.request.post_data or "[]"))
            hdr = r.request.headers
            zap_hdr.append(hdr.get("origin"))
        r.fulfill(status=201, body="")
    zap_hdr = []
    ctx.route("**/rest/v1/ux_events", route)
    ctx.route("**/clarity.ms/**", lambda r: r.fulfill(status=200, body=""))
    return ctx, zap, zap_hdr

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])

    # 1. bez zgody nic nie wychodzi
    ctx, zap, hdr = kontekst(b)
    pg = ctx.new_page(); bledy = []
    pg.on("pageerror", lambda e: bledy.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(500)
    ok("baner widoczny przy pierwszej wizycie", pg.is_visible("#kps-baner"))
    pg.screenshot(path="./baner-komputer.png")
    pg.mouse.wheel(0, 2000); pg.click("text=Poproś o wycenę"); pg.wait_for_timeout(9000)
    ok("bez zgody: zero wysłanych zdarzeń", len(zap) == 0, len(zap))

    # 2. zgoda i pomiar
    pg.click("text=Zgadzam się"); pg.wait_for_timeout(300)
    ok("baner znika po zgodzie", not pg.is_visible("#kps-baner"))
    pg.evaluate("window.scrollTo(0, document.body.scrollHeight)"); pg.wait_for_timeout(400)
    pg.evaluate("window.scrollTo(0, 0)"); pg.wait_for_timeout(300)
    pg.click("text=Poproś o wycenę"); pg.wait_for_timeout(300)
    pg.click("b:has-text('od 1900 zł')")
    for _ in range(3): pg.click("#opinie h2", delay=10)
    pg.click("#f-imie"); pg.keyboard.type("Jan"); pg.click("#f-email"); pg.keyboard.type("jan@example.com")
    pg.click("#f-opis"); pg.click("#f-montaz"); pg.click("button[type=submit]")
    pg.wait_for_timeout(1500)
    pg.evaluate("Kompas.cel('test_api')")
    pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    pg.evaluate("Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true}); document.dispatchEvent(new Event('visibilitychange'))")
    pg.wait_for_timeout(1000)
    typy = {}
    for z in zap: typy[z["type"]] = typy.get(z["type"], 0) + 1
    print("   typy:", typy)
    ok("odsłona z first i licznikiem wizyt", any(z["type"] == "view" and z["meta"].get("first") and z["meta"].get("wizyta") == 1 and z["meta"].get("powrot") is False for z in zap))
    ok("przewinięcie 25–100%", {25, 50, 75, 100} <= {z["val"] for z in zap if z["type"] == "scroll"})
    ok("cel z data-kompas-cel", any(z["type"] == "goal" and z["target"] == "cta_wycena" for z in zap))
    ok("cel z API Kompas.cel", any(z["type"] == "goal" and z["target"] == "test_api" for z in zap))
    ok("martwe kliknięcie w cenę", any(z["type"] == "deadclick" for z in zap))
    ok("wściekłe kliknięcie", any(z["type"] == "rage" for z in zap))
    ok("start formularza „wycena”", any(z["type"] == "form_start" and z["target"] == "wycena" for z in zap))
    ok("pola bez wartości (tylko wypełnione tak/nie)", any(z["type"] == "field" and z["target"] == "f-imie" and z["meta"]["filled"] is True for z in zap)
       and not any("Jan" in json.dumps(z, ensure_ascii=False) or "example.com" in json.dumps(z) for z in zap))
    ok("opcja (checkbox)", any(z["type"] == "option" and z["target"] == "f-montaz" and z["val"] == 1 for z in zap))
    ok("wysłanie formularza", any(z["type"] == "form_submit" and z["target"] == "wycena" for z in zap))
    ok("sukces formularza (data-kompas-sukces)", any(z["type"] == "form_result" and z["meta"]["ok"] for z in zap))
    ok("sekcje z czasem oglądania", any(z["type"] == "section" for z in zap))
    ok("czas aktywny", any(z["type"] == "time" for z in zap))
    ok("nagłówek Origin = localhost (dla blokady domen)", all(h and h.startswith("http://localhost:") for h in hdr), set(hdr))
    ok("brak błędów JS na stronie", not bledy, bledy)
    zdarzenia.extend(zap)

    # 3. powrót po przerwie
    pg2 = ctx.new_page()
    pg2.add_init_script("try{sessionStorage.clear()}catch(e){}")
    pg2.evaluate if False else None
    pg2.goto(URL)
    pg2.evaluate("localStorage.setItem('kompas_wizyty_demo', JSON.stringify({n:1,o:Date.now()-3600e3})); sessionStorage.removeItem('kompas_sid')")
    n0 = len(zap)
    pg2.reload(); pg2.wait_for_timeout(500)
    ok("zgoda zapamiętana (baner się nie pokazuje)", not pg2.is_visible("#kps-baner"))
    pg2.evaluate("Kompas.stop()"); pg2.wait_for_timeout(500)
    v = [z for z in zap[n0:] if z["type"] == "view"]
    ok("powracająca wizyta oznaczona (wizyta 2)", v and v[-1]["meta"].get("powrot") is True and v[-1]["meta"].get("wizyta") == 2, v[-1]["meta"] if v else None)
    zdarzenia.extend([z for z in zap[n0:] if z["type"] == "view"])

    # 4. ponowne otwarcie banera z linku w stopce
    pg2.click("text=Ustawienia prywatności"); pg2.wait_for_timeout(200)
    ok("link „Ustawienia prywatności” otwiera baner", pg2.is_visible("#kps-baner"))
    ctx.close()

    # 5. odmowa
    ctx, zap, hdr = kontekst(b, mobile=True)
    pg = ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(400)
    pg.screenshot(path="./baner-telefon.png")
    pg.click("text=Nie zgadzam się"); pg.mouse.wheel(0, 1500); pg.click("text=Poproś o wycenę"); pg.wait_for_timeout(9000)
    ok("odmowa: zero zdarzeń", len(zap) == 0, len(zap))
    ctx.close()

    # 6. wykluczenie właściciela
    ctx, zap, hdr = kontekst(b)
    pg = ctx.new_page(); pg.goto(URL + "?kompas=pomin"); pg.wait_for_timeout(300)
    ok("?kompas=pomin pokazuje potwierdzenie", pg.is_visible(".kps-toast"))
    pg.click("text=Zgadzam się"); pg.click("text=Poproś o wycenę"); pg.wait_for_timeout(9000)
    ok("właściciel wykluczony: zero zdarzeń", len(zap) == 0, len(zap))
    ctx.close()
    b.close()

json.dump(zdarzenia, open("./zdarzenia-demo.json", "w"), ensure_ascii=False)
srv.shutdown()
bad = [w for w in wyniki if not w[1]]
print(f"\n{len(wyniki) - len(bad)}/{len(wyniki)} testów OK")
sys.exit(1 if bad else 0)

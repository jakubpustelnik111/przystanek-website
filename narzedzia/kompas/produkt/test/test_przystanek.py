"""Przystanek na Kompasie 2.1: zgoda z pdp_zgoda, odsłony, cel wybór daty, start formularza przy opcji, pola, #wydarzenie/ bez nowej odsłony."""
# Uruchomienie z katalogu repozytorium: python3 narzedzia/kompas/produkt/test/test_przystanek.py .
import json, sys, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
DIR = sys.argv[1]; PORT = 8124
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=DIR); H.log_message = lambda *a: None
srv = socketserver.TCPServer(("127.0.0.1", PORT), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
B = f"http://localhost:{PORT}"
wyn = []
def ok(n, w, x=""): wyn.append(bool(w)); print(("OK  " if w else "BŁĄD") + " " + n + (f" – {x}" if x != "" else ""))
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    zap = []
    def sb(r):
        u = r.request.url
        if "/rest/v1/ux_events" in u and r.request.method == "POST":
            zap.extend(json.loads(r.request.post_data or "[]")); return r.fulfill(status=201, body="")
        if r.request.method == "OPTIONS": return r.fulfill(status=200, body="")
        return r.fulfill(status=200, body="[]", headers={"content-type": "application/json", "access-control-allow-origin": "*"})
    ctx.route("**/*.supabase.co/**", sb)
    ctx.route("**/clarity.ms/**", lambda r: r.fulfill(status=200, body=""))
    ctx.route(lambda u: not u.startswith(B) and "supabase" not in u, lambda r: r.fulfill(status=204, body=""))
    ctx.add_init_script("window.KOMPAS_TEST=true; try{localStorage.setItem('pdp_zgoda', JSON.stringify({v:'tak',t:Date.now()}))}catch(e){}")
    pg = ctx.new_page(); bl = []
    pg.on("pageerror", lambda e: bl.append(str(e)))
    pg.goto(B + "/rezerwacje/"); pg.wait_for_timeout(1500)
    ok("Kompas 2.1 załadowany w trybie biblioteki", pg.evaluate("window.Kompas && Kompas.wersja") == "2.1.0", pg.evaluate("window.Kompas && Kompas.wersja"))
    ok("brak banera Kompasu (baner Przystanku zostaje)", pg.query_selector("#kps-baner") is None)
    btn = pg.query_selector("#cal button:not([disabled])")
    if btn: btn.click(); pg.wait_for_timeout(300)
    ok("kalendarz ma klikalne dni", btn is not None)
    pg.click("#f-open", force=True); pg.wait_for_timeout(200)
    pg.click("#f-title", force=True); pg.keyboard.type("Urodziny"); pg.click("#f-mail", force=True); pg.wait_for_timeout(200)
    n = len(zap)
    pg.evaluate("location.hash = '#wydarzenie/2026-12-19'"); pg.wait_for_timeout(400)
    pg.evaluate("location.hash = ''"); pg.wait_for_timeout(300)
    pg.evaluate("Kompas.stop()"); pg.wait_for_timeout(500)
    typy = {}
    for z in zap: typy[z["type"]] = typy.get(z["type"], 0) + 1
    print("   typy:", typy)
    v = [z for z in zap if z["type"] == "view"]
    ok("odsłona z licznikiem wizyt i site=przystanek", v and v[0]["site"] == "przystanek" and v[0]["meta"].get("wizyta") == 1, v[0]["meta"] if v else "")
    ok("cel wybor_daty", any(z["type"] == "goal" and z["target"] == "wybor_daty" for z in zap))
    ok("start formularza „rezerwacja” (także przy zaznaczeniu opcji)", any(z["type"] == "form_start" and z["target"] == "rezerwacja" for z in zap))
    ok("opcja f-open", any(z["type"] == "option" and z["target"] == "f-open" for z in zap))
    ok("pole f-title wypełnione, bez treści", any(z["type"] == "field" and z["target"] == "f-title" and z["meta"]["filled"] for z in zap) and "Urodziny" not in json.dumps(zap, ensure_ascii=False))
    ok("#wydarzenie/… nie tworzy nowej odsłony", not any(z["type"] == "view" and "wydarzenie" in (z["path"] or "") for z in zap))
    ok("brak błędów JS", not bl, bl)
    pg2 = ctx.new_page(); bl2 = []; pg2.on("pageerror", lambda e: bl2.append(str(e)))
    pg2.goto(B + "/"); pg2.wait_for_timeout(1200)
    ok("strona główna bez błędów JS", not bl2, bl2)
    b.close()
srv.shutdown()
print(f"{sum(wyn)}/{len(wyn)} OK"); sys.exit(0 if all(wyn) else 1)

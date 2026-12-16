/*! Kompas 2.0 – analiza zachowań odwiedzających (baner zgody + pomiar + opcjonalnie Microsoft Clarity)
 * Instalacja – jedna linijka przed </body>:
 *   <script src="https://cdn.jsdelivr.net/gh/jakubpustelnik111/przystanek-website@88210140ebc6a10f23b51b1dcb37c0444fcb2764/narzedzia/kompas/produkt/kompas.min.js"
 *           data-site="nazwa-klienta" data-polityka="/polityka-prywatnosci#analityka" defer></script>
 *
 * Atrybuty (wszystkie poza data-site są opcjonalne):
 *   data-site       klucz strony z tabeli kompas_strony (wymagany)
 *   data-polityka   adres polityki prywatności z opisem analityki (domyślnie /polityka-prywatnosci)
 *   data-clarity    identyfikator projektu Microsoft Clarity (ładowany tylko po zgodzie)
 *   data-kolor      kolor przycisku „Zgadzam się” na banerze (domyślnie #1f2937)
 *   data-jezyk      pl | en (domyślnie język strony z <html lang>, inaczej pl)
 *   data-baner      „nie” = strona ma własny baner zgody; wtedy wywołaj Kompas.zgoda(true|false)
 *   data-sekcje     selektor bloków, których oglądanie liczymy (domyślnie section, [data-kompas-sekcja], footer)
 *   data-test       „tak” = działa także na localhost (do testów)
 *   data-endpoint, data-klucz – inna baza niż domyślna
 * Rozszerzona konfiguracja (przed skryptem): window.KOMPAS = { cele: {"selektor":"nazwa"}, formularze: [...],
 *   martwe: "selektor elementów, w które klik bez reakcji liczymy jako martwy", hashPomin: /^#okno\// (kotwice, które nie są osobną stroną) }
 *
 * W kodzie strony:
 *   data-kompas-cel="nazwa"     klik w element liczy się jako cel (np. przycisk „Zadzwoń”)
 *   data-kompas-form="nazwa"    nazwa formularza w raporcie (inaczej id / name formularza)
 *   data-kompas-sukces          element, który pojawia się po udanym wysłaniu formularza
 *   data-kompas="pomin"         formularz lub obszar, którego nie mierzymy
 *   data-kompas-zgoda           link/przycisk otwierający ponownie baner (np. „Ustawienia prywatności” w stopce)
 * Właściciel strony wyklucza swoje wizyty, otwierając raz adres strony z ?kompas=pomin (cofnięcie: ?kompas=licz).
 *
 * Prywatność: bez zgody nic nie jest wysyłane. Nie zapisujemy wartości wpisywanych w pola, adresu IP
 * ani identyfikatora osoby. Losowy identyfikator wizyty żyje w sessionStorage; licznik wizyt (bez identyfikatora) w localStorage.
 */
(function (w, d) {
  "use strict";
  if (w.Kompas && w.Kompas.wersja >= "2") return;

  var DOMYSLNE = {
    endpoint: "https://pdexenoprsleniazvxic.supabase.co/rest/v1/ux_events",
    apiKey: "sb_publishable_6B-_YhuJh7PJSIOEyr06Nw_CmaHKmQc"
  };
  var skrypt = d.currentScript || d.querySelector("script[data-site][src*='kompas']");
  var atr = function (n) { return skrypt ? skrypt.getAttribute("data-" + n) : null; };

  var K = { wersja: "2.1.0" };
  var C = null, sid = "", q = [], timer = null, path = "", maxScroll = 0, sentScroll = {}, active = 0, lastAct = Date.now(), firstView = true, sluchacze = false;
  var now = function () { return Date.now(); };
  var device = function () { return w.innerWidth < 600 ? "mobile" : w.innerWidth < 1024 ? "tablet" : "desktop"; };
  var cut = function (s, n) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n); };
  var curPath = function () {
    var h = location.hash, pom = C && C.hashPomin;
    if (!h || h.length >= 40 || /[=&]/.test(h) || (pom && pom.test(h))) h = "";
    return location.pathname + h;
  };
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
             set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
             del: function (k) { try { localStorage.removeItem(k); } catch (e) {} } };

  // ---------------------------------------------------------------- wysyłka
  function push(type, target, val, meta) {
    if (!C) return;
    q.push({ site: C.site, sid: sid, path: cut(path || curPath(), 120), type: type, target: target == null ? null : cut(target, 160),
             val: val == null ? null : Math.round(val), device: device(), meta: meta || null });
    if (q.length >= 25) flush(); else if (!timer) timer = setTimeout(flush, 8000);
  }
  function flush() {
    clearTimeout(timer); timer = null;
    if (!q.length || !C) return;
    var body = JSON.stringify(q.splice(0, 50));
    try {
      fetch(C.endpoint, { method: "POST", keepalive: true, credentials: "omit",
        headers: { apikey: C.apiKey, Authorization: "Bearer " + C.apiKey, "Content-Type": "application/json", Prefer: "return=minimal" }, body: body })["catch"](function () {});
    } catch (e) {}
    if (q.length) flush();
  }

  // ---------------------------------------------------------------- opis elementów (nigdy wartość pola)
  function opis(el) {
    if (!el || el === d.body) return "body";
    var tag = el.tagName.toLowerCase(), id = el.id ? "#" + el.id : "";
    var cls = !id && el.classList && el.classList.length ? "." + Array.prototype.slice.call(el.classList, 0, 2).join(".") : "";
    var txt = /^(input|textarea|select)$/.test(tag) ? "" : (el.getAttribute("aria-label") || el.getAttribute("alt") || el.textContent || "");
    return cut(tag + id + cls + (txt ? " „" + cut(txt, 50) + "”" : ""), 160);
  }
  var INTER = "a,button,input,select,textarea,label,summary,[role=button],[onclick],[tabindex]:not([tabindex='-1'])";
  function interaktywny(el) {
    var i = el.closest(INTER); if (i) return i;
    for (var n = el, k = 0; n && n !== d.body && k < 4; k++, n = n.parentElement) if (getComputedStyle(n).cursor === "pointer") return n;
    return null;
  }
  var pominiety = function (el) { return !!(el && el.closest && el.closest("[data-kompas=pomin]")); };

  // ---------------------------------------------------------------- odsłony (także SPA)
  function wizyty() {
    // licznik wizyt na tym urządzeniu – bez identyfikatora osoby; nowa wizyta po 30 min przerwy
    var kl = "kompas_wizyty_" + C.site, z = null;
    try { z = JSON.parse(ls.get(kl) || "null"); } catch (e) {}
    var t = now(), powrot = false, n = 1;
    if (z && z.o) { if (t - z.o > 30 * 6e4) { powrot = true; n = (z.n || 1) + 1; } else n = z.n || 1; }
    ls.set(kl, JSON.stringify({ n: n, o: t }));
    return { powrot: powrot, wizyta: Math.min(n, 999) };
  }
  function view() {
    if (!C) return;
    var p = curPath(); if (p === path) return;
    sekcjeKoniec();
    path = p; maxScroll = 0; sentScroll = {};
    var meta = { w: w.innerWidth, first: firstView };
    if (firstView) {
      try { var r = d.referrer ? new URL(d.referrer).hostname : ""; if (r && r !== location.hostname) meta.ref = r; } catch (e) {}
      var u = new URLSearchParams(location.search);
      ["utm_source", "utm_medium", "utm_campaign"].forEach(function (k) { if (u.get(k)) meta[k] = cut(u.get(k), 40).toLowerCase(); });
      if (!meta.utm_source && (u.get("fbclid"))) meta.utm_source = "facebook";
      if (!meta.utm_source && (u.get("gclid") || u.get("gbraid") || u.get("wbraid"))) { meta.utm_source = "google"; meta.utm_medium = "cpc"; }
      var v = wizyty(); meta.powrot = v.powrot; meta.wizyta = v.wizyta;
    }
    firstView = false;
    push("view", d.title, null, meta);
    setTimeout(obserwujSekcje, 300);
  }
  ["pushState", "replaceState"].forEach(function (f) {
    var o = history[f];
    history[f] = function () { var r = o.apply(this, arguments); if (C) setTimeout(view, 0); return r; };
  });

  // ---------------------------------------------------------------- przewinięcie
  function scroll() {
    var h = d.documentElement.scrollHeight - w.innerHeight;
    var pct = h <= 0 ? 100 : Math.min(100, Math.round((w.scrollY / h) * 100));
    if (pct > maxScroll) maxScroll = pct;
    [25, 50, 75, 100].forEach(function (m) { if (maxScroll >= m && !sentScroll[m]) { sentScroll[m] = 1; push("scroll", null, m); } });
  }

  // ---------------------------------------------------------------- sekcje
  var io = null, widoczne = new Map(), czasy = new Map(), widziane = new Set();
  function nazwaSekcji(el) {
    var h = el.querySelector("h1,h2,h3");
    return cut(el.getAttribute("data-kompas-sekcja") || el.getAttribute("data-kompas") || el.id || (h && h.textContent) || opis(el), 60);
  }
  function obserwujSekcje() {
    if (!C || !("IntersectionObserver" in w)) return;
    if (io) io.disconnect();
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var n = nazwaSekcji(e.target);
        if (e.isIntersecting && e.intersectionRatio >= 0.35) { if (!widoczne.has(n)) widoczne.set(n, now()); widziane.add(n); }
        else if (widoczne.has(n)) { czasy.set(n, (czasy.get(n) || 0) + now() - widoczne.get(n)); widoczne["delete"](n); }
      });
    }, { threshold: [0, 0.35] });
    d.querySelectorAll(C.sekcje).forEach(function (el) { if ((el.offsetParent !== null || el.tagName === "FOOTER") && !pominiety(el)) io.observe(el); });
  }
  function sekcjeKoniec() {
    widoczne.forEach(function (t, n) { czasy.set(n, (czasy.get(n) || 0) + now() - t); }); widoczne.clear();
    widziane.forEach(function (n) { push("section", n, Math.round((czasy.get(n) || 0) / 1000)); });
    widziane.clear(); czasy.clear();
  }

  // ---------------------------------------------------------------- kliknięcia, cele, wściekłe i martwe kliknięcia
  var ostatnie = [];
  function klik(e) {
    var el = e.target; if (!(el instanceof Element) || pominiety(el)) return;
    markActive();
    var t = now();
    ostatnie = ostatnie.filter(function (c) { return t - c.t < 800 && Math.abs(c.x - e.clientX) < 30 && Math.abs(c.y - e.clientY) < 30; });
    ostatnie.push({ t: t, x: e.clientX, y: e.clientY });
    if (ostatnie.length === 3) push("rage", opis(el));
    var c = el.closest("[data-kompas-cel]");
    if (c) return push("goal", c.getAttribute("data-kompas-cel"), null, { el: opis(c) });
    for (var sel in C.cele) { var m = el.closest(sel); if (m) return push("goal", C.cele[sel], null, { el: opis(m) }); }
    var i = interaktywny(el);
    if (!i) { if (el.closest("img,h1,h2,h3,b,strong,figure,svg,.price,[class*=price],[class*=cena]" + (C.martwe ? "," + C.martwe : ""))) push("deadclick", opis(el)); return; }
    var a = i.closest("a[href]");
    if (a) {
      var href = a.getAttribute("href") || "";
      if (/^tel:/i.test(href)) return push("outbound", "telefon");
      if (/^mailto:/i.test(href)) return push("outbound", "e-mail");
      if (/^(sms|whatsapp):/i.test(href) || /wa\.me|api\.whatsapp/.test(href)) return push("outbound", "whatsapp/sms");
      try { var u = new URL(a.href); if (u.hostname !== location.hostname) return push("outbound", u.hostname); } catch (x) {}
    }
    if (i.matches("input,textarea,select") || (i.matches("label") && i.querySelector("input"))) return;
    push("click", opis(i));
  }

  // ---------------------------------------------------------------- formularze (automatycznie każdy <form> + konfiguracja)
  var forms = {}; // nazwa -> {start, fT:{}, czekam}
  function formInfo(el) {
    if (!el || !el.closest || pominiety(el)) return null;
    var cfg = (C.formularze || []), i, box;
    for (i = 0; i < cfg.length; i++) { box = el.closest(cfg[i].kontener); if (box) return { nazwa: cfg[i].nazwa, box: box, cfg: cfg[i] }; }
    var f = el.closest("form"); if (!f) return null;
    if (f.matches("[role=search]") || f.querySelector("input[type=search]")) return null; // wyszukiwarka to nie formularz kontaktowy
    var nazwa = f.getAttribute("data-kompas-form") || f.id || f.getAttribute("name") || f.getAttribute("aria-label") || "formularz";
    return { nazwa: cut(nazwa, 40), box: f, cfg: null };
  }
  function stan(n) { return forms[n] || (forms[n] = { start: false, fT: {} }); }
  var POLE = "input:not([type=hidden]):not([type=submit]):not([type=button]),textarea,select";
  function poleStart(e) {
    if (!C) return;
    var el = e.target; if (!(el instanceof Element) || !el.matches(POLE)) return;
    var f = formInfo(el); if (!f) return;
    var s = stan(f.nazwa);
    if (!s.start) { s.start = true; push("form_start", f.nazwa); }
    var k = el.id || el.name; if (k && !s.fT[k]) s.fT[k] = now();
  }
  function poleKoniec(e) {
    if (!C) return;
    var el = e.target; if (!(el instanceof Element) || !el.matches(POLE) || /^(checkbox|radio)$/.test(el.type)) return;
    var f = formInfo(el); if (!f || el.closest("[aria-hidden=true]")) return;
    var s = stan(f.nazwa), k = el.id || el.name || opis(el);
    push("field", k, now() - (s.fT[k] || now()), { filled: !!String(el.value || "").trim(), form: f.nazwa });
    delete s.fT[k];
  }
  function opcja(e) {
    if (!C) return;
    var el = e.target; if (!(el instanceof Element) || !el.matches("input[type=checkbox],input[type=radio]")) return;
    var f = formInfo(el); if (!f) return;
    poleStart(e);
    push("option", el.type === "radio" ? (el.name || el.id) + "=" + cut(el.value, 30) : (el.id || el.name), el.checked ? 1 : 0, { form: f.nazwa });
  }
  function wynik(nazwa, ok, tekst) {
    var s = stan(nazwa); if (s.wynik === ok && ok) return;
    s.wynik = ok;
    push("form_result", tekst ? cut(tekst, 160).replace(/\d+/g, "#") : (ok ? "wysłano" : "błąd"), null, { ok: ok, form: nazwa });
  }
  function wyslanie(f) {
    push("form_submit", f.nazwa);
    if (f.cfg) return; // formularz z konfiguracji – wynik z obserwatora komunikatu
    var start = now(), p0 = location.pathname, box = f.box;
    var t = setInterval(function () {
      if (!C) return clearInterval(t);
      var ok = /dzieki|dziekujemy|dziekuje|thank|sukces|success|wyslano/i.test(location.pathname) && location.pathname !== p0;
      if (!ok) { var s = d.querySelector("[data-kompas-sukces]"); ok = !!(s && s.offsetParent !== null); }
      if (!ok && (!box.isConnected || box.offsetParent === null)) ok = true; // formularz zniknął po wysłaniu
      if (ok) { clearInterval(t); wynik(f.nazwa, true); }
      else if (now() - start > 15000) clearInterval(t);
    }, 500);
  }
  function formularze() {
    d.addEventListener("focusin", poleStart, true);
    d.addEventListener("input", poleStart, true);
    d.addEventListener("focusout", poleKoniec, true);
    d.addEventListener("change", opcja, true);
    d.addEventListener("submit", function (e) { if (!C) return; var f = formInfo(e.target); if (f && !f.cfg) wyslanie(f); }, true);
    d.addEventListener("invalid", function (e) { if (!C) return; var f = formInfo(e.target); if (f) push("form_result", "błąd: " + cut(e.target.id || e.target.name || e.target.type, 40), null, { ok: false, form: f.nazwa }); }, true);
    (C.formularze || []).forEach(function (cfg) {
      var btn = cfg.przycisk && d.querySelector(cfg.przycisk);
      if (btn) btn.addEventListener("click", function () { wyslanie({ nazwa: cfg.nazwa, cfg: cfg }); });
      var msg = cfg.komunikat && d.querySelector(cfg.komunikat);
      if (msg && "MutationObserver" in w) new MutationObserver(function () {
        var t = cut(msg.textContent, 160); if (!t || /…$/.test(t)) return;
        var re = cfg.sukces instanceof RegExp ? cfg.sukces : cfg.sukces ? new RegExp(cfg.sukces, "i") : null;
        var ok = re ? re.test(t) : false;
        push("form_result", t.replace(/\d+/g, "#"), null, { ok: ok, form: cfg.nazwa });
      }).observe(msg, { childList: true, characterData: true, subtree: true });
    });
  }

  // ---------------------------------------------------------------- czas aktywny
  function markActive() { lastAct = now(); }
  setInterval(function () { if (C && d.visibilityState === "visible" && now() - lastAct < 30000) active += 5; }, 5000);
  function wyjscie() { if (!C) return; sekcjeKoniec(); if (active) { push("time", null, active); active = 0; } flush(); }

  // ---------------------------------------------------------------- start / stop
  function wRamce() { try { return w.top !== w.self; } catch (e) { return true; } }
  K.start = function (cfg) {
    if (C || !cfg || !cfg.site) return;
    if (cfg.pomin && cfg.pomin()) return;
    if (ls.get("kompas_pomin") || wRamce()) return;
    C = {
      endpoint: cfg.endpoint || DOMYSLNE.endpoint, apiKey: cfg.apiKey || DOMYSLNE.apiKey, site: cfg.site,
      sekcje: cfg.sekcje || "section, [data-kompas-sekcja], footer", cele: cfg.cele || {}, formularze: cfg.formularze || [],
      martwe: cfg.martwe || "",
      hashPomin: cfg.hashPomin ? (cfg.hashPomin instanceof RegExp ? cfg.hashPomin : new RegExp(cfg.hashPomin)) : null
    };
    try { sid = sessionStorage.getItem("kompas_sid") || ""; if (!sid) { sid = Math.random().toString(36).slice(2) + now().toString(36); sessionStorage.setItem("kompas_sid", sid); } }
    catch (e) { sid = Math.random().toString(36).slice(2) + now().toString(36); }
    view();
    if (sluchacze) return;
    sluchacze = true;
    addEventListener("popstate", function () { setTimeout(view, 0); });
    addEventListener("hashchange", function () { setTimeout(view, 0); });
    addEventListener("scroll", function () { if (C) { markActive(); scroll(); } }, { passive: true });
    ["keydown", "pointermove", "touchstart"].forEach(function (ev) { addEventListener(ev, markActive, { passive: true }); });
    d.addEventListener("click", function (e) { if (C) klik(e); }, true);
    addEventListener("error", function (e) { if (C && e.message) push("error", cut(e.message + " @" + cut((e.filename || "").split("/").pop(), 40) + ":" + (e.lineno || ""), 160)); });
    addEventListener("unhandledrejection", function (e) { if (C) push("error", cut("Promise: " + ((e.reason && e.reason.message) || e.reason), 160)); });
    addEventListener("pagehide", wyjscie);
    d.addEventListener("visibilitychange", function () { if (d.visibilityState === "hidden") wyjscie(); });
    formularze();
  };
  K.stop = function () { flush(); C = null; };
  K.cel = function (nazwa, meta) { push("goal", nazwa, null, meta); };
  K.formularzWyslany = function (nazwa, ok) { wynik(nazwa || "formularz", ok !== false); };

  // ---------------------------------------------------------------- baner zgody i Clarity
  var site = atr("site");
  if (!site) { w.Kompas = K; return; } // tryb biblioteki (jak w wersji 1): strona sama woła Kompas.start()

  var X = w.KOMPAS || {};
  var jez = (atr("jezyk") || (d.documentElement.lang || "pl")).slice(0, 2).toLowerCase() === "en" ? "en" : "pl";
  var T = {
    pl: { tytul: "Pomóż nam ulepszać stronę.", tekst: "Za Twoją zgodą zbieramy anonimowo, jak korzystasz ze strony (przewijanie, kliknięcia)", clarity: ", także przez Microsoft Clarity", koniec: ". Nie zapisujemy tego, co wpisujesz w formularze.", wiecej: "Szczegóły", tak: "Zgadzam się", nie: "Nie zgadzam się", pomin: "Kompas: Twoje wizyty na tej stronie nie będą liczone.", licz: "Kompas: Twoje wizyty znów są liczone." },
    en: { tytul: "Help us improve this site.", tekst: "With your consent we anonymously measure how you use the site (scrolling, clicks)", clarity: ", also with Microsoft Clarity", koniec: ". We never record what you type into forms.", wiecej: "Details", tak: "I agree", nie: "I don't agree", pomin: "Kompas: your visits to this site will not be counted.", licz: "Kompas: your visits are counted again." }
  }[jez];
  var KLUCZ = "kompas_zgoda_" + site, WAZNOSC = 365 * 864e5;
  var CLARITY = atr("clarity") || X.clarity || "";
  var kolor = /^#[0-9a-f]{3,8}$/i.test(atr("kolor") || "") ? atr("kolor") : "#1f2937";
  var polityka = atr("polityka") || X.polityka || "/polityka-prywatnosci";
  var test = atr("test") === "tak" || /[?&]kompas=test/.test(location.search);
  var lokalnie = /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(location.hostname) || location.protocol === "file:";

  function toast(t) {
    var b = d.createElement("div"); b.className = "kps-toast"; b.setAttribute("role", "status"); b.textContent = t;
    d.body.appendChild(b); setTimeout(function () { b.remove(); }, 4000);
  }
  // wykluczenie właściciela strony
  var par = (location.search.match(/[?&]kompas=(pomin|licz)\b/) || [])[1];
  if (par === "pomin") ls.set("kompas_pomin", "1"); else if (par === "licz") ls.del("kompas_pomin");

  function wybor() { try { var z = JSON.parse(ls.get(KLUCZ) || "null"); return z && now() - z.t < WAZNOSC ? z.v : null; } catch (e) { return null; } }
  function zapisz(v) { ls.set(KLUCZ, JSON.stringify({ v: v, t: now() })); }
  var wlaczone = false;
  function wlacz() {
    if (wlaczone || (lokalnie && !test)) return;
    wlaczone = true;
    K.start({ site: site, endpoint: atr("endpoint") || X.endpoint, apiKey: atr("klucz") || X.klucz, sekcje: atr("sekcje") || X.sekcje,
              cele: X.cele, formularze: X.formularze, pomin: X.pomin, martwe: X.martwe, hashPomin: X.hashPomin });
    if (CLARITY && /^[a-z0-9]{6,16}$/i.test(CLARITY) && !ls.get("kompas_pomin") && !wRamce()) {
      (function (c, l, a, r, i, t, y) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); }; t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i; y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(w, d, "clarity", "script", CLARITY);
      w.clarity("consent");
    }
  }
  function wylacz() {
    var by = wlaczone; wlaczone = false;
    if (by) { K.stop(); if (w.clarity) try { w.clarity("consent", false); } catch (e) {} location.reload(); }
  }
  function css() {
    if (d.getElementById("kps-css")) return;
    var s = d.createElement("style"); s.id = "kps-css";
    s.textContent =
      ".kps{position:fixed;z-index:2147483000;left:12px;right:12px;bottom:12px;max-width:560px;margin:0 auto;background:#fff;color:#1b1f2a;" +
      "border:1px solid rgba(0,0,0,.12);border-radius:14px;box-shadow:0 10px 32px rgba(0,0,0,.18);padding:16px 18px;font:15px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}" +
      ".kps[hidden]{display:none}.kps p{margin:0 0 12px}.kps a{color:inherit;text-decoration:underline}" +
      ".kps-b{display:grid;grid-template-columns:1fr 1fr;gap:8px}.kps button{font-weight:600;font-size:15px;line-height:1.2;font-family:inherit;min-height:44px;border-radius:10px;cursor:pointer;padding:10px 12px}" +
      ".kps .kps-t{background:" + kolor + ";color:#fff;border:2px solid " + kolor + "}.kps .kps-n{background:#fff;color:#1b1f2a;border:2px solid #1b1f2a}" +
      ".kps button:focus-visible{outline:3px solid #2563eb;outline-offset:2px}" +
      "@media(prefers-color-scheme:dark){.kps{background:#1b1f2a;color:#f2f4f8;border-color:rgba(255,255,255,.15)}.kps .kps-n{background:transparent;color:#f2f4f8;border-color:#f2f4f8}}" +
      ".kps-toast{position:fixed;z-index:2147483001;left:50%;bottom:16px;transform:translateX(-50%);background:#1b1f2a;color:#fff;padding:10px 16px;border-radius:10px;font:14px/1.4 system-ui,sans-serif}";
    d.head.appendChild(s);
  }
  function pokaz() {
    css();
    var b = d.getElementById("kps-baner"); if (b) { b.hidden = false; return; }
    b = d.createElement("div"); b.id = "kps-baner"; b.className = "kps"; b.setAttribute("role", "dialog"); b.setAttribute("aria-live", "polite"); b.setAttribute("aria-label", T.tytul);
    var p = d.createElement("p"), bb = d.createElement("b"), a = d.createElement("a");
    bb.textContent = T.tytul; a.href = polityka; a.textContent = T.wiecej;
    p.appendChild(bb); p.appendChild(d.createTextNode(" " + T.tekst + (CLARITY ? T.clarity : "") + T.koniec + " ")); p.appendChild(a);
    var bt = d.createElement("div"); bt.className = "kps-b";
    var tak = d.createElement("button"), nie = d.createElement("button");
    tak.type = nie.type = "button"; tak.className = "kps-t"; nie.className = "kps-n"; tak.textContent = T.tak; nie.textContent = T.nie;
    bt.appendChild(tak); bt.appendChild(nie); b.appendChild(p); b.appendChild(bt); d.body.appendChild(b);
    tak.onclick = function () { zapisz("tak"); b.hidden = true; wlacz(); };
    nie.onclick = function () { zapisz("nie"); b.hidden = true; wylacz(); };
  }
  K.zgoda = function (v) { zapisz(v ? "tak" : "nie"); if (v) wlacz(); else wylacz(); };
  K.ustawienia = pokaz;

  function init() {
    if (par) { css(); toast(par === "pomin" ? T.pomin : T.licz); }
    var wlasnyBaner = (atr("baner") || "").toLowerCase() === "nie";
    var z = wybor();
    if (z === "tak") wlacz(); else if (z === null && !wlasnyBaner) pokaz();
    d.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("[data-kompas-zgoda],a[href='#kompas-zgoda']");
      if (a) { e.preventDefault(); pokaz(); }
    });
  }
  w.Kompas = K;
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", init); else init();
})(window, document);

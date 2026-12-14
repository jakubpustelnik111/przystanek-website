/*! Kompas 1.0 – analiza zachowań użytkowników na stronie (bez danych osobowych)
 * Uruchamiaj TYLKO po zgodzie odwiedzającego: Kompas.start(konfiguracja).
 * Nie zapisuje wartości wpisywanych w pola, adresu IP ani niczego, co identyfikuje osobę.
 *
 * Konfiguracja:
 *  endpoint   adres REST tabeli ux_events (Supabase: https://<projekt>.supabase.co/rest/v1/ux_events)
 *  apiKey     klucz publiczny (Supabase: publishable/anon)
 *  site       krótka nazwa strony, np. "przystanek"
 *  sekcje     selektor bloków treści, których widoczność i czas oglądania liczymy (domyślnie "section, .band, body > footer")
 *  cele       mapa selektor → nazwa celu, np. {"#cal button":"wybor_daty"}
 *  formularze lista {nazwa, kontener, przycisk, komunikat, sukces: RegExp}
 *  pomin      funkcja; gdy zwróci true, nic nie zbieramy (np. administrator)
 */
(function (w, d) {
  "use strict";
  if (w.Kompas) return;
  const K = { wersja: "1.0" };
  let C = null, sid = "", q = [], timer = null, path = "", maxScroll = 0, sentScroll = {}, active = 0, lastAct = Date.now(), firstView = true;
  const now = () => Date.now();
  const device = () => (w.innerWidth < 600 ? "mobile" : w.innerWidth < 1024 ? "tablet" : "desktop");
  const cut = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
  const curPath = () => location.pathname + (location.hash && !/^#wydarzenie\//.test(location.hash) ? location.hash : "");

  function push(type, target, val, meta) {
    if (!C) return;
    q.push({ site: C.site, sid, path: cut(path || curPath(), 120), type, target: target == null ? null : cut(target, 160), val: val == null ? null : Math.round(val), device: device(), meta: meta || null });
    if (q.length >= 25) flush(); else if (!timer) timer = setTimeout(flush, 8000);
  }
  function flush(beacon) {
    clearTimeout(timer); timer = null;
    if (!q.length || !C) return;
    const body = JSON.stringify(q.splice(0, 50));
    try {
      fetch(C.endpoint, { method: "POST", keepalive: true, headers: { apikey: C.apiKey, Authorization: "Bearer " + C.apiKey, "Content-Type": "application/json", Prefer: "return=minimal" }, body }).catch(() => {});
    } catch (e) {}
    if (q.length) flush(beacon);
  }

  // opis elementu: tekst przycisku/linku albo id/klasa – nigdy wartość pola
  function opis(el) {
    if (!el || el === d.body) return "body";
    const tag = el.tagName.toLowerCase();
    const id = el.id ? "#" + el.id : "";
    const cls = !id && el.classList.length ? "." + [...el.classList].slice(0, 2).join(".") : "";
    let txt = "";
    if (!/^(input|textarea|select)$/.test(tag)) txt = el.getAttribute("aria-label") || el.getAttribute("alt") || el.textContent || "";
    return cut(tag + id + cls + (txt ? " „" + cut(txt, 50) + "”" : ""), 160);
  }
  const INTER = "a,button,input,select,textarea,label,summary,[role=button],[onclick],[tabindex]:not([tabindex='-1'])";
  function interaktywny(el) {
    const i = el.closest(INTER);
    if (i) return i;
    // element z kursorem „rączki” traktujemy jak klikalny (np. karta otwierająca okno)
    let n = el;
    for (let k = 0; n && k < 4; k++, n = n.parentElement) if (getComputedStyle(n).cursor === "pointer") return n;
    return null;
  }

  // --- widoki (także w stronach jednoplikowych: pushState / popstate / hashchange)
  function view() {
    if (!C) return;
    const p = curPath();
    if (p === path) return;
    endPage();
    path = p; maxScroll = 0; sentScroll = {};
    const meta = { w: w.innerWidth, first: firstView };
    if (firstView) {
      try { const r = d.referrer ? new URL(d.referrer).hostname : ""; if (r && r !== location.hostname) meta.ref = r; } catch (e) {}
      const u = new URLSearchParams(location.search);
      ["utm_source", "utm_medium", "utm_campaign"].forEach(k => { if (u.get(k)) meta[k] = cut(u.get(k), 40); });
    }
    firstView = false;
    push("view", d.title, null, meta);
    setTimeout(obserwujSekcje, 300);
  }
  function endPage() { sekcjeKoniec(); }
  ["pushState", "replaceState"].forEach(f => { const o = history[f]; history[f] = function () { const r = o.apply(this, arguments); if (C) setTimeout(view, 0); return r; }; });

  // --- przewinięcie
  function scroll() {
    const h = d.documentElement.scrollHeight - w.innerHeight;
    const pct = h <= 0 ? 100 : Math.min(100, Math.round((w.scrollY / h) * 100));
    if (pct > maxScroll) maxScroll = pct;
    [25, 50, 75, 100].forEach(m => { if (maxScroll >= m && !sentScroll[m]) { sentScroll[m] = 1; push("scroll", null, m); } });
  }

  // --- sekcje: kto zobaczył i ile sekund oglądał
  let io = null, widoczne = new Map(), czasy = new Map(), widziane = new Set();
  function nazwaSekcji(el) {
    const h = el.querySelector("h1,h2,h3,.tag");
    return cut(el.getAttribute("data-kompas") || el.id || (h && h.textContent) || opis(el), 60);
  }
  function obserwujSekcje() {
    if (!("IntersectionObserver" in w)) return;
    if (io) io.disconnect();
    io = new IntersectionObserver(es => es.forEach(e => {
      const n = nazwaSekcji(e.target);
      if (e.isIntersecting && e.intersectionRatio >= 0.35) { if (!widoczne.has(n)) widoczne.set(n, now()); widziane.add(n); }
      else if (widoczne.has(n)) { czasy.set(n, (czasy.get(n) || 0) + now() - widoczne.get(n)); widoczne.delete(n); }
    }), { threshold: [0, 0.35] });
    d.querySelectorAll(C.sekcje).forEach(el => { if (el.offsetParent !== null || el.tagName === "FOOTER") io.observe(el); });
  }
  function sekcjeKoniec() {
    widoczne.forEach((t, n) => czasy.set(n, (czasy.get(n) || 0) + now() - t)); widoczne.clear();
    widziane.forEach(n => push("section", n, Math.round((czasy.get(n) || 0) / 1000)));
    widziane.clear(); czasy.clear();
  }

  // --- kliknięcia, cele, wściekłe i martwe kliknięcia
  let ostatnie = [];
  function klik(e) {
    const el = e.target; if (!(el instanceof Element)) return;
    markActive();
    const t = now();
    ostatnie = ostatnie.filter(c => t - c.t < 800 && Math.abs(c.x - e.clientX) < 30 && Math.abs(c.y - e.clientY) < 30);
    ostatnie.push({ t, x: e.clientX, y: e.clientY });
    if (ostatnie.length === 3) push("rage", opis(el));
    for (const sel in C.cele) { const m = el.closest(sel); if (m) { push("goal", C.cele[sel], null, { el: opis(m) }); return; } }
    const i = interaktywny(el);
    if (!i) {
      // klik w coś, co wygląda na treść do kliknięcia (zdjęcie, cena, nagłówek, karta), a nic się nie dzieje
      if (el.closest("img,h1,h2,h3,b,strong,.price,.pr-hot,.facts div,figure,svg")) push("deadclick", opis(el));
      return;
    }
    const a = i.closest("a[href]");
    if (a) {
      const href = a.getAttribute("href") || "";
      if (/^tel:/.test(href)) return push("outbound", "telefon");
      if (/^mailto:/.test(href)) return push("outbound", "e-mail");
      try { const u = new URL(a.href); if (u.hostname !== location.hostname) return push("outbound", u.hostname); } catch (x) {}
    }
    // pola formularza i opcje mają własne zdarzenia (field, option) – nie dublujemy ich kliknięciem
    if (i.matches("input,textarea,select") || (i.matches("label") && i.querySelector("input"))) return;
    push("click", opis(i));
  }

  // --- formularze: start, czas i wypełnienie pól (bez wartości), opcje, wysyłka i wynik
  function formularze() {
    (C.formularze || []).forEach(f => {
      const box = d.querySelector(f.kontener); if (!box) return;
      let started = false, focusT = {};
      box.addEventListener("focusin", e => {
        const el = e.target; if (!el.matches("input,textarea,select")) return;
        if (!started) { started = true; push("form_start", f.nazwa); }
        focusT[el.id || el.name] = now();
      });
      box.addEventListener("focusout", e => {
        const el = e.target; if (!el.matches("input:not([type=checkbox]),textarea,select")) return;
        const k = el.id || el.name || opis(el); if (!k || el.closest("[aria-hidden=true]")) return;
        push("field", k, now() - (focusT[k] || now()), { filled: !!String(el.value || "").trim(), form: f.nazwa });
      });
      box.addEventListener("change", e => { const el = e.target; if (el.matches("input[type=checkbox]")) push("option", el.id || el.name, el.checked ? 1 : 0, { form: f.nazwa }); });
      const btn = d.querySelector(f.przycisk);
      if (btn) btn.addEventListener("click", () => push("form_submit", f.nazwa));
      const msg = d.querySelector(f.komunikat);
      if (msg && "MutationObserver" in w) new MutationObserver(() => {
        const t = cut(msg.textContent, 160); if (!t || /…$/.test(t)) return;
        const ok = f.sukces ? f.sukces.test(t) : false;
        // treść komunikatu to tekst strony (nie dane użytkownika); daty i liczby zamieniamy na #
        push("form_result", t.replace(/\d+/g, "#"), null, { ok, form: f.nazwa });
      }).observe(msg, { childList: true, characterData: true, subtree: true });
    });
  }

  // --- czas aktywny (karta widoczna i ruch w ostatnich 30 s)
  function markActive() { lastAct = now(); }
  setInterval(() => { if (C && d.visibilityState === "visible" && now() - lastAct < 30000) active += 5; }, 5000);
  function wyjscie() { if (!C) return; sekcjeKoniec(); if (active) { push("time", null, active); active = 0; } flush(true); }

  K.start = function (cfg) {
    if (C) return;
    if (cfg.pomin && cfg.pomin()) return;
    try { if (window.top !== window.self) return; } catch (e) { return; } // podgląd w ramce nie trafia do analityki
    C = Object.assign({ sekcje: "section, .band, body > footer", cele: {}, formularze: [] }, cfg);
    try { sid = sessionStorage.getItem("kompas_sid") || ""; if (!sid) { sid = Math.random().toString(36).slice(2) + now().toString(36); sessionStorage.setItem("kompas_sid", sid); } }
    catch (e) { sid = Math.random().toString(36).slice(2) + now().toString(36); }
    view();
    addEventListener("popstate", () => setTimeout(view, 0));
    addEventListener("hashchange", () => setTimeout(view, 0));
    addEventListener("scroll", () => { markActive(); scroll(); }, { passive: true });
    ["keydown", "pointermove", "touchstart"].forEach(ev => addEventListener(ev, markActive, { passive: true }));
    d.addEventListener("click", klik, true);
    addEventListener("error", e => push("error", cut((e.message || "") + " @" + cut((e.filename || "").split("/").pop(), 40) + ":" + (e.lineno || ""), 160)));
    addEventListener("unhandledrejection", e => push("error", cut("Promise: " + ((e.reason && e.reason.message) || e.reason), 160)));
    addEventListener("pagehide", wyjscie);
    d.addEventListener("visibilitychange", () => { if (d.visibilityState === "hidden") wyjscie(); });
    formularze();
  };
  K.stop = function () { flush(true); C = null; };
  K.cel = function (nazwa, meta) { push("goal", nazwa, null, meta); };
  w.Kompas = K;
})(window, document);

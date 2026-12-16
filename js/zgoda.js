// Zgoda na analitykę (Kompas 2.1 z github.com/jakubpustelnik111/KOMPAS, kopia w /js/kompas.min.js + Microsoft Clarity). Bez zgody nic nie jest zbierane.
// Wybór zapisujemy w localStorage („pdp_zgoda”) na 12 miesięcy; zmienić go można linkiem „Ustawienia prywatności” w stopce.
(function () {
  "use strict";
  var CLARITY_ID = "zshdasx978"; // identyfikator projektu z clarity.microsoft.com (puste = Clarity wyłączone)
  var KLUCZ = "pdp_zgoda", WAZNOSC = 365 * 864e5;
  var KONFIG = {
    endpoint: "https://pdexenoprsleniazvxic.supabase.co/rest/v1/ux_events",
    apiKey: "sb_publishable_6B-_YhuJh7PJSIOEyr06Nw_CmaHKmQc",
    site: "przystanek",
    sekcje: ".band, footer.site-foot",
    cele: {
      "#cal button": "wybor_daty",
      "#chg-date": "zmiana_daty",
      ".vcard": "otwarcie_wydarzenia",
      "#evm-fb": "wydarzenie_facebook",
      ".btn-review": "opinia_google",
      "#r4tick": "pasek_r4b4n",
      ".wtile": "zdjecie_galeria"
    },
    formularze: [{ nazwa: "rezerwacja", kontener: ".rq", przycisk: "#send", komunikat: "#msg", sukces: /Dziękujemy/ }],
    martwe: ".pr-hot, .facts div",          // ceny i fakty, w które ludzie klikają
    hashPomin: /^#wydarzenie\//,             // okno wydarzenia to nie osobna strona
    pomin: function () { try { return !!(localStorage.getItem("pdp_adm_rt") || sessionStorage.getItem("pdp_adm")); } catch (e) { return false; } }
  };
  function wybor() { try { var z = JSON.parse(localStorage.getItem(KLUCZ) || "null"); return z && Date.now() - z.t < WAZNOSC ? z.v : null; } catch (e) { return null; } }
  function zapisz(v) { try { localStorage.setItem(KLUCZ, JSON.stringify({ v: v, t: Date.now() })); } catch (e) {} }
  var wlaczone = false;
  function wlacz() {
    if (wlaczone || /^(localhost|127\.)/.test(location.hostname) && !window.KOMPAS_TEST) return;
    wlaczone = true;
    if (window.Kompas) window.Kompas.start(KONFIG);
    var wRamce = false; try { wRamce = window.top !== window.self; } catch (e) { wRamce = true; } // podgląd /podglad-telefon/
    if (CLARITY_ID && !KONFIG.pomin() && !wRamce) {
      (function (c, l, a, r, i, t, y) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); }; t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i; y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(window, document, "clarity", "script", CLARITY_ID);
      window.clarity("consent");
    }
  }
  function pokaz() {
    var b = document.getElementById("zgoda"); if (b) { b.hidden = false; return; }
    b = document.createElement("div"); b.id = "zgoda"; b.className = "zgoda"; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", "Zgoda na analitykę");
    b.innerHTML = '<p><b>Pomóż nam ulepszać stronę.</b> Za Twoją zgodą zbieramy anonimowo, jak korzystasz ze strony (przewijanie, kliknięcia), także przez Microsoft Clarity. Nie zapisujemy tego, co wpisujesz w formularz. <a href="/prywatnosc/#analityka">Szczegóły</a></p>' +
      '<div class="zg-btns"><button type="button" class="zg-tak">Zgadzam się</button><button type="button" class="zg-nie">Nie zgadzam się</button></div>';
    document.body.appendChild(b);
    b.querySelector(".zg-tak").onclick = function () { zapisz("tak"); b.hidden = true; wlacz(); };
    b.querySelector(".zg-nie").onclick = function () { var by = wlaczone; zapisz("nie"); b.hidden = true; if (by) { if (window.Kompas) window.Kompas.stop(); location.reload(); } };
  }
  function init() {
    var z = wybor();
    if (z === "tak") wlacz(); else if (z === null) pokaz();
    document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("[data-zgoda]"); if (a) { e.preventDefault(); pokaz(); } });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

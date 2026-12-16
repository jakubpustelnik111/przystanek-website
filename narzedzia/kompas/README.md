# Kompas na przystanekduzypokoj.pl

**Kompas to osobne narzędzie w repozytorium [github.com/jakubpustelnik111/KOMPAS](https://github.com/jakubpustelnik111/KOMPAS).** Tam są:
- kod skryptu;
- baza dla wielu klientów;
- pobieranie danych z Clarity;
- instrukcje, wzory i testy.

Ten folder zawiera tylko to, czego potrzebuje raport Przystanku.

## Jak Kompas działa na tej stronie
- **Skrypt:** `/js/kompas.min.js` – kopia `dist/kompas.min.js` z repozytorium KOMPAS, wersja 2.1.0. Strona ładuje go z własnej domeny, więc nie zależy od CDN.
- **Baner i konfiguracja:** `/js/zgoda.js`, który po zgodzie wywołuje `Kompas.start(konfiguracja)`. To tryb biblioteki, bez `data-site`. Konfiguracja obejmuje cele, formularz rezerwacji `.rq`, `martwe`, `hashPomin`, Clarity i pomijanie administratora.
- **Baza:** Supabase `pdexenoprsleniazvxic`. Strona jest zarejestrowana w `kompas_strony` jako `przystanek`, z lejkiem rezerwacji i domeną przystanekduzypokoj.pl.
- **Aktualizacja skryptu:** skopiuj nowy `dist/kompas.min.js` z KOMPAS do `/js/kompas.min.js` i podbij `?v=` w czterech plikach HTML.

## Raport Przystanku
- `raport-prompt.md` – instrukcja raportu dla Claude; czyta ją zaplanowane zadanie „Tygodniowy raport UX”, w poniedziałki o 8:47;
- `szablon-raportu.html`, `raport_html.py`, `przyklad-raportu.json` – szablon raportu (te same pliki są w KOMPAS w folderze `raport/`).

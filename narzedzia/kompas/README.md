> **Wersja 2 dla klientów (jedna linijka kodu, wielu klientów w jednej bazie): [`produkt/`](produkt/README.md).** Ten plik opisuje wersję 1 używaną na przystanekduzypokoj.pl.

# Kompas – analiza zachowań użytkowników

Mały skrypt (≈7 KB, bez zależności) i tabela w Supabase. Zbiera, **tylko po zgodzie odwiedzającego**, jak ludzie korzystają ze strony, a raport zamienia to na wnioski o treści, funkcjach i designie.

Zbudowane tak, żeby dało się wstawić na stronę dowolnego klienta: zmieniasz tylko konfigurację.

## Co zbiera

| Zdarzenie | Co znaczy |
|---|---|
| `view` | wejście na stronę lub zakładkę; przy pierwszym wejściu źródło (domena, z której przyszedł, i tagi UTM) |
| `scroll` | do jakiego miejsca przewinął (25 / 50 / 75 / 100 %) |
| `section` | które sekcje zobaczył (co najmniej 35% widoczne) i ile sekund na nie patrzył |
| `click` | kliknięcia w przyciski i linki (tekst przycisku, nie dane) |
| `goal` | nazwane cele z konfiguracji, np. wybór daty w kalendarzu |
| `outbound` | telefon, e-mail, linki do innych stron |
| `rage` | „wściekłe kliknięcia”: 3 kliknięcia w to samo miejsce w mniej niż 0,8 s (coś nie działa albo działa za wolno) |
| `deadclick` | kliknięcia w zdjęcie, nagłówek, cenę itp., które nic nie robią (ludzie oczekują, że coś się stanie) |
| `form_start`, `field`, `option`, `form_submit`, `form_result` | lejek formularza: start, czas i wypełnienie każdego pola (bez treści), zaznaczone opcje, kliknięcie wysyłki, komunikat sukcesu lub błędu |
| `error` | błędy JavaScript na stronie |
| `time` | czas aktywny (karta widoczna i ruch w ostatnich 30 s) |

**Nie zbiera:** treści wpisywanej w pola, adresu IP, imion ani e-maili. Identyfikator wizyty jest losowy i trzymany w sessionStorage (znika po zamknięciu karty). Dane starsze niż 180 dni usuwa `kompas_sprzatanie()`.

## Instalacja na nowej stronie (ok. 15 minut)

1. **Baza:** w Supabase klienta uruchom `kompas.sql`. Funkcja `is_admin()` musi istnieć (albo zmień politykę `ux_select_admin`).
2. **Pliki:** skopiuj `kompas.js` na serwer i dodaj na końcu `<body>`:
   ```html
   <script src="/kompas.js" defer></script>
   <script src="/zgoda.js" defer></script>
   ```
3. **Zgoda i konfiguracja:** skopiuj `js/zgoda.js` z tej strony i zmień w nim:
   - `endpoint`, `apiKey`, `site`;
   - `cele`: najważniejsze akcje na stronie klienta (np. `"a[href*='kontakt']": "kontakt"`);
   - `formularze`: selektor formularza, przycisku i komunikatu oraz wyrażenie rozpoznające sukces;
   - `CLARITY_ID`: identyfikator projektu Microsoft Clarity klienta (opcjonalnie);
   - treść banera.
4. **Polityka prywatności:** dopisz sekcję o analityce (wzór: sekcja 6 na przystanekduzypokoj.pl/prywatnosc/).
5. **Clarity w raporcie (opcjonalnie):** uruchom `clarity/clarity.sql`, wdróż `clarity/clarity-pobierz.ts` jako Edge Function `clarity-pobierz` (bez weryfikacji JWT), a klient lub Ty dodajecie w Supabase → Edge Functions → Secrets sekret `CLARITY_TOKEN` (Clarity → Settings → Data Export → Generate new API token; jeden token na jeden projekt Clarity). Dane pobierają się same raz na dobę do `clarity_dzien`. Limit Clarity to 10 zapytań dziennie na projekt (funkcja zużywa 4).
6. **Sprawdzenie:** zgódź się na banerze, poklikaj, po 10 s w Supabase: `select type, target from ux_events order by id desc limit 20;`.

## Raport

`select kompas_raport('przystanek', now() - interval '7 days', now());` (opcjonalny 4. argument: `'mobile'` albo `'desktop'` – tylko telefon lub komputer) zwraca jeden JSON z:
sesjami, urządzeniami, odsłonami, źródłami, lejkiem rezerwacji, przewinięciem, sekcjami (zasięg i czas), kliknięciami, wściekłymi i martwymi kliknięciami, polami formularza, opcjami, komunikatami formularza, błędami JS i czasem aktywnym.

Wnioski z tego JSON-a pisze Claude według `raport-prompt.md` (co tydzień automatycznie albo na żądanie). Funkcja jest dostępna tylko dla właściciela bazy, nie dla gości strony.

Raport dla klienta to jedna strona HTML w kolorach marki: `szablon-raportu.html` + dane w formacie `przyklad-raportu.json`, składane przez `python3 raport_html.py dane.json raport.html`. Działa bez internetu (poza czcionkami), w trybie jasnym i ciemnym, na telefonie i do druku (PDF).

## Ograniczenia, o których trzeba mówić klientowi

- Dane są tylko od osób, które się zgodziły (zwykle 40–70% odwiedzających), więc liczby są zaniżone; proporcje i lejek są wiarygodne.
- Przy kilkudziesięciu wizytach tygodniowo wnioski są wskazówkami, nie statystyką. Raport ma to zaznaczać.
- To nie jest porada prawna: przy wdrożeniu u klienta treść banera i polityki powinien zatwierdzić klient.

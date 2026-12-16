# Kompas 2.1

Kompas pokazuje, jak ludzie korzystają ze strony, i zamienia to w czytelny raport dla właściciela firmy. Raport wychodzi co tydzień, ma wnioski prostym językiem i listę poprawek.

- **Instalacja u klienta:** jedna linijka kodu.
- **Zgoda:** baner zgody jest w środku. Bez zgody nic nie jest wysyłane.
- **Dane:** trafiają do jednej, centralnej bazy (Supabase Jakuba). Każdy klient to osobna „strona” z własnym kluczem.
- **Prywatność:** bez treści formularzy, bez adresu IP i bez identyfikatora osoby.

## Co mierzy

| Obszar | Co widać w raporcie |
|---|---|
| Ruch | wizyty, telefon / komputer, nowe i powracające wizyty |
| Źródła | Google, Facebook, Instagram, kampanie z linków UTM, reklamy (gclid / fbclid) |
| Droga do celu | lejek klienta, np. wejście → Kontakt → start formularza → wysłane |
| Formularze | kto zaczyna, kto wysyła, które pola wypełnia, a które pomija (bez treści) |
| Treść | jak daleko ludzie przewijają, które sekcje oglądają i jak długo |
| Przeszkody | wściekłe kliknięcia, klikanie w coś, co nie działa, błędy strony |
| Ważne przyciski | kliknięcia w telefon, e-mail, WhatsApp i przyciski oznaczone `data-kompas-cel` |
| Microsoft Clarity (opcja) | szybkie powroty, nagrania i mapy kliknięć do obejrzenia w panelu Clarity |

## Pliki

| Plik | Do czego |
|---|---|
| `kompas.js` / `kompas.min.js` | skrypt dla stron klientów: baner, pomiar, Clarity (6,4 KB po kompresji) |
| `baza.sql` | baza dla wielu klientów: tabela `kompas_strony`, blokada obcych domen, raport |
| `instalacja.md` | instrukcja dla osoby wgrywającej kod na stronę klienta |
| `nowy-klient.md` | lista kroków dla Jakuba (i Claude) przy nowym kliencie |
| `raport-klienta.md` | jak Claude robi raport dla klienta |
| `wzor-polityki.md` | wpis do polityki prywatności klienta |
| `wzor-umowy-powierzenia.md` | wzór umowy powierzenia przetwarzania danych |
| `demo.html` | strona przykładowa do pokazania klientowi i do testów |

Wspólne z wersją 1 (`narzedzia/kompas/`): `kompas.sql` (tabela zdarzeń), `szablon-raportu.html`, `raport_html.py`, `przyklad-raportu.json`, `clarity/` (pobieranie danych z Clarity dla wszystkich klientów).

## Jak to działa

```
strona klienta ──(po zgodzie)──> kompas.min.js ──POST──> Supabase: ux_events
                                                            │  zapis tylko dla aktywnej strony z kompas_strony
                                                            │  i tylko z jej domeny (nagłówek Origin)
Microsoft Clarity ──(raz na dobę, clarity-pobierz)──> clarity_dzien
                                                            │
Claude (co tydzień / na żądanie) ── kompas_raport() ──> raport HTML w kolorach klienta
```

- Klucz publiczny w skrypcie pozwala tylko **dopisywać** zdarzenia, i tylko z domeny klienta.
- Czytać może wyłącznie administrator bazy.
- Zdarzenia starsze niż 180 dni są usuwane (`kompas_sprzatanie()`).

## Adres skryptu

Wersja 2.1.0, przypięta do commita (adres się nie zmieni, jsDelivr serwuje go z publicznego repozytorium):
```
https://cdn.jsdelivr.net/gh/jakubpustelnik111/przystanek-website@353cf526a54f8c68cdbcc9a0e985ac4d9ccf22e8/narzedzia/kompas/produkt/kompas.min.js
```
- **Wersje:**
  - 2.0.0 (`@88210140…`);
  - 2.1.0 (`@353cf526…`) – dodaje opcje `martwe` i `hashPomin`.
- **Nowa wersja:**
  1. Zmiana w `kompas.js`, potem `npx terser kompas.js -c -m -o kompas.min.js`.
  2. Commit i push.
  3. U nowych klientów nowy identyfikator commita w adresie. Starzy klienci zostają na swojej wersji, dopóki im jej nie zmienisz.
- **Czytelniejszy adres:** możesz w GitHubie dodać tag (Releases → Draft a new release → tag `kompas-2.1.0` na commicie `353cf52`). Wtedy działa też `@kompas-2.1.0`. Z sesji Claude tagów nie da się wysłać.
- **Bez numeru wersji** (`@main`) skrypt aktualizuje się sam, ale z opóźnieniem pamięci podręcznej. Nie używaj tego u klientów.
- **Własna domena:** gdy Kompas dostanie własne repozytorium albo domenę, wystarczy przenieść folder `produkt/` i zmienić adres w `instalacja.md` i `nowy-klient.md`.

## Przystanek Duży Pokój

Od 17.12 Przystanek działa na Kompasie 2.1, ładowanym z własnej domeny (`/narzedzia/kompas/produkt/kompas.min.js`), w trybie biblioteki:
- bez `data-site`;
- baner i zapamiętaną zgodę obsługuje dotychczasowy `js/zgoda.js`, który wywołuje `Kompas.start(konfiguracja)`.

Test: `test/test_przystanek.py` (11/11). Stary `narzedzia/kompas/kompas.js` (wersja 1) zostaje w repozytorium, ale strona go już nie ładuje.

## Testy

`demo.html` + test w Chrome (Playwright), wynik 24/24:
- bez zgody i po odmowie: zero wysłanych zdarzeń;
- po zgodzie: odsłony, przewijanie, cele, martwe i wściekłe kliknięcia, formularz (start, pola bez wartości, opcja, wysłanie, sukces), sekcje, czas;
- powroty;
- wykluczenie właściciela;
- ponowne otwarcie banera.

Zapis do bazy sprawdzony przez prawdziwe API: z domeny klienta przechodzi, z obcej domeny jest odrzucony.

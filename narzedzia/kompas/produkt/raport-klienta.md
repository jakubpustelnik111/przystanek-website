# Raport Kompas dla klienta – instrukcja dla Claude

Używaj, gdy Jakub prosi o raport dla klienta („zrób raport dla <klient>”) albo gdy uruchamia go zaplanowane zadanie klienta.
Raport dla Przystanku Duży Pokój ma własną instrukcję: `narzedzia/kompas/raport-prompt.md`.

## 0. Klient
Wszystko o kliencie jest w bazie (Supabase, projekt `pdexenoprsleniazvxic`):
```sql
select site, nazwa, domeny, marka, cel, lejek, clarity from kompas_strony where site = '<site>';
```
`nazwa` i `marka` idą do raportu, `cel` mówi, czego szukamy (np. „zapytanie o wycenę”), `lejek` to kroki drogi do celu.
Lista klientów z ruchem z ostatnich 7 dni: `select kompas_klienci(7);`

## 1. Dane
- Tydzień i poprzedni tydzień:
  `select kompas_raport('<site>', now() - interval '7 days', now());`
  `select kompas_raport('<site>', now() - interval '14 days', now() - interval '7 days');`
- Telefon i komputer osobno: ten sam raport z 4. argumentem `'mobile'` i `'desktop'`.
- Najważniejsze pola wyniku:
  - `sesje` (wizyty) i `urzadzenia`;
  - `lejek` – kroki z `kompas_strony.lejek` z liczbą wizyt, to serce raportu;
  - `powroty` – nowe i powracające wizyty (licznik na urządzeniu, bez identyfikatora osoby);
  - `zrodla` i `kampanie` – skąd przychodzą (UTM, Google, Facebook, Instagram);
  - `formularze` i `pola_formularza` – start, wysłanie, sukces; które pola ludzie wypełniają, a które pomijają (bez treści);
  - `cele` – kliknięcia w ważne przyciski (`data-kompas-cel`);
  - `przewiniecie`, `sekcje` – jak daleko czytają i co oglądają;
  - `wsciekle_klikniecia`, `martwe_klikniecia`, `bledy_js` – co przeszkadza.
- Microsoft Clarity (jeśli `clarity = true`):
  ```sql
  select dzien, wymiar, m->>'metricName' metryka, m->'information' wartosc
  from clarity_dzien, jsonb_array_elements(dane) m
  where site = '<site>' and dzien > current_date - 7 order by dzien, wymiar;
  ```
  - Liczy się `totalSessionCount` i `distinctUserCount`.
  - `totalBotSessionCount` to roboty.
  - Szybkie powroty (`QuickbackClick`), martwe kliknięcia (`DeadClickCount`) i błędy skryptów porównaj z Kompasem.
- Jeśli klient podał inne dane (zgłoszenia z CRM, liczba telefonów, Search Console), użyj ich, pisząc, skąd są.
- Na koniec raz w tygodniu: `select kompas_sprzatanie();`.

## 2. Jak pisać
Tak samo jak w raporcie Przystanku:
- Po polsku, prostym językiem: jak do właściciela firmy, nie do programisty.
- Tytuł to najważniejszy wniosek jednym zdaniem.
- Liczby z porównaniem do poprzedniego tygodnia.
- Szczerze. Hipotezę nazwij hipotezą.
- Przy mniej niż ok. 30 wizytach napisz w „Skąd są te liczby”, że to wskazówki.
- Pierwszy raport klienta nie ma poprzedniego tygodnia. Napisz to i zamiast porównania opisz punkt wyjścia.
- Słownictwo z celu klienta: „zapytanie”, „zamówienie”, „zapis”, a nie „rezerwacja”.

## 3. Forma: raport HTML z szablonu
1. JSON w układzie `narzedzia/kompas/przyklad-raportu.json`:
   - `marka`: `{"nazwa": kompas_strony.nazwa, "kolor_glowny", "kolor_akcent", "kolor_akcent2"}` z `kompas_strony.marka`;
   - `lejek`: kroki z wyniku `lejek`, poprzedzone krokiem „Weszli na stronę” (`sesje`);
   - `tabela`: „Telefon i komputer”, czyli te same wskaźniki dla obu urządzeń z kolumną „Co to znaczy”;
   - `slupki`: 2–4 z: źródła, zakładki/strony, sekcje, co przeszkadza (Clarity), powroty;
   - pozostałe pola jak w przykładzie.
2. Złóż stronę: `python3 narzedzia/kompas/raport_html.py raport.json raport.html`.
3. Przed publikacją sprawdź każdą liczbę z wynikami zapytań.
4. Opublikuj jako artefakt o tytule „<nazwa klienta> – raport strony RRRR-MM-DD”. Jakub sam udostępnia link klientowi, bo z poziomu Claude nie da się zmienić, kto widzi stronę.

## 4. Gdzie zapisać i co wysłać
- **Notatka:** w projekcie claude.ai tego klienta, jeśli jest. Jeśli nie ma, w projekcie „Przystanek Duży Pokój”: `claude/kompas-klienci/<site>/RRRR-MM-DD.md`. Wzór jak w `raport-prompt.md` (link „Otwórz raport”, wniosek, „Najważniejsze liczby”, „W skrócie”, „Co zrobić”, na dole „Notatki techniczne”).
- **Wiadomość do Jakuba:**
  ```
  **<klient>: <tytuł raportu>**

  - 3 punkty, każdy jedno zdanie z liczbą

  **Najpierw:** jedna rzecz do poprawy.

  [Otwórz raport](link)
  ```

## 5. Czego nie robić
- Nie podawaj w raporcie niczego, co identyfikuje osobę. Kompas tego nie zbiera; jeśli klient dorzuci własne dane, tylko liczby.
- Nie zmieniaj kodu strony klienta ani danych w bazie, poza `kompas_sprzatanie()`.

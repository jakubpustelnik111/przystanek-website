# Raport Kompas – instrukcja dla Claude

Używaj przy raporcie tygodniowym i na żądanie („przeanalizuj stronę”).

## Dane
1. Supabase, projekt `pdexenoprsleniazvxic`:
   - `select kompas_raport('przystanek', now() - interval '7 days', now());` (bieżący tydzień)
   - to samo dla poprzedniego tygodnia (`now() - interval '14 days'`, `now() - interval '7 days'`) – do porównania
   - liczba rezerwacji z formularza w tym czasie: `select count(*) from reservations where created_at > now() - interval '7 days' and email <> 'przystanekduzypokoj@gmail.com';` (tylko liczba, bez danych osób)
2. Jeśli jest Microsoft Clarity, uwzględnij to, co użytkownik wklei z jego panelu (mapy kliknięć, nagrania, „Insights”).
3. Raz w tygodniu: `select kompas_sprzatanie();` (usuwa zdarzenia starsze niż 180 dni).

## Jak pisać
- Po polsku, konkretnie, bez komplementów. Liczby z danych, z porównaniem do poprzedniego tygodnia.
- Przy małej liczbie sesji (mniej niż ok. 30) napisz wprost, że to wskazówki, nie pewne wnioski.
- Nie wymyślaj przyczyn, których dane nie pokazują; zaznacz, co jest hipotezą i jak ją sprawdzić.

## Struktura raportu
1. **Najważniejsze w 3 zdaniach** – co się zmieniło i jedna rzecz do zrobienia w pierwszej kolejności.
2. **Liczby tygodnia** – sesje, urządzenia, źródła, czas aktywny, rezerwacje z formularza.
3. **Lejek rezerwacji** – wszystkie sesje → zobaczyły rezerwacje → wybrały datę → zaczęły formularz → kliknęły wyślij → wysłały poprawnie; procent przejścia na każdym kroku i największy spadek.
4. **Treść** – które sekcje ludzie oglądają i jak długo, do jakiego miejsca przewijają, czego nie widzą.
5. **Funkcje** – martwe i wściekłe kliknięcia, pola formularza porzucane lub wypełniane długo, komunikaty błędów, błędy JS, popularność opcji.
6. **Design** – wnioski z przewinięcia, kliknięć i różnic telefon/komputer (np. ważny element poniżej miejsca, do którego dochodzi większość).
7. **Co poprawić** – 3–5 konkretnych zmian, każda: co zmienić, dlaczego (liczba z danych), oczekiwany efekt, jak sprawdzić w kolejnym raporcie.

## Gdzie zapisać
- Dokument w projekcie claude.ai: `claude/raporty-ux/RRRR-MM-DD.md`.
- Na końcu krótkie podsumowanie (2–3 zdania) w odpowiedzi lub powiadomieniu.

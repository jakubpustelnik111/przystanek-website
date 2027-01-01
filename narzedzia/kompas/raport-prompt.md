# Raport Kompas – instrukcja dla Claude

Używaj przy raporcie tygodniowym i na żądanie („przeanalizuj stronę”).

## Dane
1. Supabase, projekt `pdexenoprsleniazvxic`:
   - `select kompas_raport('przystanek', now() - interval '7 days', now());` (bieżący tydzień)
   - to samo dla poprzedniego tygodnia (`now() - interval '14 days'`, `now() - interval '7 days'`) – do porównania
   - **osobno telefon i komputer** (od 13.12 strona ma inny układ na telefonie – menu na dole, galerie przewijane palcem; na komputerze bez zmian):
     `select kompas_raport('przystanek', now() - interval '7 days', now(), 'mobile');` i to samo z `'desktop'` (bez 4. argumentu = wszystkie urządzenia).
     Clarity: wymiar `Device` w `clarity_dzien` (Mobile / PC / Tablet).
   - odpowiedzi „Skąd o nas wiesz?” (kolumna `reservations.source`, od 13.12) – tylko zliczenia, bez danych osób:
     `select coalesce(nullif(split_part(trim(source),':',1),''),'(bez odpowiedzi)') skad, count(*) from reservations where created_at > now() - interval '7 days' and email <> 'przystanekduzypokoj@gmail.com' group by 1 order by 2 desc;`
     Opcje w formularzu: Google, Instagram, Facebook, TikTok, Od znajomych, Byłem/am tu na wydarzeniu, Inne (z dopiskiem „Inne: …”, maks. 60 znaków – w raporcie tylko ogólny sens dopisków, bez cytowania, jeśli mogą wskazać osobę).
     To samo od 13.12 do dziś (narastająco). Jeśli są odpowiedzi: słupki „Skąd klienci o nas wiedzą” i zdanie w „Najważniejsze w skrócie”; porównaj z wejściami z Google/Instagrama w Kompasie i Clarity. Przy kilku odpowiedziach pisz, że to pojedyncze głosy. Brak odpowiedzi też jest informacją (ile zgłoszeń pole pominęło).
   - liczba rezerwacji z formularza w tym czasie: `select count(*) from reservations where created_at > now() - interval '7 days' and email <> 'przystanekduzypokoj@gmail.com';` (tylko liczba, bez danych osób)
2. Microsoft Clarity – dane pobierane automatycznie raz na dobę do tabeli `clarity_dzien` (funkcja `clarity-pobierz`, kod w repozytorium github.com/jakubpustelnik111/KOMPAS, folder `clarity/`):
   - `select dzien, m->>'metricName' metryka, m->'information'->0 wartosc from clarity_dzien, jsonb_array_elements(dane) m where site='przystanek' and wymiar='ogolem' and dzien > current_date - 7 order by dzien;`
   - wymiary `URL`, `Device`, `Source` – ta sama odpowiedź z rozbiciem (np. które strony mają wściekłe kliknięcia);
   - liczy się `totalSessionCount` i `distinctUserCount`; `totalBotSessionCount` to roboty – pomijaj;
   - w raporcie: wściekłe i martwe kliknięcia, szybkie powroty, błędy skryptów, średnie przewinięcie i czas aktywny, porównane z Kompasem. Gdy liczby się różnią, napisz prosto dlaczego (inne liczenie, ta sama zgoda).
   - Mapy kliknięć i nagrania nie są w API: jeśli użytkownik wklei zrzut lub podsumowanie z panelu, uwzględnij je.
3. Raz w tygodniu: `select kompas_sprzatanie();` (usuwa zdarzenia starsze niż 180 dni).

## Jak pisać (raport ma się nadawać do pokazania klientowi)
- Po polsku, **prostym językiem**: jak do właściciela lokalu, nie do programisty. Bez żargonu (zamiast „CTR” – „klikalność, czyli jaki odsetek osób kliknął”, zamiast „sesja” – „wizyta”).
- Tytuł raportu to **najważniejszy wniosek jednym zdaniem**, np. „Ruch rośnie, ale rezerwacje dalej przychodzą telefonem”.
- Konkretnie i szczerze, bez komplementów. Liczby z danych, z porównaniem do poprzedniego tygodnia.
- Przy małej liczbie wizyt (mniej niż ok. 30) napisz wprost w „Skąd są te liczby”, że to wskazówki, nie pewne wnioski.
- Nie wymyślaj przyczyn, których dane nie pokazują; hipotezę nazwij hipotezą.

## Telefon i komputer
- W każdym raporcie tabela „Telefon i komputer” (pole `tabela` albo drugi blok słupków): wiersze = kroki i wskaźniki, kolumny = Telefon, Komputer, „Co to znaczy”. Wskaźniki: wizyty, doszli do połowy strony głównej, obejrzeli opinie, otworzyli Rezerwacje, wybrali datę, zaczęli formularz, wysłali, czas aktywny (mediana), wściekłe i martwe kliknięcia, błędy JS.
- Porównuj odsetki, nie same liczby (telefonów jest więcej). Jeśli któreś urządzenie ma mniej niż ok. 10 wizyt w tygodniu, napisz, że dla niego to pojedyncze przypadki.
- Zalecenia przypisuj do urządzenia („na telefonie…”), gdy problem występuje tylko na jednym z nich.
- Do zmian wersji na telefon (commity od 2e40764, 12–13.12) porównuj tygodnie przed i po tylko tam, gdzie dane sprzed zmiany istnieją (Kompas zbiera od 13.12, więc „przed” jest tylko w Google Search Console i liczniku zakładek, bez podziału na urządzenia).

## Forma: raport HTML z szablonu
1. Przygotuj plik JSON w formacie `narzedzia/kompas/przyklad-raportu.json` (ten sam układ pól):
   - `tytul` (wniosek), `podtytul` (2 zdania), `kpi` (4–5 liczb z krótkim opisem, najważniejszą oznacz `wyroznij`),
   - `skrot` (3–4 zdania „Najważniejsze w skrócie”),
   - `dzienne` (wizyty dzień po dniu + 1–3 adnotacje przy skokach),
   - `slupki` (2–4 wykresy słupkowe: zakładki/sekcje, dni tygodnia, urządzenia, źródła lub hasła),
   - `lejek` (droga do rezerwacji z Kompasu: wizyty → Rezerwacje → wybór daty → start formularza → wysłanie),
   - `tabela` (np. hasła z Google albo pola formularza, z kolumną „Co to znaczy” prostym językiem),
   - `zalecenia` (3–5: `priorytet` „Najpierw”/„Później”, `tytul`, `dlaczego` z liczbą, `efekt`, `sprawdzenie`),
   - `zrodla` (skąd dane i ograniczenia), `stopka`.
2. Złóż stronę: `python3 narzedzia/kompas/raport_html.py raport.json raport.html`.
3. Opublikuj `raport.html` jako artefakt (narzędzie artefaktów, publish_files, tytuł „Przystanek Duży Pokój – raport strony RRRR-MM-DD”).
4. **Zawsze zrób też PDF do pobrania**: `node narzedzia/kompas/raport_pdf.js raport.html "Przystanek Duzy Pokoj - raport strony RRRR-MM-DD.pdf"` (A4, rozwinięte „Skąd są te liczby”). Obejrzyj strony PDF-a (np. `pdftoppm -r 40 -png`) i wyślij plik Jakubowi przez SendUserFile razem z wiadomością.

## Gdzie zapisać i co wysłać (ta sama czysta forma wszędzie)
Jakub dostaje wszystko w tej samej formie co raport: prosty język, bez nazw tabel, funkcji i kodu. Raport zawsze jako strona HTML z szablonu – nigdy jako markdown czy tabela w wiadomości.

1. **Notatka w projekcie claude.ai** `claude/raporty-ux/RRRR-MM-DD.md`:
   ```
   # Raport strony – D miesiąca RRRR
   **[Otwórz raport](link do artefaktu)**
   ## <tytuł raportu – wniosek jednym zdaniem>
   <podtytuł, 2 zdania>
   ## Najważniejsze liczby
   - 4–5 punktów: **liczba** + krótki opis (jak kafelki)
   ## W skrócie
   3–4 krótkie akapity (jak „Najważniejsze w skrócie”)
   ## Co zrobić
   1. **tytuł** – dlaczego (z liczbą) · co da
   ---
   ### Notatki techniczne
   zakres danych, braki, rzeczy do sprawdzenia – tylko tu nazwy techniczne
   ```
2. **Wiadomość do Jakuba** (na końcu, krótko):
   ```
   **<tytuł raportu>**

   - 3 punkty, każdy jedno zdanie z liczbą (zmiana tygodnia, telefon vs komputer, rezerwacje / „Skąd o nas wiesz?”)

   **Najpierw:** jedna rzecz do poprawy, jedno zdanie.

   [Otwórz raport](link)
   ```
   Do wiadomości zawsze dołącz PDF raportu (SendUserFile, display „attach”).
   Bez tabel, bez opisu, co było robione.
3. Przed publikacją sprawdź każdą liczbę w JSON-ie z wynikami zapytań.

## U klienta
Raport dla klienta: `raport/raport-klienta.md` w repozytorium github.com/jakubpustelnik111/KOMPAS (ten sam szablon, marka i lejek z tabeli `kompas_strony`). Raport można wydrukować do PDF z przeglądarki.

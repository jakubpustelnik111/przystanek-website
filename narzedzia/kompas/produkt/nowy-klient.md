# Nowy klient w Kompasie – lista kroków

Dla Jakuba i dla Claude. Jakub może po prostu napisać: **„Dodaj klienta do Kompasu: <nazwa>, <domena>, cel: <np. zapytanie o wycenę>”**, a Claude zrobi kroki 2–5.

## 1. Zanim zaczniesz (Jakub)
- **Umowa powierzenia** – wzór w `wzor-umowy-powierzenia.md`. Ty przetwarzasz dane odwiedzających na zlecenie klienta, więc klient podpisuje ją przed startem.
- **Polityka prywatności** – wyślij klientowi `wzor-polityki.md` do akceptacji.
- **Clarity (opcja)** – klient zakłada projekt na clarity.microsoft.com albo robisz go na swoim koncie. Potrzebny jest identyfikator projektu, a do raportów token z Settings → Data Export.

## 2. Rejestracja strony (Claude, Supabase `pdexenoprsleniazvxic`)
```sql
insert into kompas_strony (site, nazwa, domeny, marka, cel, lejek, clarity, kontakt) values (
  'pracownia-kowalski',                       -- klucz: małe litery, cyfry, myślniki
  'Pracownia Kowalski',                       -- nazwa do raportu
  '{pracowniakowalski.pl}',                   -- domena bez www (subdomeny pasują same)
  '{"kolor_glowny":"#1f3a5f","kolor_akcent":"#e07a1f","kolor_akcent2":"#2a9d8f"}',
  'zapytanie o wycenę',
  '[{"nazwa":"Otworzyli Kontakt","typ":"strona","wartosc":"/kontakt"},
    {"nazwa":"Zaczęli formularz","typ":"form_start","wartosc":"wycena"},
    {"nazwa":"Wysłali zapytanie","typ":"form_ok","wartosc":"wycena"}]',
  false,
  'Jan Kowalski (właściciel)');
```
- **Typy kroków lejka:**
  - `strona` – adres zaczyna się od wartości;
  - `cel` – nazwa z `data-kompas-cel`;
  - `form_start`, `form_wyslij`, `form_ok` – nazwa formularza albo pusta, wtedy liczy się dowolny formularz;
  - `telefon`, `e-mail`.
- **Kolory:** z logo albo strony klienta.
- **Wyłączenie zbierania:** `update kompas_strony set aktywna = false where site = '…';`.
- **Zmiana domeny:** `update kompas_strony set domeny = '{nowa.pl}' where site = '…';`.

## 3. Kod dla strony
Wyślij osobie od strony klienta `instalacja.md` i linijkę z wpisanym kluczem:
```html
<script src="https://cdn.jsdelivr.net/gh/jakubpustelnik111/przystanek-website@88210140ebc6a10f23b51b1dcb37c0444fcb2764/narzedzia/kompas/produkt/kompas.min.js"
        data-site="pracownia-kowalski" data-polityka="/polityka-prywatnosci#analityka" data-kolor="#1f3a5f" defer></script>
```
Dla Clarity dodaj `data-clarity="<id projektu>"`.

## 4. Clarity w raportach (jeśli używane)
1. Jakub wpisuje token w Supabase → Edge Functions → Secrets jako `CLARITY_TOKEN_<KLUCZ>`. Wielkie litery, `-` zamienia się na `_`, np. `CLARITY_TOKEN_PRACOWNIA_KOWALSKI`. Token nie przechodzi przez czat.
2. Claude ustawia: `update kompas_strony set clarity = true where site = 'pracownia-kowalski';`.
3. Funkcja `clarity-pobierz` sama pobierze dane następnego ranka.

## 5. Sprawdzenie i raport
- Po instalacji Claude sprawdza, czy przychodzą dane: `select kompas_klienci(1);`. Liczba wizyt powinna rosnąć po pierwszych zgodach.
- **Raport tygodniowy:** Claude tworzy zaplanowane zadanie „Raport Kompas – <nazwa>” (poniedziałek rano). Treść zadania: „Zrób raport dla klienta `<site>` według `narzedzia/kompas/produkt/raport-klienta.md` z repozytorium jakubpustelnik111/przystanek-website”.
- **Pierwszy raport:** po 1–2 tygodniach. Wcześniej jest za mało danych.

## 6. Koniec współpracy
1. `update kompas_strony set aktywna = false …` – od tej chwili zapis jest odrzucany.
2. Klient usuwa linijkę ze strony.
3. Na życzenie klienta usuń jego dane:
   - `delete from ux_events where site = '…';`
   - `delete from clarity_dzien where site = '…';`

   Usunięcie trzeba potwierdzić w Supabase. Bez tego dane znikną same po 180 dniach.

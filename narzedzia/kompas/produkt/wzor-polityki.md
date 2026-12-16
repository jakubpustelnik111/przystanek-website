# Wzór: sekcja polityki prywatności o analityce (Kompas)

> To wzór do dopasowania, nie porada prawna. Treść zatwierdza klient (administrator danych), najlepiej z prawnikiem.
> Fragmenty w nawiasach kwadratowych uzupełnij. Usuń akapit o Clarity, jeśli strona go nie używa.
> Sekcji nadaj kotwicę `id="analityka"`, bo do niej prowadzi link „Szczegóły” na banerze.

---

## Analityka strony (za Twoją zgodą)

Jeśli zgodzisz się na banerze, zbieramy informacje o tym, jak korzystasz ze strony, żeby ją ulepszać. Zbieramy:
- które podstrony i sekcje oglądasz i jak długo;
- jak daleko przewijasz;
- w co klikasz;
- skąd przyszedłeś (np. z wyszukiwarki lub z linku w mediach społecznościowych);
- czy zaczynasz wypełniać formularz i czy go wysyłasz;
- błędy strony.

**Nie zapisujemy** treści, którą wpisujesz w formularze, Twojego adresu IP ani niczego, co pozwalałoby Cię zidentyfikować.

Do pomiaru używamy narzędzia Kompas:
- Każda wizyta dostaje losowy identyfikator zapisany w pamięci przeglądarki (sessionStorage). Znika on po zamknięciu karty.
- W pamięci przeglądarki (localStorage) zapisujemy też Twoją decyzję w sprawie zgody oraz licznik Twoich wizyt na tym urządzeniu. Licznik nie zawiera identyfikatora.
- Kompas nie używa plików cookies.

Dane przetwarza na nasze zlecenie [Imię i nazwisko / nazwa firmy Jakuba, adres] na podstawie umowy powierzenia. Są przechowywane w bazie Supabase na serwerach w Unii Europejskiej (Irlandia) i usuwane po 180 dniach.

[Jeśli Clarity:] Korzystamy też z narzędzia Microsoft Clarity:
- tworzy ono mapy kliknięć i nagrania wizyt, w których treść pól formularzy jest zamaskowana;
- Microsoft przetwarza te dane zgodnie ze swoim oświadczeniem o ochronie prywatności (privacy.microsoft.com) i może używać plików cookies;
- dane mogą być przekazywane poza Europejski Obszar Gospodarczy na zasadach przewidzianych w RODO.

Podstawą przetwarzania jest Twoja zgoda (art. 6 ust. 1 lit. a RODO). Możesz ją w każdej chwili wycofać w [ustawieniach prywatności](#kompas-zgoda) – link jest też w stopce strony. Wycofanie zgody nie wpływa na zgodność z prawem przetwarzania przed jej wycofaniem.

Bez zgody nie zbieramy żadnych z tych informacji.

---

### Dla osoby wgrywającej stronę
- Link „ustawienia prywatności” w polityce i w stopce oznacz atrybutem `data-kompas-zgoda`. Wtedy otwiera ponownie baner.
- Baza Kompasu jest w regionie UE – Irlandia (eu-west-1).

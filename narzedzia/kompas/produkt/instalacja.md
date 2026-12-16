# Kompas – instalacja na stronie

Dla osoby, która wgrywa kod na stronę. Instalacja zajmuje około 10 minut. Klucz strony (`data-site`) dostajesz od Jakuba.

## 1. Wklej jedną linijkę przed `</body>`

```html
<script src="https://cdn.jsdelivr.net/gh/jakubpustelnik111/przystanek-website@88210140ebc6a10f23b51b1dcb37c0444fcb2764/narzedzia/kompas/produkt/kompas.min.js"
        data-site="KLUCZ-STRONY"
        data-polityka="/polityka-prywatnosci#analityka"
        defer></script>
```

To wystarczy. Na stronie pojawi się baner zgody, a po kliknięciu „Zgadzam się” zacznie się pomiar.

**Gdzie to wkleić:**
- **zwykły HTML:** na każdej podstronie przed `</body>`, albo raz we wspólnej stopce;
- **WordPress:** wtyczka typu „Insert Headers and Footers” / „WPCode” → stopka (Footer). Można też `footer.php` w motywie potomnym;
- **Webflow:** Project Settings → Custom Code → Footer Code;
- **Wix:** Settings → Custom Code → Body – end, wszystkie strony;
- **Shopify:** Online Store → Themes → Edit code → `theme.liquid`, przed `</body>`;
- **Squarespace:** Settings → Advanced → Code Injection → Footer.

## 2. Ustawienia (atrybuty, wszystkie opcjonalne)

| Atrybut | Przykład | Co robi |
|---|---|---|
| `data-polityka` | `/polityka#analityka` | link „Szczegóły” na banerze |
| `data-kolor` | `#1f3a5f` | kolor przycisku „Zgadzam się” (kolor marki) |
| `data-clarity` | `abcd1234` | identyfikator projektu Microsoft Clarity; ładuje się tylko po zgodzie |
| `data-jezyk` | `en` | język banera (domyślnie z `<html lang>`, inaczej polski) |
| `data-baner` | `nie` | strona ma już własny baner zgody (patrz pkt 5) |
| `data-sekcje` | `.blok, footer` | które bloki liczyć (domyślnie `section`, `[data-kompas-sekcja]`, `footer`) |

## 3. Oznacz ważne miejsca (zalecane)

```html
<a href="#kontakt" data-kompas-cel="cta_wycena">Poproś o wycenę</a>     <!-- klik = cel w raporcie -->
<form data-kompas-form="wycena">…</form>                                   <!-- nazwa formularza w raporcie -->
<p data-kompas-sukces hidden>Dziękujemy, odezwiemy się!</p>                <!-- pojawia się po wysłaniu -->
<a href="#kompas-zgoda" data-kompas-zgoda>Ustawienia prywatności</a>       <!-- w stopce: ponowny wybór -->
<div data-kompas="pomin">…</div>                                           <!-- obszar, którego nie mierzymy -->
```

**Formularze `<form>` są mierzone automatycznie.** Kompas zapisuje tylko, czy pole zostało wypełnione, nigdy jego treść.

Kompas uzna wysłanie za udane, gdy po kliknięciu „Wyślij”:
- pojawi się element `data-kompas-sukces`;
- albo formularz zniknie;
- albo strona przejdzie na adres z „dziekujemy” / „thank-you”.

Jeśli formularz działa inaczej (np. w okienku), po udanym wysłaniu wywołaj w kodzie: `Kompas.formularzWyslany("wycena")`.

**Formularz bez znacznika `<form>`:** dodaj przed skryptem:
```html
<script>window.KOMPAS = { formularze: [{ nazwa: "zapytanie", kontener: ".formularz", przycisk: "#wyslij", komunikat: "#komunikat", sukces: "Dziękujemy" }] };</script>
```

**Cel z kodu:** `Kompas.cel("pobrano_cennik")`.

## 4. Polityka prywatności

Dodaj do polityki prywatności klienta sekcję z `wzor-polityki.md` (z kotwicą `#analityka`). Treść zatwierdza klient.

## 5. Strona z własnym banerem zgody (Cookiebot, CookieYes, Complianz…)

Ustaw `data-baner="nie"` i przekaż wybór z narzędzia zgody:
```js
Kompas.zgoda(true);   // zgoda na „statystyczne / analityczne”
Kompas.zgoda(false);  // brak zgody albo jej wycofanie
```
Przykład dla Cookiebot: `window.addEventListener("CookiebotOnConsentReady", () => Kompas.zgoda(Cookiebot.consent.statistics));`

## 6. Test po instalacji

1. Otwórz stronę w oknie prywatnym. Baner musi się pojawić.
2. Kliknij „Nie zgadzam się”. W narzędziach przeglądarki (Network) nie może być zapytań do `supabase.co`.
3. Wyczyść dane strony i kliknij „Zgadzam się”. Po kilku sekundach przewijania pojawią się zapytania do `…/rest/v1/ux_events` ze statusem **201**.
4. Status **401/403** oznacza, że domena nie jest zarejestrowana albo klucz `data-site` jest błędny. Napisz do Jakuba.
5. Właściciel strony wyklucza swoje wizyty, otwierając raz na swoim telefonie i komputerze adres `https://jego-strona.pl/?kompas=pomin`. Cofnięcie: `?kompas=licz`.

## 7. Wydajność

- Skrypt waży 6,4 KB po kompresji i ładuje się z `defer`, więc nie blokuje strony.
- Do bazy wysyła zdarzenia paczkami co kilka sekund.
- Nie używa ciasteczek. Pamięta tylko wybór zgody i licznik wizyt w localStorage przeglądarki.

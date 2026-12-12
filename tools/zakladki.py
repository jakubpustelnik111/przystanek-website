#!/usr/bin/env python3
"""Kopie index.html pod adresami zakładek: /rezerwacje/, /r4b4n/, /prywatnosc/.

Google traktuje wszystko po „#” jako ten sam adres, więc każda zakładka ma swój
plik z własnym tytułem, opisem i adresem kanonicznym. Treść jest ta sama co w
index.html (zakładka jest od razu włączona, więc działa też bez JavaScriptu).

Edytuj TYLKO index.html, potem uruchom:  python3 tools/zakladki.py
Sprawdzenie, czy kopie są aktualne (używa go strażnik):  python3 tools/zakladki.py --sprawdz
"""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOMENA = "https://przystanekduzypokoj.pl"
ZAKLADKI = {
    "rezerwacje": {
        "title": "Wynajem sali na imprezę w Poznaniu – rezerwacja online | Przystanek Duży Pokój",
        "desc": "Wynajem sali 116 m² w centrum Poznania od 1100 zł: urodziny, imprezy prywatne, koncerty, DJ sety. Bez limitu godzin, własny alkohol, zwrotna kaucja. Sprawdź wolne terminy w kalendarzu.",
        "og": "Wynajem sali na imprezę w centrum Poznania – Przystanek Duży Pokój",
    },
    "r4b4n": {
        "title": "r4b4n – kolektyw DJ-ski z Poznania, cykl 2FACES | Przystanek Duży Pokój",
        "desc": "r4b4n to kolektyw DJ-ów Pustego i Grajka, rezydentów Przystanku Duży Pokój w Poznaniu. Kalendarz imprez, cykl 2FACES i DJ-e na Twoją imprezę.",
        "og": "r4b4n – kolektyw DJ-ski z Poznania",
    },
    "prywatnosc": {
        "title": "Polityka prywatności | Przystanek Duży Pokój",
        "desc": "Polityka prywatności strony Przystanek Duży Pokój: jakie dane zbieramy przy rezerwacji sali, po co i jak długo je przechowujemy.",
        "og": "Polityka prywatności – Przystanek Duży Pokój",
    },
}
UWAGA = "<!-- PLIK GENEROWANY z index.html przez tools/zakladki.py – nie edytuj ręcznie -->\n"

def zamien(s, wzor, nowe, nazwa):
    s2, n = re.subn(wzor, nowe, s, count=1, flags=re.S)
    if n != 1:
        sys.exit(f"zakladki.py: nie znalazłem w index.html: {nazwa}")
    return s2

def kopia(src, v, d):
    url = f"{DOMENA}/{v}/"
    s = src
    s = zamien(s, r"<title>.*?</title>", f"<title>{d['title']}</title>", "title")
    s = zamien(s, r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{d["desc"]}">', "description")
    s = zamien(s, r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{d["og"]}">', "og:title")
    s = zamien(s, r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{d["desc"]}">', "og:description")
    s = zamien(s, r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{url}">', "og:url")
    s = zamien(s, r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{url}">', "canonical")
    s = zamien(s, r'<section class="view on" id="v-start">', '<section class="view" id="v-start">', "widok start")
    s = zamien(s, rf'<section class="view" id="v-{v}">', f'<section class="view on" id="v-{v}">', f"widok {v}")
    s = zamien(s, r'<a href="/" data-v="start" class="on">', '<a href="/" data-v="start">', "menu start")
    if v != "prywatnosc":
        s = zamien(s, rf'<a href="/{v}/" data-v="{v}">', f'<a href="/{v}/" data-v="{v}" class="on">', f"menu {v}")
    if v == "r4b4n":
        s = zamien(s, r"<body>", '<body class="g">', "body")
    return s.replace("<!DOCTYPE html>\n", "<!DOCTYPE html>\n" + UWAGA, 1)

def main():
    src = (ROOT / "index.html").read_text(encoding="utf-8")
    stare = []
    for v, d in ZAKLADKI.items():
        plik = ROOT / v / "index.html"
        nowe = kopia(src, v, d)
        if "--sprawdz" in sys.argv:
            if not plik.exists() or plik.read_text(encoding="utf-8") != nowe:
                stare.append(str(plik.relative_to(ROOT)))
        else:
            plik.parent.mkdir(exist_ok=True)
            plik.write_text(nowe, encoding="utf-8")
            print("zapisano", plik.relative_to(ROOT))
    if stare:
        sys.exit("Nieaktualne kopie zakładek: " + ", ".join(stare) + "\nUruchom: python3 tools/zakladki.py")

if __name__ == "__main__":
    main()

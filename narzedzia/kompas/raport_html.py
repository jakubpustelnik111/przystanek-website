#!/usr/bin/env python3
"""Składa raport HTML z pliku JSON z danymi i wnioskami.

Użycie:  python3 raport_html.py dane.json raport.html
Format JSON opisuje przyklad-raportu.json (marka, okres, tytuł, kpi, skrót, dzienne,
słupki, lejek, tabela, zalecenia, źródła, stopka). Szablon: szablon-raportu.html.
"""
import json, sys, pathlib, html

def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    dane = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
    szablon = (pathlib.Path(__file__).parent / "szablon-raportu.html").read_text(encoding="utf-8")
    tytul_strony = " – ".join(x for x in [dane.get("marka", {}).get("nazwa"), "raport strony", dane.get("okres", {}).get("etykieta")] if x)
    # JSON w <script type="application/json">: zabezpieczenie przed "</script>"
    js = json.dumps(dane, ensure_ascii=False).replace("</", "<\\/")
    out = szablon.replace("__TYTUL_STRONY__", html.escape(tytul_strony)).replace("__DANE__", js)
    pathlib.Path(sys.argv[2]).write_text(out, encoding="utf-8")
    print("zapisano", sys.argv[2], len(out), "bajtów")

if __name__ == "__main__":
    main()

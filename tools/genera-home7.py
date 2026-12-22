#!/usr/bin/env python3
"""Genera /home-7: la home-6 con il logo ufficiale 2026 e Oswald Medium per le etichette.

Va lanciato dopo tools/genera-home6.py: prende home-6/index.html e home-6/home-6.css
e ci applica le differenze, così la pagina di prova resta allineata alla home.

- logo ufficiale (assets/img/logo-fish-atelier.svg, oro; -chiaro.svg sullo scuro)
  nel caricamento, nell'header e nel footer, al posto dell'emblema col pesce;
- nella hero il nome grande è il logotipo ufficiale (FISH / ATELIER) e non più
  il testo in Instrument Serif;
- Oswald Medium 500, il carattere del payoff del logo, per menu, bottoni e
  etichette in maiuscolo. Titoli, corsivi e testi restano in Instrument Serif.
"""
import importlib.util
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
URL6 = "https://polite-narwhal-61a165.netlify.app/home-6/"
URL7 = "https://polite-narwhal-61a165.netlify.app/home-7/"

spec = importlib.util.spec_from_file_location("righe", RADICE / "tools" / "fonte" / "marchio-righe.py")
righe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(righe)

# viewBox delle due righe nel file originale (841.9 × 595.3): la S e la A sporgono di poco
RIGA_FISH = ("191 15 463 237", righe.FISH)
RIGA_ATELIER = ("44 223 754 232", righe.ATELIER)


def riga(nome, viewbox, forme):
    return (f'<span data-riga><svg class="t7-riga t7-riga--{nome}" viewBox="{viewbox}" '
            f'fill="currentColor" focusable="false">{forme}</svg>'
            f'<span class="t3-base" data-base></span></span>')


def sostituisci(testo, vecchio, nuovo, volte=1):
    trovate = testo.count(vecchio)
    if trovate != volte:
        raise SystemExit(f"atteso {volte}×, trovato {trovate}×: {vecchio[:80]}")
    return testo.replace(vecchio, nuovo)


pagina = (RADICE / "home-6" / "index.html").read_text()

# testa: niente indice (è una prova), canonico alla radice, css e preload nuovi
pagina = sostituisci(pagina, '<link rel="stylesheet" href="home-6.css">', '<link rel="stylesheet" href="home-7.css">')
pagina = sostituisci(pagina, '<link rel="preload" href="../assets/img/logo-fa.webp" as="image">',
                     '<meta name="robots" content="noindex">\n'
                     '  <link rel="preload" href="../assets/img/logo-fish-atelier.svg" as="image">\n'
                     '  <link rel="preload" href="../assets/fonts/oswald-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>')
pagina = pagina.replace(URL6, URL7)

# caricamento e header
DIM = 'width="754" height="553"'
pagina = sostituisci(pagina, '<img class="t3-loader-logo" data-loader-logo src="../assets/img/logo-fa.webp" alt="" width="361" height="488">',
                     f'<img class="t3-loader-logo" data-loader-logo src="../assets/img/logo-fish-atelier.svg" alt="" {DIM}>')
pagina = sostituisci(pagina, '<img class="logo-blu" src="../assets/img/logo-fa.webp" alt="" width="361" height="488">',
                     f'<img class="logo-blu" src="../assets/img/logo-fish-atelier.svg" alt="" {DIM}>')
pagina = sostituisci(pagina, '<img class="logo-chiaro" src="../assets/img/logo-fa-chiaro.webp" alt="" width="361" height="488">',
                     f'<img class="logo-chiaro" src="../assets/img/logo-fish-atelier-chiaro.svg" alt="" {DIM}>')

# hero: il logotipo al posto del testo
pagina = sostituisci(pagina,
                     '<span data-riga>FISH<span class="t3-base" data-base></span></span> <span data-riga>ATELIER<span class="t3-base" data-base></span></span>',
                     riga("fish", *RIGA_FISH) + " " + riga("atelier", *RIGA_ATELIER))
pagina = sostituisci(pagina, '<p class="t3-scritta" data-fluido-scritta', '<p class="t3-scritta t7-scritta" data-fluido-scritta')

# footer
pagina = sostituisci(pagina,
                     '<img class="t3-footer-logo" src="../assets/img/logo-fa-chiaro.webp" alt="Fish Atelier, Quality Seafood Experience, 1956" width="361" height="488" loading="lazy">',
                     f'<img class="t3-footer-logo" src="../assets/img/logo-fish-atelier-chiaro.svg" alt="Fish Atelier, l\'alta cucina in casa tua" {DIM} loading="lazy">')

pagina = pagina.replace('assets/img/logo-fa.webp"', 'assets/img/logo-fish-atelier.png"')  # JSON-LD, dopo le immagini
if "logo-fa" in pagina:
    raise SystemExit("è rimasto un riferimento al vecchio emblema")

(RADICE / "home-7").mkdir(exist_ok=True)
(RADICE / "home-7" / "index.html").write_text(pagina)

css = (RADICE / "home-6" / "home-6.css").read_text()
aggiunte = (RADICE / "tools" / "fonte" / "home-7-aggiunte.css").read_text()
(RADICE / "home-7" / "home-7.css").write_text(css + "\n" + aggiunte)
print("home-7 scritta")

#!/usr/bin/env python3
"""Genera /home-7: la home-6 con il logo ufficiale 2026 e Oswald Medium per le etichette.

Va lanciato dopo tools/genera-home6.py: prende home-6/index.html e home-6/home-6.css
e ci applica le differenze, così la pagina di prova resta allineata alla home.

- logo ufficiale (assets/img/logo-fish-atelier.svg, oro; -chiaro.svg sullo scuro)
  nel caricamento, nell'header e nel footer, al posto dell'emblema col pesce;
- Oswald Medium 500, il carattere del payoff del logo, per tutto ciò che è in
  maiuscolo: il nome nella hero, i titoli, il menu, i bottoni, le etichette.
  Corsivi e testi restano in Instrument Serif.
"""
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
URL6 = "https://polite-narwhal-61a165.netlify.app/home-6/"
URL7 = "https://polite-narwhal-61a165.netlify.app/home-7/"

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

# hero: il nome resta testo, cambia solo il carattere (classe t7-scritta)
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

# Dal 22/12 la home-7 è la pagina principale: alla radice, con i percorsi alla radice,
# l'indirizzo della home e indicizzabile (la copia su /home-7 resta fuori dall'indice).
URL_RADICE = URL7.replace("home-7/", "")
radice = (pagina.replace("../assets/", "assets/")
                .replace('href="home-7.css"', 'href="home-7/home-7.css"')
                .replace(URL7, URL_RADICE)
                .replace('<meta name="robots" content="noindex">\n  ', ''))
if "noindex" in radice or "../" in radice:
    raise SystemExit("la radice ha ancora noindex o percorsi relativi alla sottocartella")
(RADICE / "index.html").write_text(radice)

css = (RADICE / "home-6" / "home-6.css").read_text()
aggiunte = (RADICE / "tools" / "fonte" / "home-7-aggiunte.css").read_text()
(RADICE / "home-7" / "home-7.css").write_text(css + "\n" + aggiunte)
print("home-7 e radice scritte")

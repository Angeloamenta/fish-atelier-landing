# Landing Fish Atelier — v5 "Carta"

## Aprire la pagina
Doppio clic su `index.html`. In locale funziona tutto tranne l'invio del form, che funziona solo online. Netlify pubblica il sito dal repo GitHub a ogni push (`netlify.toml` copia solo `index.html`, `assets/` e `_headers`).

## Struttura
```
index.html                    generato da tools/genera-index.py
assets/css/style.css          token in :root (colore, scala, spazi, raggi, ombre, motion)
assets/css/incisioni.css      i disegni come maschere incorporate (generato)
assets/js/main.bundle.js      build di src/main.js
assets/img/pack-finestre*.webp il fronte della busta con le finestre trasparenti
assets/img/incisioni/         disegni degli ingredienti, colorati via CSS mask
assets/fonts/                 Instrument Serif tondo e corsivo — OFL
assets/img/foto/              foto approvate (paccheri, tagliolini) in due larghezze
assets/img/tratto/            gambero, polpo e gli altri disegni al tratto della fascia del footer, vettorializzati in SVG (tools/vettorializza-tratto.py)
src/main.js                   avvio, contatori, scheda prodotto, form
src/hero.js                   hero: giostra delle buste → busta 3D → versa nel piatto (GSAP + ScrollTrigger)
src/hero3d.js                 le buste in 3D (three.js): busta a cuscino, pellicola lucida, saldatura che si strappa
assets/img/hero/3d/           texture delle buste 3D (fronti, retro, normal map delle pieghe)
assets/js/texture-3d.js       le stesse texture come data URI (tools/texture-3d.py): servono per il doppio clic su index.html
assets/img/hero/              piatto vuoto/pieno, gamberi ritagliati (pezzo-0…5), gamberi nelle finestre della busta
tools/genera-index.py         le 17 referenze in una lista: si cambia lì e si rigenera
tools/genera-incisioni.py     rigenera incisioni.css se cambi o aggiungi un disegno
```

## Modificare
```
npm install
npm run build                  # ricompila main.bundle.js
python3 tools/genera-index.py  # rigenera index.html dalle referenze
```

## Dove intervenire
- **Foto:** la hero usa i paccheri, la tappa Piatto i tagliolini. Segnaposto rimasti (video) marcati con `<!-- SOSTITUIRE -->`.
- **Hero:** `src/hero.js`. Le fasi stanno nell'oggetto `T` (giostra, rotazione, strappo, versata, piatto pieno, firma); la durata in scroll è `window.innerHeight * 6`. Le buste della giostra e quella selezionata sono `GIOSTRA` e `GIOSTRA_SCELTA` in `tools/genera-index.py`. Con "riduci movimento" la hero diventa statica (fila di buste + piatto pronto).
- **Buste 3D:** le texture sono catture delle buste HTML (fronte di ogni referenza, fronte con i gamberi veri, retro). Se cambi un'immagine in `assets/img/hero/3d/` rilancia `python3 tools/texture-3d.py`; le pieghe della pellicola si rigenerano con `python3 tools/normal-busta.py`. Senza WebGL o con "riduci movimento" la hero torna statica.
- **Sezioni archiviate:** "Da dove parte il prezzo" (materia prima) e "Dal pack al piatto" sono nascoste con `MOSTRA_ARCHIVIO = False` in `tools/genera-index.py`. La versione completa precedente è sul branch `backup/v5-con-materia`.
- **Contatori:** attributo `data-conta` (e `data-conta-da` per partire da un altro numero).
- **Form:** Netlify Forms, nome `assaggi`. Campi: nome, azienda, email (obbligatori), messaggio (facoltativo), consenso privacy.

## Ricette e testi
- La sezione Ricette e i testi di materia, tappe, schede e prezzo vengono dal PED di dicembre. Le ricette sono di esempio: tempi e dosi da confermare.
- Le referenze che il PED non racconta hanno la scheda "da definire" finché non arrivano le schede tecniche.

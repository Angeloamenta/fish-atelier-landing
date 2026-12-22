"""Genera home-6/index.html: la home-4 del 17/12 con la busta 3D nella hero (src/pack3d.js), che durante il
sipario si calma e si gira di fronte; nella discesa l'acqua la trasforma dal basso nella busta 2D del banco.
Per il resto è la home-4: stessi dati, stessi testi (compreso il retro delle fustelle).

Da qui in giù la descrizione della home-4:
Genera home-4/index.html: home-3 rivista con il feedback del cliente del 10/12
(menu a sinistra e Contattaci a destra, niente macchia nella hero, sigillo Top Quality,
tracciabilità e sostenibilità, contatti di Comavicola senza modulo, testi dal profilo di marca).
Usa gli stessi dati della home (referenze, schede, ricette) leggendoli da genera-index.py,
così una referenza o una ricetta si cambia in un posto solo.
Pagina leggera: niente three.js, niente GSAP; il CSS è quello del sito più home-3/home-3.css."""
import html as H
import json
import pathlib
import re

RADICE = pathlib.Path(__file__).resolve().parent.parent
sorgente = (RADICE / "tools" / "genera-index.py").read_text()
dati = {}
exec(sorgente[: sorgente.index("MOSTRA_ARCHIVIO")], dati)  # solo dati e funzioni, non la pagina
NOVITA, IN_GAMMA, SCHEDE, RICETTE = dati["NOVITA"], dati["IN_GAMMA"], dati["SCHEDE"], dati["RICETTE"]
# Testi del retro delle fustelle (17/12) e referenze della lista del cliente non ancora sul sito:
# stanno in tools/retro-fustelle.json, così i dati della prima home (genera-index.py) restano com'erano.
FUSTELLE = json.loads((RADICE / "tools" / "retro-fustelle.json").read_text())
RETRO = FUSTELLE["retro"]
NUOVI = [(v["nome"], v["incisione"], v["tinta"]) for v in FUSTELLE["nuovi"]]
pack, ricette_menu = dati["pack"], dati["ricette_menu"]

HOME = (RADICE / "tools" / "fonte" / "home-originale.html").read_text()  # la prima home (ora su /home-1), fonte delle sezioni


def dalla_home(inizio, fine):
    """Un pezzo della home, da un commento-marcatore al successivo: così le sezioni restano identiche."""
    a = HOME.index(inizio)
    b = HOME.index(fine, a)
    return HOME[a:b].replace('href="#buyer"', 'href="#contatti"')


DIALOG = dalla_home('  <dialog class="scheda"', "  <!-- ============ LE RICETTE")
VALORI = dalla_home("  <!-- ============ VALORI", "  <!-- ============ BUYER")
VALORI = VALORI.replace('<h2 class="marchio valore-titolo" id="valore-title"><span class="marchio-grande">I valori</span><em class="marchio-piccolo">dell\'Atelier</em></h2>',
                        '<h2 class="t3-titolo" id="valore-title"><span>I valori</span> <em>dell\'Atelier</em></h2>')
assert 't3-titolo' in VALORI
VALORI = VALORI.replace("<p>Materia prima scelta, ricette da ristorante. Si sceglie prima di cucinare, si riconosce quando si serve.</p>",
                        "<p>Una selezione premium di specialità di mare, dal gambero rosso di Sicilia alle code di gambero, dal salmone al polpo.</p>")
VALORI = VALORI.replace("<p>Un'esperienza gastronomica curata, da portare in tavola con pochi e semplici passaggi.</p>",
                        "<p>Gamberi già sgusciati, polpo già cotto e preparati per risotto tolgono passaggi in cucina. Molte referenze sono pronte in pochi minuti, in padella o in forno.</p>")
assert "dal salmone al polpo" in VALORI and "in padella o in forno" in VALORI
# Le ricette (dal 22/12): sette idee dai testi del retro delle fustelle (tools/retro-fustelle.json),
# senza tempi (il retro li dà solo per alcune) e senza aggiungere nulla ai testi. Le foto sono state
# generate con Google Flow e stanno in assets/img/ricette/ (1000×1000, ritagliate tonde dal CSS).
# Ogni voce: immagine, nome (tondo), seconda parte (corsivo), racconto, referenza, persone (o ""), ingredienti, passaggi.
RICETTE = [
    ("img:paccheri-scoglio", "Paccheri", "allo scoglio",
     "Paccheri saltati nel sugo allo scoglio, con prezzemolo e un pizzico di peperoncino.",
     "Sugo allo scoglio", "",
     "Sugo allo scoglio Fish Atelier, 180 g di paccheri, prezzemolo, peperoncino a piacere.",
     ["Cuoci i paccheri e scolali al dente.",
      "Saltali nel sugo con poca acqua di cottura.",
      "Completa con prezzemolo tritato e, a piacere, un pizzico di peperoncino."]),
    ("img:linguine-vongole", "Linguine", "alle vongole",
     "Linguine mantecate nel sugo alle vongole, con prezzemolo e scorza di limone.",
     "Sugo alle vongole", "",
     "Sugo alle vongole Fish Atelier, 180 g di linguine, prezzemolo, ½ limone non trattato.",
     ["Cuoci le linguine al dente e mantecale nel sugo con un cucchiaio d'acqua di cottura.",
      "A fuoco spento unisci il prezzemolo e poca scorza di limone grattugiata."]),
    ("img:fregola-frutti-di-mare", "Fregola", "ai frutti di mare",
     "La fregola sarda ripassata nel sugo ai frutti di mare, con un filo d'olio a crudo.",
     "Sugo ai frutti di mare", "",
     "Sugo ai frutti di mare Fish Atelier, 160 g di fregola sarda, prezzemolo, olio extravergine d'oliva.",
     ["Cuoci la fregola e scolala al dente.",
      "Ripassala nel sugo con poca acqua di cottura.",
      "Servi con prezzemolo e un filo d'olio extravergine."]),
    ("img:branzino-cannellini", "Branzino", "su crema di cannellini",
     "I filetti con pomodorini e olive su una crema di cannellini e basilico.",
     "Filetti di branzino con pomodorini e olive", "",
     "Filetti di branzino con pomodorini e olive Fish Atelier, 160 g di cannellini, 4 foglie di basilico, olio, 2 cucchiai d'acqua.",
     ["Frulla i cannellini caldi con il basilico, l'olio e l'acqua.",
      "Stendi la crema nei piatti e adagia il branzino con i pomodorini e le olive."]),
    ("img:capesante-piselli", "Capesante", "su crema di piselli e limone",
     "Capesante scottate in padella su una crema di piselli con scorza di limone.",
     "Capesante sgusciate", "",
     "Capesante sgusciate Fish Atelier, 200 g di piselli, olio, scorza di limone.",
     ["Tampona le capesante scongelate e cuocile in padella ben calda con un filo d'olio, 2–3 minuti per lato, finché sono opache al centro.",
      "Frulla i piselli con olio e scorza di limone e servi le capesante sulla crema."]),
    ("img:spiedini-gamberi-lime", "Spiedini di gamberi", "alla piastra con lime",
     "Spiedini di gamberi sgusciati alla piastra, conditi con olio, lime e prezzemolo.",
     "Spiedini gamberi sgusciati Ecuador", "2 persone",
     "Spiedini gamberi sgusciati Ecuador Fish Atelier, 1 lime, 2 cucchiai d'olio, prezzemolo, sale.",
     ["Spennella gli spiedini scongelati con olio.",
      "Cuocili su piastra ben calda 2–3 minuti per lato, finché i gamberi sono opachi al centro.",
      "Condisci con olio, lime e prezzemolo."]),
    ("img:zuppa-crostoni", "Zuppa di pesce", "con crostoni all'aglio",
     "La zuppa servita in ciotola con pane rustico tostato e strofinato con l'aglio.",
     "Zuppa", "",
     "Zuppa Fish Atelier, 4 fette di pane rustico, 1 spicchio d'aglio, olio, prezzemolo.",
     ["Tosta il pane, strofinalo con l'aglio e condiscilo con un filo d'olio.",
      "Servi la zuppa in ciotole con i crostoni e prezzemolo fresco."]),
]


def sorgente_ricetta(sorgente):
    return f"assets/img/ricette/{sorgente[4:]}.webp"


def riga_ricetta(i, r):
    sorgente, nome, seconda, racconto, referenza, persone, ingredienti, passi = r
    voci = "\n".join(f"                  <li>{H.escape(x)}</li>" for x in passi)
    attiva = " is-attiva" if i == 0 else ""
    con = f"Con {referenza} Fish Atelier, per {persone}." if persone else f"Con {referenza} Fish Atelier."
    # senza tempi: al loro posto il numero della ricetta, nello stesso spazio
    return f"""          <li class="t3-ric{attiva}" data-ric="{i}">
            <button class="t3-ric-testa" type="button" aria-controls="t3-ric-{i}">
              <span class="t3-ric-minuti t6-ric-numero"><span>{i + 1:02d}</span></span>
              <span class="t3-ric-nome"><span class="t3-ric-tondo">{nome}</span> <em>{seconda}</em></span>
            </button>
            <div class="t3-ric-corpo" id="t3-ric-{i}"><div class="t3-ric-dentro">
              <img class="t3-ric-foto-mobile" src="{sorgente_ricetta(sorgente)}" alt="{H.escape(nome + ' ' + seconda)}" loading="lazy" decoding="async">
              <p>{H.escape(racconto)} {H.escape(con)}</p>
              <details class="menu-dettagli">
                <summary>Ingredienti e passaggi</summary>
                <p class="ricetta-ingredienti">{H.escape(ingredienti)}</p>
                <ol class="ricetta-passi">
{voci}
                </ol>
              </details>
            </div></div>
          </li>"""


RICETTE_BLOCCO = f"""  <!-- ============ LE RICETTE: su velluto, la foto a tutta altezza cambia con l'acqua ============ -->
  <section class="t3-ricette tema-scuro" id="ricette" aria-labelledby="ricette-title" data-ricette data-tema="scuro">
    <div class="t3-ricette-foto" aria-hidden="true" data-ricette-foto>
{chr(10).join(f'      <img class="t3-ricette-img{" is-attiva" if i == 0 else ""}" src="{sorgente_ricetta(r[0])}" alt="" loading="lazy" decoding="async" data-ricette-img>' for i, r in enumerate(RICETTE))}
    </div>
    <div class="t3-ricette-testo">
      <h2 class="t3-titolo" id="ricette-title"><span>Le ricette</span></h2>
      <p class="t3-ricette-lead">Sette piatti da preparare con le referenze Fish Atelier.</p>
      <ol class="t3-ric-lista" data-ric-lista>
{chr(10).join(riga_ricetta(i, r) for i, r in enumerate(RICETTE))}
      </ol>
    </div>
  </section>

"""

def scheda_voci(nome, incisione, tinta, gruppo, formati):
    """Le voci della scheda prodotto, prese dalla card della home (solo i dati veri),
    più il box del retro della fustella (modalità di cottura o di consumo, o idea ricetta).
    Dove c'è il retro, la vecchia riga "In padella 5–8 minuti" (dal post sui gamberi) si toglie:
    vale l'indicazione della busta."""
    card = dati["scheda"](0, nome, incisione, tinta, gruppo, formati)
    voci = re.search(r'<dl class="scheda-voci">.*?</dl>', card, re.S).group(0)
    retro = RETRO.get(nome)
    if retro:
        voci = re.sub(r"\n\s*<div><dt>In padella</dt><dd>[^<]*</dd></div>", "", voci)
        riga = f"<div><dt>{H.escape(retro['titolo'])}</dt><dd>{H.escape(retro['testo'])}</dd></div>"
        voci = voci.replace("<div><dt>Conservazione</dt>", riga + "\n                <div><dt>Conservazione</dt>", 1)
    return voci


def prodotto(nome, incisione, tinta, gruppo, formati=()):
    # "nuovo": referenze aggiunte il 17/12 dalla lista del cliente, senza stato finché non si sa se sono novità
    stato = {"novita": "Novità", "gamma": "Già in gamma"}.get(gruppo, "")
    return f"""          <li class="t3-prodotto" data-prodotto style="--tinta:{tinta}">
            <article class="referenza-card t3-prodotto-card">
              {pack(nome, incisione, tinta, " busta--card")}
              <h3 class="referenza-nome t3-prodotto-nome">{nome}</h3>
              {f'<p class="referenza-stato referenza-stato--{gruppo}">{stato}</p>' if stato else ""}
              <details class="referenza-scheda" data-scheda>
                <summary>Scheda prodotto</summary>
                {scheda_voci(nome, incisione, tinta, gruppo, list(formati))}
              </details>
            </article>
          </li>"""


_HERO = "Gamberi sgusciati"   # la busta della hero: apre il banco, così l'effetto "nel banco" la posa al suo posto
_PRIMA = [v for v in IN_GAMMA if v[0] == _HERO]
PRODOTTI = "\n".join([prodotto(n, i, t, "gamma", f) for n, i, t, f in _PRIMA]
                     + [prodotto(n, i, t, "novita") for n, i, t in NOVITA]
                     + [prodotto(n, i, t, "gamma", f) for n, i, t, f in IN_GAMMA if n != _HERO]
                     + [prodotto(n, i, t, "nuovo") for n, i, t in NUOVI])

URL = "https://polite-narwhal-61a165.netlify.app/home-6/"
TITOLO = "Piatti di mare surgelati premium | Fish Atelier"
DESCRIZIONE = ("Fish Atelier, il marchio premium di Comavicola: gamberi, salmone, polpo e preparazioni di mare "
               "surgelate per la grande distribuzione. Gamma, ricette e contatti.")
assert 140 <= len(DESCRIZIONE) <= 160, len(DESCRIZIONE)


FAQ = [
    ("A chi si rivolge Fish Atelier?",
     "Alla grande distribuzione: Fish Atelier offre alle insegne un assortimento di fascia premium per il banco "
     "ittico surgelato. A casa, le stesse referenze servono per un piatto di tutti i giorni come per una cena speciale."),
    ("Che cosa comprende la gamma?",
     "Gamberi, dal gambero rosso di Sicilia ai gamberi sgusciati, anche impanati e in spiedini; calamari, seppie, "
     "polpo, cozze e capesante; filetti di branzino e merluzzo, fette di salmone; insalate di mare, preparati per "
     "risotto, sughi pronti e una zuppa."),
    ("Quanto tempo serve per prepararli?",
     "Dipende dalla referenza: le indicazioni sono sul retro di ogni busta e nella sua scheda prodotto. Gamberi, "
     "calamari e capesante in padella o alla piastra vogliono da 3 a 8 minuti; gli impanati e la capasanta gratinata "
     "10–15 minuti in forno a 200 °C; tentacoli di polpo e seppie circa mezz'ora."),
    ("Quali formati sono disponibili?",
     "Le referenze già in gamma vanno dalla busta da 400 g all'astuccio da 2 kg delle code di gambero. "
     "Per i formati delle altre referenze contattateci."),
    ("Come si conservano?",
     "In congelatore a −18 °C, fino alla data indicata sulla confezione."),
    ("Chi distribuisce Fish Atelier?",
     "Comavicola, fondata a Milano nel 1956 e specializzata nella selezione, nell'importazione e nella "
     "distribuzione di prodotti ittici surgelati. Dalla sede operativa di Limito di Pioltello coordina "
     "lavorazione, conservazione e logistica."),
]
faq_html = "\n".join(f'''        <details class="t3-faq-voce" name="domande"{" open" if k == 0 else ""}>
          <summary><span class="t3-faq-n">{k + 1:02d}</span><h3>{q}</h3><span class="t3-faq-segno" aria-hidden="true"></span></summary>
          <div class="t3-faq-risposta"><p>{a}</p></div>
        </details>''' for k, (q, a) in enumerate(FAQ))

schema = [
    {"@context": "https://schema.org", "@type": "Brand", "name": "Fish Atelier",
     "slogan": "Solo i prodotti del mare di alta qualità, sulla tua tavola.",
     "logo": URL.replace("home-6/", "assets/img/logo-fa.webp")},
    {"@context": "https://schema.org", "@type": "WebPage", "name": TITOLO, "url": URL, "description": DESCRIZIONE,
     "inLanguage": "it-IT"},
    {"@context": "https://schema.org", "@type": "ItemList", "name": "La gamma Fish Atelier",
     "itemListElement": [{"@type": "ListItem", "position": i + 1,
                          "item": {"@type": "Product", "name": n, "brand": {"@type": "Brand", "name": "Fish Atelier"},
                                   "category": "Prodotti ittici surgelati"}}
                         for i, n in enumerate([v[0] for v in NOVITA] + [v[0] for v in IN_GAMMA] + [v[0] for v in NUOVI])]},
    {"@context": "https://schema.org", "@type": "FAQPage",
     "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]},
]
schema_html = "\n".join(f'  <script type="application/ld+json">{json.dumps(s, ensure_ascii=False)}</script>' for s in schema)

page = f'''<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{TITOLO}</title>
  <meta name="description" content="{DESCRIZIONE}">
  <link rel="canonical" href="{URL.replace('home-6/', '')}">  <!-- dal 17/12 la stessa pagina è la home: canonico alla radice -->
  <meta property="og:type" content="website">
  <meta property="og:title" content="{TITOLO}">
  <meta property="og:description" content="{DESCRIZIONE}">
  <meta property="og:image" content="{URL.replace("home-6/", "assets/img/hero/oblo-piena-1200.webp")}">
  <meta name="theme-color" content="#EFEEDE">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='15' fill='%2300314F'/%3E%3Ccircle cx='16' cy='16' r='9' fill='none' stroke='%23C8B482' stroke-width='2'/%3E%3C/svg%3E">
  <script>
    // il loader: la pagina parte dall'alto e non scorre finché il marchio non è al suo posto (al massimo 5 s)
    document.documentElement.classList.add('js', 'is-caricando');
    if ('scrollRestoration' in history && !location.hash) {{ history.scrollRestoration = 'manual'; scrollTo(0, 0); }}
    setTimeout(function () {{ document.documentElement.classList.remove('is-caricando'); }}, 5000);
  </script>
  <link rel="preload" href="../assets/fonts/instrument-serif-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../assets/fonts/instrument-serif-latin-400-italic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../assets/img/logo-fa.webp" as="image">
  <link rel="preload" href="../assets/img/hero/3d/scelta-fronte.webp" as="image">
  <link rel="preload" href="../assets/img/sigillo-top-quality.webp" as="image">
  <link rel="stylesheet" href="../assets/css/style.css">
  <link rel="stylesheet" href="../assets/css/incisioni.css">
  <link rel="stylesheet" href="home-6.css">
{schema_html}
</head>
<body id="top">
<!-- il loader: il marchio grande al centro, poi va al suo posto nell'header -->
<div class="t3-loader" data-loader aria-hidden="true"><img class="t3-loader-logo" data-loader-logo src="../assets/img/logo-fa.webp" alt="" width="361" height="488"></div>
<a class="skip-link" href="#contenuto">Vai al contenuto</a>

<header class="site-header" data-header>
  <nav class="main-nav main-nav--sx" aria-label="Sezioni">
    <ul>
      <li><a href="#gamma">Prodotti</a></li>
      <li><a href="#atelier">L'Atelier</a></li>
      <li><a href="#ricette">Ricette</a></li>
      <li><a href="#tracciabilita">Tracciabilità</a></li>
      <li><a href="#domande">Domande</a></li>
    </ul>
  </nav>
  <a class="logo" href="#top" aria-label="Fish Atelier, torna all'inizio">
    <img class="logo-blu" src="../assets/img/logo-fa.webp" alt="" width="361" height="488">
    <img class="logo-chiaro" src="../assets/img/logo-fa-chiaro.webp" alt="" width="361" height="488">
  </a>
  <div class="header-dx">
    <a class="btn btn--pieno" href="#contatti">Contattaci</a>
  </div>
</header>

<main id="contenuto">

  <!-- ============ HERO: il nome grande, la busta al centro, il testo a sinistra, il sigillo Top Quality a destra.
       L'effetto si sceglie con ?effetto=banco | ricetta | sipario (con ?proposte compare il selettore) ============ -->
  <div class="t4-hero-corsa">
  <section class="t3-hero t4-hero" data-fluido data-effetto="sipario" aria-labelledby="t3-h1">
    <div class="t4-sipario-fondo" aria-hidden="true"></div>
    <img class="t3-aneto t3-aneto--sx" src="../assets/img/hero/aneto.webp" width="215" height="251" alt="" aria-hidden="true" decoding="async">
    <img class="t3-aneto t3-aneto--dx" src="../assets/img/hero/aneto.webp" width="215" height="251" alt="" aria-hidden="true" decoding="async">
    <p class="t3-scritta" data-fluido-scritta aria-hidden="true"><span data-riga>FISH<span class="t3-base" data-base></span></span> <span data-riga>ATELIER<span class="t3-base" data-base></span></span></p>
    <div class="t3-busta-box" data-busta-box>
      <div class="t4-pezzi" aria-hidden="true">
      <span class="t4-pezzo t4-pezzo--davanti" style="--x:-0.8;--y:-0.36;--d:1.4;--r:-18deg;--s:0.34;--i:0"><img src="../assets/img/hero/pezzo-3.webp" alt="" width="256" height="256" decoding="async"></span>
      <span class="t4-pezzo" style="--x:-0.6;--y:0.52;--d:0.9;--r:24deg;--s:0.3;--i:1"><img src="../assets/img/hero/pezzo-0.webp" alt="" width="256" height="256" decoding="async"></span>
      <span class="t4-pezzo t4-pezzo--davanti" style="--x:-0.46;--y:0.76;--d:1.6;--r:-30deg;--s:0.24;--i:2"><img src="../assets/img/hero/pezzo-1.webp" alt="" width="256" height="256" decoding="async"></span>
      <span class="t4-pezzo t4-pezzo--davanti" style="--x:0.98;--y:-0.42;--d:1.2;--r:16deg;--s:0.32;--i:3"><img src="../assets/img/hero/pezzo-4.webp" alt="" width="256" height="256" decoding="async"></span>
      <span class="t4-pezzo" style="--x:1.1;--y:0.3;--d:0.8;--r:-12deg;--s:0.28;--i:4"><img src="../assets/img/hero/pezzo-2.webp" alt="" width="256" height="256" decoding="async"></span>
      <span class="t4-pezzo t4-pezzo--davanti" style="--x:0.62;--y:0.86;--d:1.5;--r:36deg;--s:0.26;--i:5"><img src="../assets/img/hero/pezzo-5.webp" alt="" width="256" height="256" decoding="async"></span>
      <span class="t4-pezzo" style="--x:0.08;--y:-0.86;--d:0.6;--r:12deg;--s:0.18;--i:6"><img src="../assets/img/hero/pezzo-1.webp" alt="" width="256" height="256" decoding="async"></span>
      </div>
      <img class="t3-busta" data-fluido-busta src="../assets/img/hero/3d/scelta-fronte.webp" width="768" height="868" alt="Busta di gamberi sgusciati Fish Atelier, con il prodotto visibile dalle finestre" fetchpriority="high">
      <div class="t6-pack3d" data-pack3d aria-hidden="true"></div>
    </div>
    <a class="t4-ricetta-link" href="#ricette" data-hint-effetto="ricetta">Paccheri, gamberi e datterino: la ricetta di questa busta</a>
    <div class="wrap t3-hero-piede">
      <div class="t3-hero-testo">
        <h1 class="t3-h1" id="t3-h1"><span class="visually-hidden">Fish Atelier: </span><span class="t3-h1-tondo">Piatti di mare surgelati premium</span> <em class="t3-h1-corsivo">Il mare, scelto con cura.</em></h1>
        <p class="t3-hero-lead">Gamberi, salmone, polpo e preparazioni di mare, in formati pensati per un piatto di tutti i giorni come per una cena speciale.</p>
        <a class="btn btn--pieno t3-hero-cta" href="#contatti">Contattaci</a>
      </div>
      <div class="t4-sigillo">
        <svg class="t4-sigillo-anello" viewBox="0 0 200 200" aria-hidden="true">
          <defs><path id="t4-giro-sigillo" d="M100,8 a92,92 0 1,1 -0.01,0"/></defs>
          <circle class="t4-sigillo-filo" cx="100" cy="100" r="82"/>
          <text><textPath href="#t4-giro-sigillo" startOffset="0" textLength="570">Solo prodotti del mare di alta qualità · Quality Seafood Experience ·</textPath></text>
        </svg>
        <img src="../assets/img/sigillo-top-quality.webp" width="482" height="447" alt="Top Quality: il sigillo stampato sulle buste Fish Atelier" decoding="async">
      </div>
    </div>
  </section>
  </div>

  <!-- ============ I PRODOTTI: lo scaffale. La sezione resta ferma e lo scroll fa sfilare le buste sul banco ============ -->
  <section class="t3-scaffale tema-scuro" id="gamma" aria-labelledby="t3-scaffale-titolo" data-scaffale data-tema="scuro">
    <div class="t3-scaffale-fissa">
      <div class="wrap t3-scaffale-testa">
        <div data-testata-prodotti>
          <p class="t4-sopratitolo">Quality Seafood <span class="t4-a-capo">Experience</span></p>
          <h2 class="t3-titolo" id="t3-scaffale-titolo"><span>I prodotti</span> <em>dell'Atelier</em></h2>
        </div>
        <p>Dal gambero rosso di Sicilia agli spiedini di gamberi, da calamari, seppie e capesante al salmone e al polpo, fino a insalate di mare, sughi pronti e zuppa. Scorrete il banco con le frecce o trascinatelo: ogni busta ha la sua scheda, con le indicazioni di cottura.</p>
      </div>
      <ul class="t3-scaffale-fila" data-scaffale-fila aria-label="Le referenze">
{PRODOTTI}
      </ul>
      <div class="t3-banco" aria-hidden="true"><div class="t3-banco-tratto" data-banco></div></div>
      <div class="t3-scaffale-avanzamento" aria-hidden="true"><span data-scaffale-barra></span></div>
      <div class="t3-scaffale-comandi">
        <button class="t3-freccia" type="button" data-scaffale-passo="-1" aria-label="Prodotti precedenti"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button>
        <button class="t3-freccia" type="button" data-scaffale-passo="1" aria-label="Prodotti successivi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
      </div>
    </div>
  </section>

{DIALOG}
  <!-- ============ L'ATELIER: cos'è la linea, in tre tempi; la foto cambia con l'acqua mentre si scorre e risponde al cursore ============ -->
  <section class="t3-atelier" id="atelier" aria-labelledby="t3-atelier-titolo" data-piatto-scena>
    <div class="t3-atelier-fissa">
      <div class="wrap t3-atelier-griglia">
        <div class="t3-atelier-testo">
          <h2 class="t3-titolo" id="t3-atelier-titolo"><span>L'Atelier</span> <em>piatti di mare surgelati premium</em></h2>
          <p class="t3-lead">Fish Atelier è il marchio di Comavicola per i prodotti ittici surgelati di fascia premium nella grande distribuzione. La qualità della materia prima, la tracciabilità e la semplicità di preparazione guidano le scelte della gamma.</p>
          <ol class="t3-pilastri">
            <li class="t3-pilastro is-attiva" data-fase>
              <h3 class="t3-pilastro-nome">Materia prima</h3>
              <div class="t3-pilastro-corpo"><p>Il gambero rosso di Sicilia è una delle referenze distintive. Accanto ci sono gamberi interi, code di gambero, gamberi sgusciati, fette di salmone e polpo tagliato cotto.</p></div>
            </li>
            <li class="t3-pilastro" data-fase>
              <h3 class="t3-pilastro-nome">Ricetta</h3>
              <div class="t3-pilastro-corpo"><p>Le singole specialità lasciano spazio alla creatività; insalate di mare e preparati per risotto riducono i tempi di preparazione.</p></div>
            </li>
            <li class="t3-pilastro" data-fase>
              <h3 class="t3-pilastro-nome">Nel piatto</h3>
              <div class="t3-pilastro-corpo"><p>Formati diversi per la cena per due o per un piatto da condividere. Condimento e impiattamento li sceglie chi cucina.</p></div>
            </li>
          </ol>
        </div>
        <span class="t3-atelier-segno" data-atelier-segno aria-hidden="true"></span>
        <div class="t3-atelier-palco" data-atelier-palco>
        <div class="t3-atelier-oblo" aria-hidden="true">
          <svg class="t3-atelier-anello" viewBox="0 0 200 200" data-anello-atelier>
            <defs><path id="t3-giro-atelier" d="M100,193 a93,93 0 1,1 0.01,0"/></defs>
            <circle class="t3-atelier-bordo" cx="100" cy="100" r="85"/>
            <text><textPath href="#t3-giro-atelier" startOffset="50%" text-anchor="middle" class="is-attiva" data-anello-voce>Materia prima</textPath></text>
            <text><textPath href="#t3-giro-atelier" startOffset="83.333%" text-anchor="middle" data-anello-voce>Ricetta</textPath></text>
            <text><textPath href="#t3-giro-atelier" startOffset="16.667%" text-anchor="middle" data-anello-voce>Nel piatto</textPath></text>
          </svg>
        <figure class="t3-atelier-foto" data-piatto aria-hidden="true">
          <img class="is-attiva" src="../assets/img/foto/atelier-materia-prima.webp" width="1200" height="1200" alt="" loading="lazy" decoding="async" data-piatto-img>
          <img src="../assets/img/foto/atelier-ricetta.webp" width="1200" height="1200" alt="" loading="lazy" decoding="async" data-piatto-img>
          <img src="../assets/img/foto/atelier-nel-piatto.webp" width="1200" height="1200" alt="" loading="lazy" decoding="async" data-piatto-img>
        </figure>
        </div>
        </div>
      </div>
    </div>
  </section>

{VALORI}{RICETTE_BLOCCO}  <!-- ============ LE DOMANDE: le obiezioni del buyer ============ -->
  <section class="t3-faq" id="domande" aria-labelledby="t3-faq-titolo">
    <div class="wrap t3-faq-griglia">
      <div class="t3-faq-testa">
        <h2 class="t3-titolo" id="t3-faq-titolo"><span>Domande</span> <em>frequenti</em></h2>
        <p class="t3-lead">Gamma, preparazione, conservazione e distribuzione. Per tutto il resto, contattateci.</p>
        <a class="btn btn--pieno t3-btn" href="#contatti">Contattaci</a>
      </div>
      <div class="t3-faq-lista" data-faq>
{faq_html}
      </div>
    </div>
  </section>

  <!-- ============ TRACCIABILITÀ E SOSTENIBILITÀ: dal profilo di marca; i dettagli arriveranno dal reparto qualità ============ -->
  <section class="t3-sost t4-tracc tema-scuro" id="tracciabilita" aria-labelledby="tracc-title" data-tema="scuro">
    <div class="wrap t4-tracc-griglia">
      <div class="t4-tracc-testa">
        <h2 class="t3-titolo" id="tracc-title"><span>Tracciabilità</span> <em>e sostenibilità</em></h2>
        <p class="t3-lead">La conoscenza dell'origine delle materie prime e la tracciabilità lungo la filiera orientano le scelte di approvvigionamento di Fish Atelier.</p>
      </div>
      <ol class="t4-tracc-lista">
        <li><h3>Origine</h3><p>Comavicola, fondata a Milano nel 1956, si è specializzata nella selezione e nell'importazione di prodotti ittici surgelati: sceglie le materie prime conoscendone la provenienza.</p></li>
        <li><h3>Lavorazione e logistica</h3><p>Dalla sede operativa di Limito di Pioltello, Comavicola coordina lavorazione, conservazione e logistica.</p></li>
        <li><h3>Catena del freddo</h3><p>Fish Atelier nasce dalla competenza di Comavicola nella gestione della catena del freddo. A casa, le buste si conservano a −18 °C.</p></li>
      </ol>
    </div>
    <div class="t3-striscia" aria-hidden="true"><div class="t3-striscia-tratto"></div></div>
  </section>

  <!-- ============ CONTATTI: i dati di Comavicola, senza modulo ============ -->
  <section class="t4-contatti" id="contatti" aria-labelledby="contatti-title">
    <div class="wrap t4-contatti-griglia">
      <div>
        <h2 class="t3-titolo" id="contatti-title"><span>Contattaci</span> <em>per gamma, formati e listino</em></h2>
        <p class="t3-lead">Fish Atelier è distribuito da Comavicola. Per informazioni sulla gamma, sui formati e sulle novità, chiamate o scrivete alla sede operativa.</p>
      </div>
      <dl class="t4-contatti-dati">
        <div><dt>Telefono</dt><dd><a href="tel:+390292687501">+39 02 9268 7501</a></dd></div>
        <div><dt>Email</dt><dd><a href="mailto:comavicola@comavicola.com">comavicola@comavicola.com</a></dd></div>
        <div><dt>Sede operativa</dt><dd>Via Tina Anselmi 1/A<br>20096 Limito di Pioltello (MI)</dd></div>
        <div><dt>Sede legale</dt><dd>Via G.B. Piranesi 6, 20137 Milano<br><a href="tel:+3902733902">+39 02 733902</a></dd></div>
      </dl>
    </div>
  </section>

</main>

<footer class="t3-footer tema-scuro" data-tema="scuro">
  <div class="wrap t3-footer-riga">
    <img class="t3-footer-logo" src="../assets/img/logo-fa-chiaro.webp" alt="Fish Atelier, Quality Seafood Experience, 1956" width="361" height="488" loading="lazy">
    <p>Comavicola Commerciale Avicola S.p.A. · Via G.B. Piranesi 6, 20137 Milano · P. IVA 00813270154</p>
    <p><a href="#">Privacy e cookie</a></p>
  </div>
  <p class="wrap t4-distribuito">Distribuito da Comavicola</p>
</footer>

<script src="../assets/js/home6.bundle.js" defer></script>
</body>
</html>
'''

# le risorse della home stanno una cartella sopra
page = re.sub(r'(src|srcset)="assets/', r'\1="../assets/', page)
page = page.replace(', assets/img/', ', ../assets/img/')
cartella = RADICE / "home-6"
cartella.mkdir(exist_ok=True)
(cartella / "index.html").write_text(page)

# Dal 22/12 la pagina principale è la home-7 (tools/genera-home7.py). La home-6, che era alla
# radice dal 17/12, resta su /home-6 e in copia su /home-old, fuori dall'indice.
vecchia = (page.replace(URL, URL.replace("home-6/", "home-old/"))
               .replace('href="home-6.css"', 'href="../home-6/home-6.css"')
               .replace('<link rel="canonical"', '<meta name="robots" content="noindex">\n  <link rel="canonical"', 1))
(RADICE / "home-old").mkdir(exist_ok=True)
(RADICE / "home-old" / "index.html").write_text(vecchia)
testo = re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", " ", page.split("<main")[1].split("</main>")[0], flags=re.S)
print("parole nel main:", len(testo.split()))

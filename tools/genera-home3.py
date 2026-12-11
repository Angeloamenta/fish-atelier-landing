"""Genera home-3/index.html: la landing Fish Atelier riscritta per conversione e SEO.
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
pack, ricette_menu = dati["pack"], dati["ricette_menu"]

HOME = (RADICE / "tools" / "fonte" / "home-originale.html").read_text()  # la prima home (ora su /home-1), fonte delle sezioni


def dalla_home(inizio, fine):
    """Un pezzo della home, da un commento-marcatore al successivo: così le sezioni restano identiche."""
    a = HOME.index(inizio)
    b = HOME.index(fine, a)
    return HOME[a:b].replace('href="#buyer"', 'href="#richiesta"')


DIALOG = dalla_home('  <dialog class="scheda"', "  <!-- ============ LE RICETTE")
VALORI = dalla_home("  <!-- ============ VALORI", "  <!-- ============ BUYER")
VALORI = VALORI.replace('<h2 class="marchio valore-titolo" id="valore-title"><span class="marchio-grande">I valori</span><em class="marchio-piccolo">dell\'Atelier</em></h2>',
                        '<h2 class="t3-titolo" id="valore-title"><span>I valori</span> <em>dell\'Atelier</em></h2>')
assert 't3-titolo' in VALORI
RICETTE_TITOLI = dati["RICETTE_TITOLI"]


def sorgente_ricetta(sorgente):
    if sorgente.startswith("img:"):
        return f"assets/img/ricette/{sorgente[4:]}.webp"
    nome = sorgente.split(":")[1]
    return {"tagliolini": "assets/img/foto/tagliolini-1400.webp", "paccheri": "assets/img/foto/paccheri-1856.webp"}[nome]


def riga_ricetta(i, r):
    sorgente, rubrica, titolo, tempo, persone, referenza, ingredienti, passi = r
    nome, seconda, racconto = RICETTE_TITOLI[titolo]
    voci = "\n".join(f"                  <li>{H.escape(x)}</li>" for x in passi)
    attiva = " is-attiva" if i == 0 else ""
    return f"""          <li class="t3-ric{attiva}" data-ric="{i}">
            <button class="t3-ric-testa" type="button" aria-controls="t3-ric-{i}">
              <span class="t3-ric-minuti"><span>{tempo.replace(" min", "")}</span>min</span>
              <span class="t3-ric-nome"><span class="t3-ric-tondo">{nome}</span> <em>{seconda}</em></span>
            </button>
            <div class="t3-ric-corpo" id="t3-ric-{i}"><div class="t3-ric-dentro">
              <img class="t3-ric-foto-mobile" src="{sorgente_ricetta(sorgente)}" alt="" loading="lazy" decoding="async">
              <p>{racconto} Con {referenza}, per {persone}.</p>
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
      <p class="t3-ricette-lead">Sei piatti con le nostre referenze, quasi tutti sotto i dieci minuti: la cucina di un ristorante di pesce, a casa.</p>
      <ol class="t3-ric-lista" data-ric-lista>
{chr(10).join(riga_ricetta(i, r) for i, r in enumerate(RICETTE))}
      </ol>
    </div>
  </section>

"""

def scheda_voci(nome, incisione, tinta, gruppo, formati):
    """Le voci della scheda prodotto, prese dalla card della home (solo i dati veri)."""
    card = dati["scheda"](0, nome, incisione, tinta, gruppo, formati)
    return re.search(r'<dl class="scheda-voci">.*?</dl>', card, re.S).group(0)


def prodotto(nome, incisione, tinta, gruppo, formati=()):
    stato = "Novità" if gruppo == "novita" else "Già in gamma"
    return f"""          <li class="t3-prodotto" data-prodotto style="--tinta:{tinta}">
            <article class="referenza-card t3-prodotto-card">
              {pack(nome, incisione, tinta, " busta--card")}
              <h3 class="referenza-nome t3-prodotto-nome">{nome}</h3>
              <p class="referenza-stato referenza-stato--{gruppo}">{stato}</p>
              <details class="referenza-scheda" data-scheda>
                <summary>Scheda prodotto</summary>
                {scheda_voci(nome, incisione, tinta, gruppo, list(formati))}
              </details>
            </article>
          </li>"""


PRODOTTI = "\n".join([prodotto(n, i, t, "novita") for n, i, t in NOVITA] + [prodotto(n, i, t, "gamma", f) for n, i, t, f in IN_GAMMA])

URL = "https://polite-narwhal-61a165.netlify.app/home-3/"
TITOLO = "Piatti di mare surgelati premium | Fish Atelier"
DESCRIZIONE = ("Piatti di mare surgelati premium Fish Atelier: materia prima selezionata, ricette da ristorante "
               "e un piatto pronto in pochi minuti. Richiedete la campionatura.")
assert 150 <= len(DESCRIZIONE) <= 160, len(DESCRIZIONE)


FAQ = [
    ("A chi si rivolge Fish Atelier?",
     "Alle insegne della distribuzione, alle catene e alla ristorazione che vogliono ampliare la fascia premium "
     "del banco surgelati. Al consumatore finale offre un'esperienza gastronomica curata, da portare in tavola "
     "con pochi e semplici passaggi."),
    ("Che cosa distingue un piatto di mare surgelato premium?",
     "Tre cose che si vedono: la materia prima scelta con rigore, una ricetta pensata da chi lavora in cucina e il "
     "risultato nel piatto. La qualità si riconosce prima della cottura, nel colore e nella struttura del prodotto, "
     "e dopo, quando si serve."),
    ("Come si preparano i prodotti?",
     "Direttamente da surgelati, senza scongelare. I gamberi sono pronti in padella in 5–8 minuti; le ricette "
     "dell'Atelier stanno quasi tutte sotto i dieci minuti, con pochi ingredienti freschi da aggiungere."),
    ("Quali formati sono disponibili?",
     "Le referenze già in gamma vanno dalla busta da 400 g all'astuccio da 2 kg delle code di gambero. "
     "I formati delle otto novità sono nel listino: chiedetelo insieme alla campionatura."),
    ("Come si conservano?",
     "In congelatore a −18 °C, fino alla data indicata sulla confezione. Il lotto stampato sul retro collega "
     "ogni busta alla sua materia prima."),
    ("Come richiedo una campionatura o il listino?",
     "Compilate il modulo qui sotto con il nome dell'azienda e cosa vi interessa: campionatura delle novità, "
     "listino o incontro con il commerciale. Vi risponde direttamente il referente commerciale."),
]
faq_html = "\n".join(f'''        <details class="t3-faq-voce" name="domande"{" open" if k == 0 else ""}>
          <summary><span class="t3-faq-n">{k + 1:02d}</span><h3>{q}</h3><span class="t3-faq-segno" aria-hidden="true"></span></summary>
          <div class="t3-faq-risposta"><p>{a}</p></div>
        </details>''' for k, (q, a) in enumerate(FAQ))

schema = [
    {"@context": "https://schema.org", "@type": "Brand", "name": "Fish Atelier",
     "slogan": "Solo i prodotti del mare di alta qualità, sulla tua tavola.",
     "logo": URL.replace("home-3/", "assets/img/logo-fa.webp")},
    {"@context": "https://schema.org", "@type": "WebPage", "name": TITOLO, "url": URL, "description": DESCRIZIONE,
     "inLanguage": "it-IT"},
    {"@context": "https://schema.org", "@type": "ItemList", "name": "La gamma Fish Atelier",
     "itemListElement": [{"@type": "ListItem", "position": i + 1,
                          "item": {"@type": "Product", "name": n, "brand": {"@type": "Brand", "name": "Fish Atelier"},
                                   "category": "Prodotti ittici surgelati"}}
                         for i, n in enumerate([v[0] for v in NOVITA] + [v[0] for v in IN_GAMMA])]},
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
  <link rel="canonical" href="{URL}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{TITOLO}">
  <meta property="og:description" content="{DESCRIZIONE}">
  <meta property="og:image" content="{URL.replace("home-3/", "assets/img/hero/oblo-piena-1200.webp")}">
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
  <link rel="stylesheet" href="../assets/css/style.css">
  <link rel="stylesheet" href="../assets/css/incisioni.css">
  <link rel="stylesheet" href="home-3.css">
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
      <li><a href="#ricette">Ricette</a></li>
    </ul>
  </nav>
  <a class="logo" href="#top" aria-label="Fish Atelier, torna all'inizio">
    <img class="logo-blu" src="../assets/img/logo-fa.webp" alt="" width="361" height="488">
    <img class="logo-chiaro" src="../assets/img/logo-fa-chiaro.webp" alt="" width="361" height="488">
  </a>
  <div class="header-dx">
    <nav class="main-nav main-nav--dx" aria-label="Altre sezioni">
      <ul>
        <li><a href="#atelier">L'Atelier</a></li>
        <li><a href="#domande">Domande</a></li>
      </ul>
    </nav>
    <a class="btn btn--pieno" href="#richiesta">Contattaci</a>
  </div>
</header>

<main id="contenuto">

  <!-- ============ HERO: la busta al centro, il nome grande dietro; il cursore scopre il piatto pronto ============ -->
  <section class="t3-hero" data-fluido aria-labelledby="t3-h1">
    <img class="t3-aneto t3-aneto--sx" src="../assets/img/hero/aneto.webp" width="215" height="251" alt="" aria-hidden="true" decoding="async">
    <img class="t3-aneto t3-aneto--dx" src="../assets/img/hero/aneto.webp" width="215" height="251" alt="" aria-hidden="true" decoding="async">
    <p class="t3-scritta" data-fluido-scritta aria-hidden="true"><span data-riga>FISH<span class="t3-base" data-base></span></span> <span data-riga>ATELIER<span class="t3-base" data-base></span></span></p>
    <div class="t3-busta-box">
      <img class="t3-busta" data-fluido-busta src="../assets/img/hero/3d/scelta-fronte.webp" width="768" height="868" alt="Busta di gamberi sgusciati Fish Atelier: piatti di mare surgelati premium con il prodotto visibile dalle finestre" fetchpriority="high">
    </div>
    <p class="t3-hint" data-fluido-hint aria-hidden="true"><span class="t3-hint-mouse">Passate il cursore sulla busta: ecco il piatto</span><span class="t3-hint-tocco">Toccate la busta: ecco il piatto</span></p>
    <div class="wrap t3-hero-piede">
      <div class="t3-hero-testo">
        <h1 class="t3-h1" id="t3-h1"><span class="visually-hidden">Fish Atelier: </span><span class="t3-h1-tondo">Piatti di mare surgelati premium</span> <em class="t3-h1-corsivo">da ristorante, in pochi minuti</em></h1>
        <p class="t3-hero-lead">Materia prima selezionata e ricette pensate da chi lavora in cucina: dalla busta alla padella, un piatto da ristorante con pochi passaggi.</p>
        <a class="btn btn--pieno t3-hero-cta" href="#richiesta">Contattaci</a>
      </div>
      <a class="t3-hero-oblo" href="#gamma" aria-label="Quality Seafood Experience, dal 1956: scoprite i prodotti">
        <svg class="t3-hero-anello" viewBox="0 0 200 200" aria-hidden="true">
          <defs>
            <path id="t3-arco-su" d="M12,100 A88,88 0 0,1 188,100"/>
            <path id="t3-arco-giu" d="M5,100 A95,95 0 0,0 195,100"/>
          </defs>
          <circle cx="100" cy="100" r="83" class="t3-hero-anello-filo"/>
          <text><textPath href="#t3-arco-su" startOffset="50%" text-anchor="middle">Quality Seafood Experience</textPath></text>
          <text><textPath href="#t3-arco-giu" startOffset="50%" text-anchor="middle">dal 1956</textPath></text>
        </svg>
        <img src="../assets/img/hero/finestra-gamberi.webp" width="720" height="433" alt="" loading="eager" decoding="async">
      </a>
    </div>
  </section>

  <!-- ============ I PRODOTTI: lo scaffale. La sezione resta ferma e lo scroll fa sfilare le buste sul banco ============ -->
  <section class="t3-scaffale tema-scuro" id="gamma" aria-labelledby="t3-scaffale-titolo" data-scaffale data-tema="scuro">
    <div class="t3-scaffale-fissa">
      <div class="wrap t3-scaffale-testa">
        <h2 class="t3-titolo" id="t3-scaffale-titolo"><span>I prodotti</span> <em>dell'Atelier</em></h2>
        <p>Diciassette piatti di mare surgelati premium, otto nuovi. Scorrete il banco con le frecce, oppure trascinatelo: ogni busta ha la sua scheda.</p>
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
          <p class="t3-lead">Fish Atelier è una linea di piatti di mare surgelati premium: diciassette referenze, otto nuove, tra gamberi, polpo, secondi, sughi e zuppe. Nasce per chi vuole portare in tavola il mare con un risultato da ristorante.</p>
          <ol class="t3-pilastri">
            <li class="t3-pilastro is-attiva" data-fase>
              <h3 class="t3-pilastro-nome">Materia prima</h3>
              <div class="t3-pilastro-corpo"><p>Selezione rigorosa dei prodotti del mare: la qualità si vede già prima della cottura, nel colore e nella struttura.</p></div>
            </li>
            <li class="t3-pilastro" data-fase>
              <h3 class="t3-pilastro-nome">Ricetta</h3>
              <div class="t3-pilastro-corpo"><p>Ogni referenza ha la sua ricetta: pochi ingredienti e abbinamenti da ristorante di pesce.</p></div>
            </li>
            <li class="t3-pilastro" data-fase>
              <h3 class="t3-pilastro-nome">Nel piatto</h3>
              <div class="t3-pilastro-corpo"><p>Dal freezer alla padella, senza scongelare: un piatto curato, in tavola con pochi e semplici passaggi.</p></div>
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
          <img class="is-attiva" src="../assets/img/hero/finestra-gamberi.webp" width="720" height="433" alt="" loading="lazy" decoding="async" data-piatto-img>
          <img src="../assets/img/foto/paccheri-1100.webp" width="1100" height="1365" alt="" loading="lazy" decoding="async" data-piatto-img>
          <img src="../assets/img/hero/oblo-piena-1200.webp" width="1200" height="1200" alt="" loading="lazy" decoding="async" data-piatto-img>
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
        <p class="t3-lead">Le risposte che cercano più spesso insegne e ristorazione sui nostri piatti di mare surgelati. Per tutto il resto, scriveteci.</p>
        <a class="btn btn--pieno t3-btn" href="#richiesta">Contattaci</a>
      </div>
      <div class="t3-faq-lista" data-faq>
{faq_html}
      </div>
    </div>
  </section>

  <!-- ============ RISPETTO PER IL MARE: la striscia dei prodotti disegnati che scorre ============ -->
  <section class="t3-sost tema-scuro" id="sostenibilita" aria-labelledby="sost-title" data-tema="scuro">
    <div class="wrap t3-sost-testo">
      <h2 class="t3-titolo t3-sost-titolo" id="sost-title"><span>Rispetto</span> <em>per il mare</em></h2>
      <p>Selezione rigorosa delle materie prime, rispetto per il mare e cura di chi lavora ogni prodotto con competenza.</p>
    </div>
    <div class="t3-striscia" aria-hidden="true"><div class="t3-striscia-tratto"></div></div>
  </section>

  <!-- ============ L'AZIONE: la richiesta ============ -->
  <section class="buyer tema-scuro" id="richiesta" aria-labelledby="buyer-title" data-tema="scuro">
    <div class="wrap buyer-grid">
      <div class="buyer-testo">
        <h2 class="t3-titolo" id="buyer-title"><span>Contattaci</span> <em>per assaggiare le novità</em></h2>
        <p class="buyer-lead">Diteci chi siete e cosa vi serve: una campionatura delle otto novità, il listino con i formati o un incontro con il commerciale. Vi risponde direttamente il referente.</p>
        <dl class="fiera">
          <div><dt>Referente</dt><dd>Nome Cognome<br><a href="mailto:commerciale@example.com">commerciale@example.com</a><br><a href="tel:+390000000000">+39 000 000 0000</a></dd></div>
        </dl>
        <a class="profilo" href="#" download>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14"/></svg>
          <span><strong>Brand profile Fish Atelier</strong><span>Posizionamento, gamma, formati e novità. PDF, 2 pagine</span></span>
        </a>
      </div>

      <form class="modulo" name="campionatura" method="POST" action="/home-3/?grazie=1#richiesta" data-netlify="true" netlify-honeypot="bot-field">
        <input type="hidden" name="form-name" value="campionatura">
        <p class="campo-trappola" aria-hidden="true"><label>Non compilare questo campo <input name="bot-field" tabindex="-1" autocomplete="off"></label></p>
        <div class="modulo-griglia">
          <div class="campo">
            <label for="f-nome">Nome e cognome</label>
            <input id="f-nome" name="nome" type="text" autocomplete="name" required>
          </div>
          <div class="campo">
            <label for="f-azienda">Azienda</label>
            <input id="f-azienda" name="azienda" type="text" autocomplete="organization" required>
          </div>
        </div>
        <div class="campo">
          <label for="f-email">Email</label>
          <input id="f-email" name="email" type="email" autocomplete="email" required>
        </div>
        <div class="campo">
          <label for="f-richiesta">Cosa vi interessa</label>
          <select id="f-richiesta" name="richiesta">
            <option>Campionatura delle novità</option>
            <option>Listino e formati</option>
            <option>Incontro con il commerciale</option>
          </select>
        </div>
        <div class="modulo-piede">
          <label class="spunta" for="f-privacy"><input type="checkbox" name="privacy" id="f-privacy" required><span>Ho letto l'<a href="#">informativa privacy</a></span></label>
          <button class="btn btn--chiaro" type="submit">Invia la richiesta</button>
        </div>
        <p class="modulo-esito" role="status" data-grazie hidden>Richiesta inviata. Il referente commerciale vi ricontatta al più presto.</p>
      </form>
    </div>
  </section>

</main>

<footer class="t3-footer tema-scuro" data-tema="scuro">
  <div class="wrap t3-footer-riga">
    <img class="t3-footer-logo" src="../assets/img/logo-fa-chiaro.webp" alt="Fish Atelier, Quality Seafood Experience, 1956" width="361" height="488" loading="lazy">
    <p>Ragione sociale S.p.A., via Indirizzo 00, 00000 Città (XX). P. IVA 00000000000</p>
    <p><a href="#">Privacy e cookie</a></p>
  </div>
</footer>

<script src="../assets/js/home3.bundle.js" defer></script>
</body>
</html>
'''

# le risorse della home stanno una cartella sopra
page = re.sub(r'(src|srcset)="assets/', r'\1="../assets/', page)
page = page.replace(', assets/img/', ', ../assets/img/')
cartella = RADICE / "home-3"
cartella.mkdir(exist_ok=True)
(cartella / "index.html").write_text(page)
testo = re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", " ", page.split("<main")[1].split("</main>")[0], flags=re.S)
print("parole nel main:", len(testo.split()))

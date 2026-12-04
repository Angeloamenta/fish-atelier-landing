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

URL = "https://polite-narwhal-61a165.netlify.app/home-3/"
TITOLO = "Piatti di mare surgelati premium | Fish Atelier"
DESCRIZIONE = ("Piatti di mare surgelati premium Fish Atelier: materia prima selezionata, ricette da ristorante "
               "e un piatto pronto in pochi minuti. Richiedete la campionatura.")
assert 150 <= len(DESCRIZIONE) <= 160, len(DESCRIZIONE)


def pezzo(indice, nome, incisione, tinta):
    attivo = " is-attivo" if indice == 0 else ""
    return f'''          <li class="t3-pezzo{attivo}" data-vetrina-pezzo style="--tinta:{tinta}">
            <div class="referenza-scena">
              <span class="referenza-oblo" aria-hidden="true"></span>
              <span class="referenza-incisione inc inc-{incisione}" aria-hidden="true"></span>
              {pack(nome, incisione, tinta, " busta--card")}
            </div>
            <h3 class="t3-pezzo-nome">{nome}</h3>
          </li>'''


def nome_vetrina(indice, nome):
    attivo = " is-attivo" if indice == 0 else ""
    return f'''          <li><button class="t3-nome{attivo}" type="button" data-vetrina-nome="{indice}">{nome}</button></li>'''


def in_gamma(nome, incisione, tinta, formati):
    testi = SCHEDE.get(nome)
    nota = f'<p class="t3-listino-nota">{H.escape(testi[0])}</p>' if testi else ""
    return f'''        <li class="t3-listino-voce" data-segui>
          <template data-segui-busta>{pack(nome, incisione, tinta, " busta--card")}</template>
          <div><h3 class="t3-listino-nome">{nome}</h3>{nota}</div>
          <p class="t3-listino-formati">{", ".join(formati)}</p>
        </li>'''


# tre ricette, quelle con le foto migliori e le referenze già in gamma
SCELTE = {"Tagliolini al Gambero Rosso di Sicilia", "Paccheri, gamberi e datterino", "Polpo su crema di patate"}
ricette = ricette_menu([r for r in RICETTE if r[2] in SCELTE])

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
faq_html = "\n".join(f'''        <details class="t3-faq-voce">
          <summary><h3>{q}</h3></summary>
          <p>{a}</p>
        </details>''' for q, a in FAQ)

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
  <script>document.documentElement.classList.add('js', 'is-caricando');</script>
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
      <li><a href="#novita">Le novità</a></li>
      <li><a href="#ricette">Le ricette</a></li>
    </ul>
  </nav>
  <a class="logo" href="#top" aria-label="Fish Atelier, torna all'inizio">
    <img class="logo-blu" src="../assets/img/logo-fa.webp" alt="" width="361" height="488">
    <img class="logo-chiaro" src="../assets/img/logo-fa-chiaro.webp" alt="" width="361" height="488">
  </a>
  <div class="header-dx">
    <nav class="main-nav main-nav--dx" aria-label="Altre sezioni">
      <ul>
        <li><a href="#qualita">Qualità</a></li>
        <li><a href="#domande">Domande</a></li>
      </ul>
    </nav>
    <a class="btn btn--pieno" href="#richiesta"><span>Richiedi<span class="cta-coda"> la campionatura</span></span></a>
  </div>
</header>

<main id="contenuto">

  <!-- ============ HERO: la busta al centro, il nome grande dietro; il cursore scopre il piatto pronto ============ -->
  <section class="t3-hero" data-fluido aria-labelledby="t3-h1">
    <p class="t3-scritta" data-fluido-scritta aria-hidden="true"><span data-riga>FISH<span class="t3-base" data-base></span></span> <span data-riga>ATELIER<span class="t3-base" data-base></span></span></p>
    <div class="t3-busta-box">
      <img class="t3-busta" data-fluido-busta src="../assets/img/hero/3d/scelta-fronte.webp" width="768" height="868" alt="Busta di gamberi sgusciati Fish Atelier: piatti di mare surgelati premium con il prodotto visibile dalle finestre" fetchpriority="high">
    </div>
    <p class="t3-hint" data-fluido-hint aria-hidden="true"><span class="t3-hint-mouse">Passate il cursore sulla busta: ecco il piatto</span><span class="t3-hint-tocco">Toccate la busta: ecco il piatto</span></p>
    <div class="wrap t3-hero-piede">
      <div class="t3-hero-testo">
        <h1 class="t3-h1" id="t3-h1"><span class="t3-h1-tondo">Piatti di mare surgelati premium</span> <em class="t3-h1-corsivo">da ristorante, in pochi minuti</em></h1>
        <p class="t3-hero-lead">Materia prima selezionata e ricette pensate da chi lavora in cucina: dalla busta alla padella, un piatto da ristorante con pochi passaggi.</p>
      </div>
      <div class="t3-hero-azioni">
        <a class="btn btn--pieno t3-btn" href="#richiesta">Richiedi la campionatura delle novità</a>
        <p class="t3-fiducia">Quality Seafood Experience dal 1956, una linea di Comavicola. <a class="t3-link" href="#novita">Le otto novità</a></p>
      </div>
    </div>
  </section>

  <!-- ============ LE NOVITÀ: subito dopo la hero, in primo piano. Lo scroll le fa passare una alla volta ============ -->
  <section class="t3-vetrina" id="novita" aria-labelledby="t3-vetrina-titolo" data-vetrina>
    <div class="t3-vetrina-fissa">
      <div class="wrap t3-vetrina-griglia">
        <ul class="t3-vetrina-palco" aria-label="Le otto novità">
{chr(10).join(pezzo(k, *v) for k, v in enumerate(NOVITA))}
        </ul>
        <div class="t3-vetrina-testo">
          <h2 class="marchio t3-vetrina-titolo" id="t3-vetrina-titolo"><span class="marchio-grande">Le novità</span><em class="marchio-piccolo">dell'Atelier</em></h2>
          <p class="t3-vetrina-lead">Otto piatti di mare surgelati nuovi: secondi, sughi e una zuppa, ognuno con la sua materia prima e la sua ricetta.</p>
          <ol class="t3-vetrina-nomi" aria-label="Scegli una novità">
{chr(10).join(nome_vetrina(k, v[0]) for k, v in enumerate(NOVITA))}
          </ol>
          <a class="btn btn--pieno t3-btn" href="#richiesta">Richiedi la campionatura delle novità</a>
        </div>
      </div>
    </div>
  </section>

  <!-- ============ GIÀ IN GAMMA ============ -->
  <section class="t3-gamma" id="gamma" aria-labelledby="t3-gamma-titolo">
    <div class="wrap t3-due t3-testa">
      <h2 class="h2" id="t3-gamma-titolo">Già in gamma: nove piatti di mare surgelati</h2>
      <div class="t3-testo"><p>Dai gamberi al polpo, le referenze che la distribuzione conosce già, con i loro formati. Le <a href="../#gamma">schede prodotto complete della gamma</a> raccontano per ognuna materia prima, ricetta e piatto.</p></div>
    </div>
    <div class="wrap t3-listino">
      <ul class="t3-listino-lista">
{chr(10).join(in_gamma(n, i, t, f) for n, i, t, f in IN_GAMMA)}
      </ul>
    </div>
    <div class="t3-segui" data-segui-mostra aria-hidden="true"></div>
  </section>

  <!-- ============ LA STAMPA: la prova sociale vera, dopo i prodotti ============ -->
  <section class="t3-stampa" aria-label="Dicono di noi">
    <figure class="wrap t3-stampa-figura">
      <blockquote class="t3-citazione"><p>«Una nuova espressione del pesce surgelato.»</p></blockquote>
      <figcaption><span class="t3-testata">Surgelati Magazine</span> presenta Fish Atelier come un'occasione per differenziare l'offerta e ampliare la fascia premium del banco surgelati.</figcaption>
    </figure>
  </section>

  <!-- ============ IL PROBLEMA ============ -->
  <section class="t3-problema" aria-labelledby="t3-problema-titolo">
    <div class="wrap t3-problema-griglia">
      <figure class="t3-piatto" data-piatto aria-hidden="true">
        <img class="t3-piatto-vuoto" src="../assets/img/hero/oblo-vuota-760.webp" srcset="../assets/img/hero/oblo-vuota-760.webp 760w, ../assets/img/hero/oblo-vuota-1200.webp 1200w" sizes="(min-width: 861px) 38vw, 80vw" width="760" height="760" alt="" loading="lazy" decoding="async">
        <img class="t3-piatto-pieno" src="../assets/img/hero/oblo-piena-760.webp" srcset="../assets/img/hero/oblo-piena-760.webp 760w, ../assets/img/hero/oblo-piena-1200.webp 1200w" sizes="(min-width: 861px) 38vw, 80vw" width="760" height="760" alt="" loading="lazy" decoding="async">
      </figure>
      <div class="t3-problema-testo">
      <h2 class="h2" id="t3-problema-titolo">Il banco surgelati ha una fascia premium ancora da riempire</h2>
      <div class="t3-testo">
        <p>Chi compra pesce surgelato oggi cerca due cose insieme: la praticità di tutti i giorni e, sempre più spesso, un piatto che sappia di ristorante. Per le occasioni speciali, per una cena curata, per chi ha poco tempo ma non vuole rinunciare al gusto.</p>
        <p>Gran parte dell'assortimento però parla solo di prezzo. Al buyer serve una proposta che si faccia scegliere per quello che c'è nella busta e per come arriva nel piatto.</p>
      </div>
      </div>
    </div>
  </section>

  <!-- ============ LA SOLUZIONE: impaginata come il menù dell'Atelier ============ -->
  <section class="t3-menu" aria-labelledby="t3-menu-titolo">
    <div class="wrap">
      <div class="t3-menu-carta">
        <h2 class="marchio t3-menu-titolo" id="t3-menu-titolo"><span class="marchio-grande">Il menù</span><em class="marchio-piccolo">dell'Atelier</em></h2>
        <ol class="t3-portate">
          <li><h3><span>Materia prima</span> <em>scelta con rigore</em></h3><p>Gambero rosso di Sicilia, polpo morbido al taglio, salmone dalla struttura compatta: la selezione parte dal mare e si vede già prima della cottura.</p></li>
          <li><h3><span>Ricetta</span> <em>da chi lavora in cucina</em></h3><p>Pochi ingredienti e una cottura pensata come al ristorante: i tagliolini al limone, i paccheri con il datterino, il polpo su crema di patate.</p></li>
          <li><h3><span>Nel piatto</span> <em>un risultato da ristorante</em></h3><p>Dalla busta alla padella, senza scongelare. In pochi minuti il piatto è in tavola, curato come quello di un ristorante di pesce.</p></li>
        </ol>
        <a class="btn btn--pieno t3-btn" href="#richiesta">Richiedi la campionatura delle novità</a>
      </div>
    </div>
  </section>

  <!-- ============ LE RICETTE ============ -->
  <section class="ricette t3-ricette" id="ricette" aria-labelledby="ricette-title">
    <div class="wrap sezione-testa">
      <h2 class="marchio" id="ricette-title"><span class="marchio-grande">Le ricette</span><em class="marchio-piccolo">dell'Atelier</em></h2>
      <p>Tre piatti, tutti sotto i quindici minuti, con le referenze della gamma. Le altre sono tra <a href="../#ricette">tutte le ricette dell'Atelier</a>.</p>
    </div>
{ricette}
  </section>

  <!-- ============ LA FIDUCIA: qualità e tracciabilità ============ -->
  <section class="t3-qualita tema-scuro" id="qualita" aria-labelledby="t3-qualita-titolo" data-tema="scuro">
    <div class="wrap t3-due">
      <div>
        <h2 class="h2" id="t3-qualita-titolo">Qualità che si può verificare, dal mare alla busta</h2>
        <p class="t3-qualita-lead">Selezione rigorosa delle materie prime, rispetto per il mare e cura di chi lavora ogni prodotto con competenza. Per ogni referenza sappiamo dire da dove arriva e come ritrovarla.</p>
        <a class="btn btn--chiaro t3-btn" href="#richiesta">Richiedi la campionatura delle novità</a>
      </div>
      <div class="t3-qualita-destra">
      <img class="t3-retro" src="../assets/img/hero/3d/retro.webp" width="768" height="868" alt="Il retro della busta Fish Atelier: peso netto, minuti in padella e conservazione" loading="lazy" decoding="async">
      <dl class="t3-qualita-dati">
        <div><dt>Origine</dt><dd>Zona di pesca o di allevamento indicata in busta per ogni referenza.</dd></div>
        <div><dt>Lavorazione</dt><dd>Il prodotto viene pulito, cucinato e surgelato; in padella si cuoce senza scongelare.</dd></div>
        <div><dt>Lotto</dt><dd>Il lotto sul retro collega ogni confezione alla sua materia prima.</dd></div>
        <div><dt>Conservazione</dt><dd>In congelatore a −18 °C.</dd></div>
      </dl>
      </div>
    </div>
  </section>

  <!-- ============ LE DOMANDE: le obiezioni del buyer ============ -->
  <section class="t3-faq" id="domande" aria-labelledby="t3-faq-titolo">
    <div class="wrap t3-due">
      <h2 class="h2" id="t3-faq-titolo">Domande sui piatti di mare surgelati Fish Atelier</h2>
      <div class="t3-faq-lista">
{faq_html}
      </div>
    </div>
  </section>

  <!-- ============ L'AZIONE: la richiesta ============ -->
  <section class="buyer tema-scuro" id="richiesta" aria-labelledby="buyer-title" data-tema="scuro">
    <div class="wrap buyer-grid">
      <div class="buyer-testo">
        <h2 class="h2" id="buyer-title">Assaggiate le novità prima dello scaffale</h2>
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

<footer class="site-footer tema-scuro" data-tema="scuro">
  <div class="fascia" aria-hidden="true"></div>
  <div class="wrap footer-grid">
    <img class="footer-badge" src="../assets/img/logo-fa-chiaro.webp" alt="Fish Atelier, Quality Seafood Experience, 1956" width="361" height="488" loading="lazy">
    <p class="footer-claim">Solo i prodotti del mare di alta qualità, sulla tua tavola.</p>
    <ul class="footer-link">
      <li><a href="../">La landing completa</a></li>
      <li><a href="#">Instagram</a></li>
      <li><a href="#">Privacy e cookie</a></li>
    </ul>
  </div>
  <div class="wrap footer-legale"><p>Prodotto da Ragione sociale S.p.A., via Indirizzo 00, 00000 Città (XX), P. IVA 00000000000</p></div>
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

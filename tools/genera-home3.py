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

HOME = (RADICE / "index.html").read_text()


def dalla_home(inizio, fine):
    """Un pezzo della home, da un commento-marcatore al successivo: così le sezioni restano identiche."""
    a = HOME.index(inizio)
    b = HOME.index(fine, a)
    return HOME[a:b].replace('href="#buyer"', 'href="#richiesta"')


GAMMA = dalla_home("  <!-- ============ LA GAMMA ============ -->", "  <!-- ============ LE RICETTE")
GAMMA = GAMMA.replace(
    "<p>Diciassette referenze, otto nuove. Per ognuna: da dove viene la materia prima, come è fatta la ricetta, cosa arriva nel piatto.</p>",
    "<p>Diciassette piatti di mare surgelati premium, otto nuovi. Per ognuno: da dove viene la materia prima, come è fatta la ricetta, cosa arriva nel piatto.</p>")
SOST = dalla_home("  <!-- ============ SOSTENIBILITÀ ============ -->", "  <!-- ============ VALORI")
VALORI = dalla_home("  <!-- ============ VALORI", "  <!-- ============ BUYER")
RICETTE_HOME = dalla_home("  <!-- ============ LE RICETTE", "  <!-- ============ TRACCIABILITÀ")
ANELLO = """<div class="t3-menu-colonna">
        <svg class="t3-anello" data-anello viewBox="0 0 200 200" aria-hidden="true"><defs><path id="t3-cerchio" d="M100,100 m-92,0 a92,92 0 1,1 184,0 a92,92 0 1,1 -184,0"/></defs><text><textPath href="#t3-cerchio" textLength="574">Le ricette dell'Atelier — Quality Seafood Experience — dal 1956 —</textPath></text></svg>
      <div class="menu-oblo" aria-hidden="true">"""
assert RICETTE_HOME.count('<div class="menu-oblo" aria-hidden="true">') == 1
RICETTE_HOME = RICETTE_HOME.replace('<div class="menu-oblo" aria-hidden="true">', ANELLO)
RICETTE_HOME = RICETTE_HOME.replace("      </div>\n      <ol class=\"menu-lista\">", "      </div>\n      </div>\n      <ol class=\"menu-lista\">")
assert RICETTE_HOME.count('</div>\n      </div>\n      <ol class="menu-lista">') == 1

# tracciabilità: la rotta dal mare alla busta, una linea d'onda che si disegna scorrendo
TRACC = """  <!-- ============ TRACCIABILITÀ: la rotta dal mare alla busta ============ -->
  <section class="tracc t3-rotta" id="tracciabilita" aria-labelledby="tracc-title" data-rotta>
    <div class="wrap sezione-testa">
      <h2 class="marchio" id="tracc-title"><span class="marchio-grande">Dal mare</span><em class="marchio-piccolo">alla busta</em></h2>
      <p>Per ogni referenza: da dove arriva la materia prima, dove viene lavorata e come ritrovarla dal lotto stampato sulla busta.</p>
    </div>
    <div class="wrap t3-rotta-corpo">
      <svg class="t3-rotta-onda" viewBox="0 0 1200 160" preserveAspectRatio="none" aria-hidden="true"><path data-rotta-linea pathLength="1" d="M0,90 C100,20 200,20 300,80 S500,150 600,80 S800,10 900,80 S1100,150 1200,70"/></svg>
      <ol class="t3-rotta-tappe">
        <li class="t3-tappa"><span class="t3-tappa-oblo"><span class="inc inc-pesce"></span></span><h3 class="t3-tappa-titolo">Origine</h3><p>Zona di pesca o di allevamento, indicata in busta per ogni referenza.</p></li>
        <li class="t3-tappa"><span class="t3-tappa-oblo"><span class="inc inc-gambero"></span></span><h3 class="t3-tappa-titolo">Lavorazione</h3><p>Dove il prodotto viene pulito, cucinato e surgelato.</p></li>
        <li class="t3-tappa"><span class="t3-tappa-oblo t3-tappa-oblo--busta"><img src="../assets/img/hero/3d/retro.webp" alt="" width="768" height="868" loading="lazy" decoding="async"></span><h3 class="t3-tappa-titolo">Lotto in busta</h3><p>Il lotto sul retro collega ogni confezione alla sua materia prima.</p></li>
      </ol>
    </div>
  </section>

"""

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
        <li><a href="#tracciabilita">Tracciabilità</a></li>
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
        <h1 class="t3-h1" id="t3-h1"><span class="t3-h1-marchio">Fish Atelier</span> <span class="t3-h1-tondo">Piatti di mare surgelati premium</span> <em class="t3-h1-corsivo">da ristorante, in pochi minuti</em></h1>
        <p class="t3-hero-lead">Materia prima selezionata e ricette pensate da chi lavora in cucina: dalla busta alla padella, un piatto da ristorante con pochi passaggi.</p>
      </div>
      <div class="t3-hero-azioni">
        <a class="btn btn--pieno t3-btn" href="#richiesta">Richiedi la campionatura delle novità</a>
        <p class="t3-fiducia">Quality Seafood Experience dal 1956, una linea di Comavicola. <a class="t3-link" href="#gamma">I prodotti</a></p>
      </div>
    </div>
  </section>

{GAMMA}  <!-- ============ LA STAMPA: la prova sociale vera, dopo i prodotti ============ -->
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
      <a class="btn btn--pieno t3-btn t3-problema-cta" href="#richiesta">Richiedi la campionatura delle novità</a>
      </div>
    </div>
  </section>

{VALORI}{RICETTE_HOME}{TRACC}{SOST}  <!-- ============ LE DOMANDE: le obiezioni del buyer ============ -->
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

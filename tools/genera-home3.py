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
pack, ricetta = dati["pack"], dati["ricetta"]

URL = "https://polite-narwhal-61a165.netlify.app/home-3/"
TITOLO = "Piatti di mare surgelati premium | Fish Atelier"
DESCRIZIONE = ("Piatti di mare surgelati premium Fish Atelier: materia prima selezionata, ricette da ristorante "
               "e un piatto pronto in pochi minuti. Richiedete la campionatura.")
assert 150 <= len(DESCRIZIONE) <= 160, len(DESCRIZIONE)


def novita(nome, incisione, tinta):
    return f'''        <li class="t3-ref">
          {pack(nome, incisione, tinta, " busta--card")}
          <h3 class="t3-ref-nome">{nome}</h3>
          <p class="t3-ref-stato">Novità</p>
        </li>'''


def in_gamma(nome, formati):
    testi = SCHEDE.get(nome)
    nota = f'<p class="t3-listino-nota">{H.escape(testi[0])}</p>' if testi else ""
    return f'''        <li class="t3-listino-voce">
          <div><h3 class="t3-listino-nome">{nome}</h3>{nota}</div>
          <p class="t3-listino-formati">{", ".join(formati)}</p>
        </li>'''


# tre ricette, quelle con le foto migliori e le referenze già in gamma
SCELTE = {"Tagliolini al Gambero Rosso di Sicilia", "Paccheri, gamberi e datterino", "Polpo su crema di patate"}
ricette = "\n".join(ricetta(*r) for r in RICETTE if r[2] in SCELTE)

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
  <link rel="preload" href="../assets/fonts/instrument-serif-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../assets/fonts/instrument-serif-latin-400-italic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../assets/img/hero/oblo-piena-760.webp" as="image" imagesrcset="../assets/img/hero/oblo-piena-760.webp 760w, ../assets/img/hero/oblo-piena-1200.webp 1200w" imagesizes="(min-width: 861px) 40vw, 80vw">
  <link rel="stylesheet" href="../assets/css/style.css">
  <link rel="stylesheet" href="../assets/css/incisioni.css">
  <link rel="stylesheet" href="home-3.css">
{schema_html}
</head>
<body id="top">
<a class="skip-link" href="#contenuto">Vai al contenuto</a>

<header class="site-header" data-header>
  <nav class="main-nav main-nav--sx" aria-label="Sezioni">
    <ul>
      <li><a href="#gamma">La gamma</a></li>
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

  <!-- ============ HERO: cosa è, per chi, cosa fare. La busta vera davanti al piatto che diventa ============ -->
  <section class="t3-hero" aria-labelledby="t3-h1">
    <div class="wrap t3-hero-grid">
      <div class="t3-hero-testo">
        <h1 class="t3-h1" id="t3-h1"><span class="t3-h1-tondo">Piatti di mare surgelati premium</span> <em class="t3-h1-corsivo">da ristorante, in pochi minuti</em></h1>
        <p class="t3-hero-lead">Fish Atelier porta in tavola piatti di mare surgelati premium: materia prima selezionata, ricette pensate da chi lavora in cucina e un risultato da ristorante con pochi passaggi. Per le insegne che vogliono una fascia premium vera nel banco surgelati.</p>
        <div class="t3-hero-azioni">
          <a class="btn btn--pieno t3-btn" href="#richiesta">Richiedi la campionatura delle novità</a>
          <a class="t3-link" href="#gamma">Le 17 referenze</a>
        </div>
        <p class="t3-fiducia"><img src="../assets/img/logo-fa.webp" alt="" width="361" height="488" class="t3-fiducia-badge" loading="lazy"><span>Quality Seafood Experience dal 1956.<br>Una linea di Comavicola.</span></p>
      </div>
      <div class="t3-hero-scena">
        <div class="t3-oblo">
          <img src="../assets/img/hero/oblo-piena-760.webp" srcset="../assets/img/hero/oblo-piena-760.webp 760w, ../assets/img/hero/oblo-piena-1200.webp 1200w" sizes="(min-width: 861px) 40vw, 80vw" width="760" height="760" alt="Paccheri con gamberi sgusciati e pomodorino datterino, un piatto di mare surgelato premium Fish Atelier" fetchpriority="high">
        </div>
        <img class="t3-busta" src="../assets/img/hero/3d/scelta-fronte.webp" width="768" height="868" alt="Busta di gamberi sgusciati Fish Atelier con le finestre trasparenti sul prodotto">
      </div>
    </div>
  </section>

  <!-- ============ LA STAMPA: la prova sociale vera, subito dopo la piega ============ -->
  <section class="t3-stampa" aria-label="Dicono di noi">
    <figure class="wrap t3-stampa-figura">
      <blockquote class="t3-citazione"><p>«Una nuova espressione del pesce surgelato.»</p></blockquote>
      <figcaption><span class="t3-testata">Surgelati Magazine</span> presenta Fish Atelier come un'occasione per differenziare l'offerta e ampliare la fascia premium del banco surgelati.</figcaption>
    </figure>
  </section>

  <!-- ============ IL PROBLEMA ============ -->
  <section class="t3-problema" aria-labelledby="t3-problema-titolo">
    <div class="wrap t3-due">
      <h2 class="h2" id="t3-problema-titolo">Il banco surgelati ha una fascia premium ancora da riempire</h2>
      <div class="t3-testo">
        <p>Chi compra pesce surgelato oggi cerca due cose insieme: la praticità di tutti i giorni e, sempre più spesso, un piatto che sappia di ristorante. Per le occasioni speciali, per una cena curata, per chi ha poco tempo ma non vuole rinunciare al gusto.</p>
        <p>Gran parte dell'assortimento però parla solo di prezzo. Al buyer serve una proposta che si faccia scegliere per quello che c'è nella busta e per come arriva nel piatto.</p>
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

  <!-- ============ LA GAMMA ============ -->
  <section class="t3-gamma" id="gamma" aria-labelledby="t3-gamma-titolo">
    <div class="wrap t3-due t3-testa">
      <h2 class="h2" id="t3-gamma-titolo">La gamma, otto novità comprese</h2>
      <div class="t3-testo"><p>Diciassette piatti di mare surgelati: otto novità tra secondi, sughi e zuppa, e nove referenze già in gamma, dai gamberi al polpo. Le <a href="../#gamma">schede prodotto complete della gamma</a> raccontano per ognuna materia prima, ricetta e piatto.</p></div>
    </div>
    <ul class="wrap t3-novita" aria-label="Le novità">
{chr(10).join(novita(*v) for v in NOVITA)}
    </ul>
    <div class="wrap t3-listino">
      <h3 class="t3-listino-titolo">Già in gamma</h3>
      <ul class="t3-listino-lista">
{chr(10).join(in_gamma(n, f) for n, i, t, f in IN_GAMMA)}
      </ul>
    </div>
  </section>

  <!-- ============ LE RICETTE ============ -->
  <section class="ricette t3-ricette" id="ricette" aria-labelledby="ricette-title">
    <div class="wrap sezione-testa">
      <h2 class="marchio" id="ricette-title"><span class="marchio-grande">Le ricette</span><em class="marchio-piccolo">dell'Atelier</em></h2>
      <p>Tre piatti, tutti sotto i quindici minuti, con le referenze della gamma. Le altre sono tra <a href="../#ricette">tutte le ricette dell'Atelier</a>.</p>
    </div>
    <ul class="wrap ricette-griglia">
{ricette}
    </ul>
  </section>

  <!-- ============ LA FIDUCIA: qualità e tracciabilità ============ -->
  <section class="t3-qualita tema-scuro" id="qualita" aria-labelledby="t3-qualita-titolo" data-tema="scuro">
    <div class="wrap t3-due">
      <div>
        <h2 class="h2" id="t3-qualita-titolo">Qualità che si può verificare, dal mare alla busta</h2>
        <p class="t3-qualita-lead">Selezione rigorosa delle materie prime, rispetto per il mare e cura di chi lavora ogni prodotto con competenza. Per ogni referenza sappiamo dire da dove arriva e come ritrovarla.</p>
        <a class="btn btn--chiaro t3-btn" href="#richiesta">Richiedi la campionatura delle novità</a>
      </div>
      <dl class="t3-qualita-dati">
        <div><dt>Origine</dt><dd>Zona di pesca o di allevamento indicata in busta per ogni referenza.</dd></div>
        <div><dt>Lavorazione</dt><dd>Il prodotto viene pulito, cucinato e surgelato; in padella si cuoce senza scongelare.</dd></div>
        <div><dt>Lotto</dt><dd>Il lotto sul retro collega ogni confezione alla sua materia prima.</dd></div>
        <div><dt>Conservazione</dt><dd>In congelatore a −18 °C.</dd></div>
      </dl>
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

<script>
  // l'unico JS della pagina: l'header si stacca dal fondo quando si scorre, e il grazie dopo l'invio del modulo
  (function () {{
    var header = document.querySelector('[data-header]');
    var aggiorna = function () {{ header.classList.toggle('is-scrolled', window.scrollY > 24); }};
    addEventListener('scroll', aggiorna, {{ passive: true }}); aggiorna();
    if (/grazie=1/.test(location.search)) document.querySelector('[data-grazie]').hidden = false;
  }})();
</script>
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

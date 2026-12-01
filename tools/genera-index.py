"""Genera index.html della landing Fish Atelier v5 "Carta" (stile dei post approvati).
Le 17 referenze stanno in una lista qui sotto: si cambia qui e si rigenera."""
import html as H

NOVITA = [
    ("Polpo e patate", "polpo", "#C99A8E"),
    ("Merluzzo alla mediterranea", "pesce", "#E9E1D3"),
    ("Sugo allo scoglio", "cozza", "#B4553C"),
    ("Sugo alle vongole", "vongola", "#D8C9A6"),
    ("Sugo ai crostacei", "scampo", "#C4643F"),
    ("Sugo ai frutti di mare", "canocchia", "#B9583F"),
    ("Calamari ripieni", "calamaro", "#E6D9C2"),
    ("Zuppa", "scorfano", "#C77A45"),
]
IN_GAMMA = [
    ("Code di gambero", "gambero", "#E39A7C", ["2 kg (astuccio)", "750 g"]),
    ("Gamberi interi", "gambero-intero", "#D8826A", ["400 g"]),
    ("Gambero Rosso Sicilia", "gambero", "#C2443A", ["400 g"]),
    ("Insalata di mare in busta", "seppia", "#DCCBB0", ["800 g", "500 g"]),
    ("Insalata con polpo", "polpo", "#CFA79A", ["800 g"]),
    ("Insalata per risotto", "vongola", "#D9C29A", ["800 g"]),
    ("Gamberi sgusciati", "gambero-intero", "#E7A88E", ["500 g"]),
    ("Fette di salmone", "fette", "#EE9A78", ["800 g"]),
    ("Polpo tagliato cotto", "polpo", "#B98C86", ["800 g"]),
]
# minuti in padella per referenza: per i gamberi viene dal post approvato "Gambero" (5–8 minuti),
# per le altre è da definire con il cliente. La conservazione è quella dei surgelati (−18 °C, da confermare).
PADELLA = {"Code di gambero": "5–8", "Gamberi interi": "5–8", "Gambero Rosso Sicilia": "5–8", "Gamberi sgusciati": "5–8"}

# Materia prima, ricetta e piatto per referenza: dal PED di dicembre approvato.
# Le referenze che il PED non racconta restano "da definire" finché non arrivano le schede tecniche.
SCHEDE = {
    "Gambero Rosso Sicilia": ("Gambero rosso di Sicilia, dal gusto delicato e inconfondibile.",
                              "Con tagliolini sottili, una salsa cremosa e le note agrumate del limone.",
                              "Pochi passaggi, un risultato da ristorante."),
    "Gamberi sgusciati": ("Gamberi già sgusciati, fonte naturale di proteine e omega 3.",
                          "Con i paccheri e la dolcezza del pomodorino datterino.",
                          "Il mare in tavola con pochi passaggi e un risultato da ristorante."),
    "Code di gambero": ("Gambero dal gusto delicato, versatile e ricco di nutrienti.",
                        "Con burrata cremosa, limone e un filo d'olio.",
                        "Un piatto fresco ed elegante, con pochi ingredienti."),
    "Gamberi interi": ("Gambero intero dal gusto delicato, fonte naturale di proteine e omega 3.",
                       "Agli agrumi di Sicilia: limone, arancia rossa e scorza grattugiata.",
                       "Un antipasto curato, da portare in tavola."),
    "Fette di salmone": ("Struttura compatta e colore vivo, già prima della cottura.",
                         "In padella, adagiate su una crema vellutata e rifinite con germogli freschi.",
                         "Un secondo di pesce curato, pronto in pochi minuti."),
    "Polpo e patate": ("Polpo morbido al taglio e dorato in superficie.",
                       "Su crema di patate: cottura lenta e pochi ingredienti.",
                       "Un antipasto elegante."),
    "Polpo tagliato cotto": ("Polpo già cotto e tagliato, morbido al taglio.",
                             "Dorato in padella e servito su crema di patate.",
                             "Un antipasto curato, dal menù di Natale all'aperitivo."),
}


def maschera(incisione):
    """Classi del disegno: la maschera vera sta in assets/css/incisioni.css (data URI, funziona anche con doppio clic)."""
    return f"inc inc-{incisione}"


def pack(nome, incisione, tinta, extra_class="", big=False, lazy=True):
    """La busta vera del pack con le finestre trasparenti: dietro c'è la tinta del prodotto e il suo disegno."""
    src = "assets/img/pack-finestre.webp" if big else "assets/img/pack-finestre-600.webp"
    size = "1024" if big else "600"
    loading = ' loading="lazy" decoding="async"' if lazy else ""
    return (
        f'<div class="busta{extra_class}" style="--tinta:{tinta}" '
        f'role="img" aria-label="Pack provvisorio {H.escape(nome)}: il prodotto si vede dalle due finestre">'
        f'<span class="busta-prodotto" aria-hidden="true"><span class="busta-disegno busta-disegno--sx {maschera(incisione)}"></span><span class="busta-disegno busta-disegno--dx {maschera(incisione)}"></span></span>'
        f'<img src="{src}" alt="" width="{size}" height="{size}" draggable="false"{loading}>'
        f'<span class="busta-riflesso" aria-hidden="true"></span></div>'
    )


def voce(nome, indice):
    testi = SCHEDE.get(nome)
    return H.escape(testi[indice]) if testi else '<span class="da-definire">da definire</span>'


def scheda(i, nome, incisione, tinta, gruppo, formati):
    formati_txt = ", ".join(formati) if formati else "Formato da definire"
    formati_html = ", ".join(formati) if formati else '<span class="da-definire">da definire</span>'
    minuti = PADELLA.get(nome)
    padella_html = f"{minuti} <em>min</em>" if minuti else '<span class="da-definire">da definire</span>'
    padella_txt = f"{minuti} minuti" if minuti else "Da definire"
    stato = "Novità" if gruppo == "novita" else "Già in gamma"
    slug = nome.lower().replace(" ", "-").replace("à", "a")
    return f'''        <li class="referenza" data-gruppo="{gruppo}">
          <article class="referenza-card" aria-labelledby="ref-{slug}">
            {pack(nome, incisione, tinta, " busta--card")}
            <p class="referenza-stato referenza-stato--{gruppo}">{stato}</p>
            <h3 class="referenza-nome" id="ref-{slug}">{nome}</h3>
            <dl class="referenza-dati">
              <div><dt>Conservazione</dt><dd>−18 <em>°C</em></dd></div>
              <div><dt>In padella</dt><dd>{padella_html}</dd></div>
              <div class="referenza-dati-formato"><dt>Formato</dt><dd>{formati_html}</dd></div>
            </dl>
            <details class="referenza-scheda" data-scheda>
              <summary>Scheda prodotto</summary>
              <dl class="scheda-voci">
                <div><dt>Materia prima</dt><dd>{voce(nome, 0)}</dd></div>
                <div><dt>Ricetta</dt><dd>{voce(nome, 1)}</dd></div>
                <div><dt>Nel piatto</dt><dd>{voce(nome, 2)}</dd></div>
                <div><dt>Formati</dt><dd>{formati_txt}</dd></div>
                <div><dt>In padella</dt><dd>{padella_txt}</dd></div>
                <div><dt>Conservazione</dt><dd>−18 °C</dd></div>
              </dl>
            </details>
          </article>
        </li>'''


referenze = "\n".join(
    [scheda(k, n, inc, t, "novita", []) for k, (n, inc, t) in enumerate(NOVITA)]
    + [scheda(k + 3, n, inc, t, "gamma", f) for k, (n, inc, t, f) in enumerate(IN_GAMMA)]
)




def foto(nome, alt, cls, sizes, loading="lazy", pos="50% 50%"):
    """Foto approvata in due larghezze."""
    larghezze = {"paccheri": (1100, 1856, 2304), "tagliolini": (800, 1400, 1738)}[nome]
    piccola, grande, altezza = larghezze
    load = ' loading="lazy" decoding="async"' if loading == "lazy" else ' fetchpriority="high"'
    return (f'<img class="{cls}" src="assets/img/foto/{nome}-{grande}.webp" '
            f'srcset="assets/img/foto/{nome}-{piccola}.webp {piccola}w, assets/img/foto/{nome}-{grande}.webp {grande}w" '
            f'sizes="{sizes}" width="{grande}" height="{altezza}" alt="{alt}" style="object-position:{pos}"{load}>')


# I disegni al tratto della fascia del footer, vettorializzati (tools/vettorializza-tratto.py): nitidi a ogni misura
TRATTO = {"gambero": (1376, 1036), "gambero-intero": (1260, 696), "polpo": (1572, 1256), "polpo-chiaro": (1572, 1256),
          "calamaro": (1680, 1044), "seppia": (1068, 888), "fette": (1284, 996)}


def tratto(nome, cls, alt="", extra=""):
    w, h = TRATTO[nome]
    hidden = '' if alt else ' aria-hidden="true"'
    return f'<img class="{cls}" src="assets/img/tratto/{nome}.svg" alt="{alt}" width="{w}" height="{h}" loading="lazy" decoding="async"{hidden}{extra}>'


def decoro(nome, cls, extra=""):
    return tratto(nome, f"decoro {cls}", extra=extra)


# Ricette: dai post "Ricette", "Dettagli" e "Texture" del PED di dicembre (foto comprese, in attesa di approvazione).
# Il PED dà il piatto e gli ingredienti principali: dosi, passaggi e tempi sono di esempio, da confermare.
RICETTE = [
    ("foto:tagliolini", "Ricette", "Tagliolini al Gambero Rosso di Sicilia", "9 min", "2 persone", "Gambero Rosso Sicilia",
     "Gambero Rosso di Sicilia Fish Atelier, 200 g di tagliolini freschi, 1 limone non trattato, una noce di burro, prezzemolo.",
     ["Scalda i gamberi in padella con un filo d'olio, direttamente da surgelati: 4 minuti.",
      "Cuoci i tagliolini per 2 minuti e saltali nella padella con il burro e un mestolo d'acqua di cottura.",
      "Completa con scorza di limone grattugiata e prezzemolo, e servi subito."]),
    ("foto:paccheri", "Ricette", "Paccheri, gamberi e datterino", "12 min", "2 persone", "Gamberi sgusciati",
     "Gamberi sgusciati Fish Atelier, 200 g di paccheri, 250 g di pomodorini datterino, 1 spicchio d'aglio, basilico, olio extravergine d'oliva.",
     ["Metti a cuocere i paccheri. Intanto rosola l'aglio nell'olio e aggiungi i datterini tagliati a metà.",
      "Dopo 5 minuti unisci i gamberi da surgelati e cuoci altri 4 minuti.",
      "Scola la pasta al dente, mantecala nel sugo e chiudi con il basilico."]),
    ("img:agrumi", "Dettagli", "Gambero rosso agli agrumi di Sicilia", "5 min", "2 persone", "Gamberi interi",
     "Gamberi Fish Atelier, 1 limone e 1 arancia rossa di Sicilia, olio extravergine d'oliva, sale in fiocchi.",
     ["Scotta i gamberi in padella con un filo d'olio, un minuto per lato.",
      "Condiscili con il succo di limone e di arancia rossa e un filo d'olio.",
      "Completa con una pioggia di scorza grattugiata e il sale in fiocchi."]),
    ("img:burrata", "Texture", "Gamberi, burrata e limone", "6 min", "2 persone", "Code di gambero",
     "Code di gambero Fish Atelier, 1 burrata, 1 limone, olio extravergine d'oliva, pepe nero.",
     ["Cuoci le code di gambero in padella con un filo d'olio per 4-5 minuti.",
      "Apri la burrata al centro del piatto e adagia i gamberi intorno.",
      "Rifinisci con scorza di limone, pepe e un filo d'olio a crudo."]),
    ("img:polpo", "Dettagli", "Polpo su crema di patate", "8 min", "2 persone", "Polpo tagliato cotto",
     "Polpo tagliato cotto Fish Atelier, 2 patate lessate, latte, olio extravergine d'oliva, paprika dolce, prezzemolo.",
     ["Schiaccia le patate calde con un goccio di latte e olio fino a ottenere una crema.",
      "Rosola il polpo in padella ben calda per 3-4 minuti, finché è dorato in superficie.",
      "Servilo sulla crema con paprika, prezzemolo e un filo d'olio."]),
    ("img:salmone", "Dettagli", "Salmone su crema vellutata e germogli", "7 min", "2 persone", "Fette di salmone",
     "Fette di salmone Fish Atelier, una crema vellutata a scelta (piselli, zucca o cavolfiore), germogli freschi, olio extravergine d'oliva.",
     ["Cuoci le fette di salmone in padella, 3 minuti per lato, senza muoverle.",
      "Scalda la crema e stendila a specchio nel piatto.",
      "Adagia il salmone sulla crema e rifinisci con i germogli."]),
]


def ricetta(immagine, rubrica, titolo, tempo, persone, referenza, ingredienti, passi):
    if immagine.startswith("img:"):
        # le foto dei post del PED, ritagliate tonde (tools: vedi README)
        figura = f'<img class="ricetta-foto" src="assets/img/ricette/{immagine[4:]}.webp" alt="" width="640" height="640" loading="lazy" decoding="async">'
        cls = " ricetta-oblo--foto"
    elif immagine.startswith("foto:"):
        nome = immagine.split(":")[1]
        figura = foto(nome, "", "ricetta-foto", "(min-width: 861px) 12rem, 40vw", pos="50% 50%")
        cls = " ricetta-oblo--foto"
    else:
        figura = tratto(immagine, "ricetta-tratto")
        cls = ""
    voci = "\n".join(f"              <li>{H.escape(p)}</li>" for p in passi)
    return f'''        <li class="ricetta">
          <div class="ricetta-oblo{cls}" aria-hidden="true">{figura}</div>
          <p class="ricetta-rubrica"><em>{rubrica}</em></p>
          <h3 class="ricetta-nome">{titolo}</h3>
          <p class="ricetta-meta"><span>{tempo}</span><span>{persone}</span></p>
          <p class="ricetta-ref">Con <em>{referenza}</em></p>
          <details class="ricetta-dettagli">
            <summary>Ingredienti e passaggi</summary>
            <p class="ricetta-ingredienti">{H.escape(ingredienti)}</p>
            <ol class="ricetta-passi">
{voci}
            </ol>
          </details>
        </li>'''



# Sezioni tolte dalla pagina il 1/12/2026 (richiesta del cliente): restano qui e sul ramo backup/v5-con-materia.
# Per rimetterle: MOSTRA_ARCHIVIO = True e si rigenera (servono anche setupMateria/setupRoute dal ramo di backup).
MOSTRA_ARCHIVIO = False
# La giostra della hero: le buste in fila, la selezionata è quella che si apre e versa nel piatto
GIOSTRA = ["Code di gambero", "Polpo e patate", "Gambero Rosso Sicilia", "Fette di salmone", "Gamberi sgusciati",
           "Insalata con polpo", "Calamari ripieni", "Sugo allo scoglio", "Gamberi interi"]
GIOSTRA_SCELTA = "Gamberi sgusciati"
TUTTE = {n: (inc, t) for n, inc, t in NOVITA} | {n: (inc, t) for n, inc, t, f in IN_GAMMA}


def slug(nome):
    return nome.lower().replace(" ", "-").replace("à", "a")


def span_busta(markup):
    """Dentro un <button> ci vanno solo elementi in linea: la busta diventa uno <span> (stessa resa, display: block)."""
    markup = markup.replace("<div ", "<span ", 1)
    head, sep, tail = markup.rpartition("</div>")
    return head + "</span>" + tail


def giostra_voce(nome):
    inc, tinta = TUTTE[nome]
    scelta = ' data-giostra-scelta' if nome == GIOSTRA_SCELTA else ''
    return (f'          <li class="giostra-voce" data-giostra-voce{scelta}>'
            f'<button class="giostra-pack" type="button" data-ref="ref-{slug(nome)}" aria-label="{H.escape(nome)}: apri la scheda">'
            f'{span_busta(pack(nome, inc, tinta, " busta--giostra", lazy=False))}'
            f'<span class="giostra-nome">{H.escape(nome)}</span></button></li>')


giostra = "\n".join(giostra_voce(n) for n in GIOSTRA)
# i pezzi che cadono nel piatto (ritagliati dalla foto dei paccheri): i gamberi tornano più volte
PEZZI = [3, 4, 0, 3, 1, 4, 2, 3, 5, 4]
pezzi = "".join(f'<img class="h-pezzo" src="assets/img/hero/pezzo-{n}.webp" alt="" width="256" height="256" decoding="async">' for n in PEZZI)


page = f'''<!doctype html>
<html lang="it">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Fish Atelier · Piatti di mare da ristorante, in pochi minuti</title>
  <meta name="description" content="Fish Atelier, la linea premium di piatti di mare surgelati. Materia prima, ricetta e risultato nel piatto. Marca Bologna 2027.">
  <meta name="theme-color" content="#EFEEDE">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='15' fill='%2300314F'/%3E%3Ccircle cx='16' cy='16' r='9' fill='none' stroke='%23C8B482' stroke-width='2'/%3E%3C/svg%3E">
  <link rel="preload" href="assets/fonts/instrument-serif-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="assets/fonts/instrument-serif-latin-400-italic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="assets/img/foto/paccheri-1856.webp" as="image" imagesrcset="assets/img/foto/paccheri-1100.webp 1100w, assets/img/foto/paccheri-1856.webp 1856w" imagesizes="100vw">
  <link rel="stylesheet" href="assets/css/style.css">
  <link rel="stylesheet" href="assets/css/incisioni.css">
  <script>document.documentElement.classList.add('js')</script>
</head>
<body>

<a class="skip-link" href="#contenuto">Vai al contenuto</a>

<!-- ============ HEADER: menu ai lati, marchio al centro ============ -->
<header class="site-header" data-header>
  <nav class="main-nav main-nav--sx" aria-label="Sezioni">
    <ul>
      <li><a href="#gamma">Prodotti</a></li>
      <li><a href="#video">Video</a></li>
      <li><a href="#ricette">Ricette</a></li>
    </ul>
  </nav>
  <a class="logo" href="#top" aria-label="Fish Atelier, torna all'inizio">
    <!-- due versioni del marchio: blu sulla carta, chiaro quando l'header passa sulle sezioni scure -->
    <img class="logo-blu" src="assets/img/logo-fa.webp" alt="" width="361" height="488">
    <img class="logo-chiaro" src="assets/img/logo-fa-chiaro.webp" alt="" width="361" height="488">
  </a>
  <div class="header-dx">
    <nav class="main-nav main-nav--dx" aria-label="Altre sezioni">
      <ul>
        <li><a href="#tracciabilita">Tracciabilità</a></li>
        <li><a href="#sostenibilita">Sostenibilità</a></li>
      </ul>
    </nav>
    <a class="btn btn--pieno" href="#buyer" aria-label="Prenota un assaggio"><span>Prenota<span class="cta-coda"> un assaggio</span></span></a>
  </div>
</header>

<!-- avanzamento verticale: quanto manca alla fine della pagina -->
<div class="rotta-barra" data-progress aria-hidden="true"><span class="rotta-barra-pieno"></span></div>

<main id="contenuto">

  <!-- ============ HERO: la giostra delle buste, poi la busta si apre e versa nel piatto ============ -->
  <section class="hero" id="top" aria-labelledby="hero-title" data-hero>
    <div class="hero-palco" data-hero-palco>
      <p class="hero-fondo" aria-hidden="true" data-hero-fondo><span>Quality</span><em>seafood</em></p>
      <h1 class="hero-titolo" id="hero-title" data-hero-titolo>Piatti di mare <em>da ristorante, in pochi minuti</em></h1>

      <!-- la giostra: un clic su una busta apre la sua scheda -->
      <div class="giostra" data-giostra>
        <ul class="giostra-binario" data-giostra-binario aria-label="Le buste Fish Atelier">
{giostra}
        </ul>
        <div class="giostra-frecce" data-giostra-frecce hidden>
          <button class="freccia" type="button" data-giostra-prev aria-label="Busta precedente"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
          <button class="freccia" type="button" data-giostra-next aria-label="Busta successiva"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
        </div>
      </div>

      <!-- l'oblò sul piatto: prima vuoto, poi la ricetta pronta -->
      <div class="h-oblo" data-h-oblo>
        <img class="h-oblo-foto" src="assets/img/hero/oblo-vuota-1200.webp" srcset="assets/img/hero/oblo-vuota-760.webp 760w, assets/img/hero/oblo-vuota-1200.webp 1200w" sizes="(max-width: 860px) 86vw, 64vh" alt="" width="1200" height="1200" aria-hidden="true">
        <img class="h-oblo-foto h-oblo-piena" data-h-piena src="assets/img/hero/oblo-piena-1200.webp" srcset="assets/img/hero/oblo-piena-760.webp 760w, assets/img/hero/oblo-piena-1200.webp 1200w" sizes="(max-width: 860px) 86vw, 64vh" alt="Paccheri con gamberi e datterino nel piatto" width="1200" height="1200">
        <svg class="h-fumo" data-h-fumo viewBox="0 0 400 400" aria-hidden="true">
          <defs><linearGradient id="fumo-sfuma" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.25" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><filter id="fumo-sfoca" x="-60%" y="-60%" width="220%" height="220%"><feTurbulence type="fractalNoise" baseFrequency="0.01 0.035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="46"/><feGaussianBlur stdDeviation="11"/></filter></defs>
          <g filter="url(#fumo-sfoca)">
            <path class="h-fumo-filo" d="M170 300 C150 250 200 220 175 170 C155 130 190 100 180 60" />
            <path class="h-fumo-filo" d="M205 305 C225 255 185 225 210 175 C230 135 200 105 215 55" />
            <path class="h-fumo-filo" d="M235 300 C255 260 225 230 245 190 C260 160 240 120 255 85" />
          </g>
        </svg>
        <span class="h-oblo-anello" aria-hidden="true"></span>
      </div>
      <div class="h-pezzi" data-h-pezzi aria-hidden="true">{pezzi}</div>

      <!-- la busta selezionata, in 3D: fronte con il prodotto nelle finestre, retro con i dati -->
      <div class="h-pack" data-h-pack aria-hidden="true">
        <div class="h-pack-giro" data-h-pack-giro>
          <span class="h-pack-fianco h-pack-fianco--sx"></span><span class="h-pack-fianco h-pack-fianco--dx"></span>
          <div class="h-pack-faccia h-pack-fronte">
            <div class="busta busta--hero">
              <span class="busta-prodotto busta-prodotto--foto"></span>
              <img src="assets/img/pack-finestre.webp" alt="" width="1024" height="1024" draggable="false">
              <span class="busta-riflesso"></span>
            </div>
            <span class="h-bocca" data-h-bocca></span>
            <span class="h-strappo" data-h-strappo><span class="h-strappo-tacca"></span></span>
          </div>
          <div class="h-pack-faccia h-pack-retro">
            <img src="assets/img/logo-fa-chiaro.webp" alt="" width="361" height="488">
            <p class="h-retro-nome">Gamberi sgusciati</p>
            <dl class="h-retro-dati">
              <div><dt>Peso netto</dt><dd>500 g</dd></div>
              <div><dt>In padella</dt><dd>5–8 min</dd></div>
              <div><dt>Conservazione</dt><dd>−18 °C</dd></div>
            </dl>
          </div>
        </div>
      </div>

      <!-- i tre passaggi: si apre, in padella, nel piatto -->
      <p class="h-tip h-tip--1" data-h-tip><span class="h-tip-n">1</span><span><strong>Si apre facilmente</strong> Basta uno strappo, senza forbici</span></p>
      <p class="h-tip h-tip--2" data-h-tip><span class="h-tip-n">2</span><span><strong>5–9 minuti in padella</strong> Direttamente da surgelato</span></p>
      <p class="h-tip h-tip--3" data-h-tip><span class="h-tip-n">3</span><span><strong>Nel piatto</strong> Paccheri, gamberi e datterino</span></p>
      <ol class="h-passi" data-h-passi aria-hidden="true">
        <li>Si apre</li><li>In padella</li><li>Nel piatto</li>
      </ol>

      <div class="h-firma" data-h-firma>
        <p class="firma"><span class="firma-piccolo">i piatti</span><span class="firma-grande">dell'Atelier</span></p>
        <a class="h-firma-link" href="#ricette">Scopri le ricette</a>
      </div>

      <div class="hero-piede" data-hero-piede>
        <p class="hero-lead">La linea premium di Comavicola: materia prima valorizzata, preparazioni curate e un piatto da ristorante in pochi passaggi.</p>
        <p class="hero-scorri" aria-hidden="true">Scorri per scegliere</p>
        <p class="hero-fiera"><span>Marca Bologna 2027</span><span><em>Padiglione 37, Stand B66-C65</em></span></p>
      </div>
    </div>
  </section>

  <!-- ============ LA GAMMA ============ -->
  <section class="gamma" id="gamma" aria-labelledby="gamma-title">
    <div class="wrap gamma-testa">
      <div>
        <h2 class="marchio" id="gamma-title"><span class="marchio-grande">I prodotti</span><em class="marchio-piccolo">dell'Atelier</em></h2>
        <p>Diciassette referenze, otto nuove. Per ognuna: da dove viene la materia prima, come è fatta la ricetta, cosa arriva nel piatto.</p>
      </div>
      <div class="filtri" role="group" aria-label="Filtra le referenze" data-filtri hidden>
        <button class="filtro" type="button" data-filtro="tutte" aria-pressed="true">Tutte <span>17</span></button>
        <button class="filtro" type="button" data-filtro="novita" aria-pressed="false">Novità <span>8</span></button>
        <button class="filtro" type="button" data-filtro="gamma" aria-pressed="false">Già in gamma <span>9</span></button>
      </div>
    </div>
    <div class="nastro" data-nastro>
      <ul class="nastro-binario" data-binario tabindex="0" aria-label="Referenze: scorri in orizzontale">
{referenze}
      </ul>
    </div>
    <div class="wrap nastro-comandi" data-comandi hidden>
      <div class="nastro-avanzamento" aria-hidden="true"><span data-nastro-pieno></span></div>
      <button class="freccia" type="button" data-prev aria-label="Referenze precedenti"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button class="freccia" type="button" data-next aria-label="Referenze successive"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
    </div>
    <div class="wrap"><p class="gamma-nota">I pack sono provvisori: dalle finestre si vede il colore del prodotto e il disegno dell'ingrediente, al posto della foto.</p></div>
  </section>

  <!-- scheda aperta da una referenza (con JS); senza JS la scheda si apre dentro la card -->
  <dialog class="scheda" data-dialog aria-labelledby="scheda-titolo">
    <div class="scheda-corpo">
      <div class="scheda-pack" data-scheda-pack></div>
      <div class="scheda-testo">
        <p class="referenza-stato" data-scheda-stato></p>
        <h3 class="scheda-titolo" id="scheda-titolo" data-scheda-titolo></h3>
        <div data-scheda-voci></div>
        <a class="btn btn--pieno" href="#buyer" data-scheda-cta>Chiedi un campione</a>
      </div>
    </div>
    <button class="scheda-chiudi" type="button" data-chiudi aria-label="Chiudi la scheda"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
  </dialog>

  <!-- ============ VIDEO ============ -->
  <section class="video" id="video" aria-labelledby="video-title">
    <div class="wrap sezione-testa">
      <h2 class="h2" id="video-title">Le ricette, <em>in video</em></h2>
      <p>Le preparazioni dell'Atelier dalla busta al piatto finito: lo stesso video che proietteremo allo stand.</p>
    </div>
    <div class="video-cornice" data-video>
      <!-- SOSTITUIRE con <video controls playsinline poster="..."> -->
      <div class="video-segnaposto" role="img" aria-label="Segnaposto del video Dal pack al piatto">
        {decoro("polpo-chiaro", "video-polpo")}
        <span class="video-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>
        <span class="segnaposto">Video: polpo e patate, dal pack al piatto · 60 s</span>
      </div>
    </div>
  </section>

  <!-- ============ LE RICETTE DELL'ATELIER (dal PED, di esempio) ============ -->
  <section class="ricette" id="ricette" aria-labelledby="ricette-title">
    <div class="wrap sezione-testa">
      <h2 class="h2" id="ricette-title">Le ricette <em>dell'Atelier</em></h2>
      <p>Un grande piatto parte sempre da una materia prima di qualità. Sei ricette con le nostre referenze, quasi tutte sotto i dieci minuti, dai piatti del nostro piano editoriale.</p>
    </div>
    <ul class="wrap ricette-griglia">
{"\n".join(ricetta(*r) for r in RICETTE)}
    </ul>
    <p class="wrap ricette-nota">Ricette e foto dal piano editoriale di dicembre, in attesa di approvazione: dosi, passaggi e tempi da confermare.</p>
  </section>

  <!-- ============ TRACCIABILITÀ ============ -->
  <section class="tracc" id="tracciabilita" aria-labelledby="tracc-title">
    <div class="wrap sezione-testa">
      <h2 class="h2" id="tracc-title">Tracciabilità, <em>dal mare alla busta</em></h2>
      <p>Per ogni referenza: da dove arriva la materia prima, dove viene lavorata e come ritrovarla dal lotto stampato sulla busta.</p>
    </div>
    <ol class="wrap tracc-lista">
      <li class="tracc-voce"><span class="tracc-n">1</span><h3 class="tracc-titolo">Origine</h3><p>Zona di pesca o di allevamento, indicata in busta per ogni referenza. <span class="da-definire">dati da fornire</span></p></li>
      <li class="tracc-voce"><span class="tracc-n">2</span><h3 class="tracc-titolo">Lavorazione</h3><p>Dove il prodotto viene pulito, cucinato e surgelato. <span class="da-definire">dati da fornire</span></p></li>
      <li class="tracc-voce"><span class="tracc-n">3</span><h3 class="tracc-titolo">Lotto in busta</h3><p>Il lotto sul retro collega ogni confezione alla sua materia prima. <span class="da-definire">dati da fornire</span></p></li>
    </ol>
  </section>

  <!-- ============ SOSTENIBILITÀ ============ -->
  <section class="sost tema-scuro" id="sostenibilita" aria-labelledby="sost-title" data-tema="scuro">
    <div class="wrap sost-grid">
      <div>
        <h2 class="h2" id="sost-title">Rispetto <em>per il mare</em></h2>
        <p class="sost-lead">Selezione rigorosa delle materie prime, rispetto per il mare e cura di chi lavora ogni prodotto con competenza.</p>
        <p class="nota">Impegni e certificazioni da fornire: i loghi qui accanto sono dimostrativi.</p>
      </div>
      <ul class="loghi" aria-label="Certificazioni (loghi dimostrativi)">
        <li class="logo-demo"><span>Logo</span><em>certificazione</em></li>
        <li class="logo-demo"><span>Logo</span><em>certificazione</em></li>
        <li class="logo-demo"><span>Logo</span><em>certificazione</em></li>
        <li class="logo-demo"><span>Logo</span><em>certificazione</em></li>
      </ul>
    </div>
  </section>

  <!-- ============ VALORI: le parole chiave dei post approvati ============ -->
  <section class="valore" id="valori" aria-labelledby="valore-title">
    {decoro("seppia", "valore-polpo valore-polpo--1", " data-deriva")}
    {decoro("calamaro", "valore-polpo valore-polpo--2", " data-deriva")}
    {decoro("polpo", "valore-polpo valore-polpo--3", " data-deriva")}
    <div class="wrap valore-wrap">
      <h2 class="marchio valore-titolo" id="valore-title"><span class="marchio-grande">I valori</span><em class="marchio-piccolo">dell'Atelier</em></h2>
      <ol class="valore-lista">
        <li class="valore-voce" data-valore>
          <h3 class="valore-parola">Qualità</h3>
          <p>Materia prima scelta, ricette da ristorante. Si sceglie prima di cucinare, si riconosce quando si serve.</p>
        </li>
        <li class="valore-voce" data-valore>
          <h3 class="valore-parola">Gusto</h3>
          <p>Il mare autentico, sulla tua tavola. Nasce dalla selezione rigorosa delle materie prime e dalla cura di chi lavora ogni prodotto.</p>
        </li>
        <li class="valore-voce" data-valore>
          <h3 class="valore-parola">Praticità</h3>
          <p>Un'esperienza gastronomica curata, da portare in tavola con pochi e semplici passaggi.</p>
        </li>
      </ol>
    </div>
  </section>

  <!-- ============ BUYER E ASSAGGI ============ -->
  <section class="buyer tema-scuro" id="buyer" aria-labelledby="buyer-title" data-tema="scuro">
    <div class="wrap buyer-grid">
      <div class="buyer-testo">
        <h2 class="h2" id="buyer-title">Venite ad assaggiare <em>a Marca</em></h2>
        <p class="buyer-lead">Allo stand cuciniamo le novità dal vivo. Prenotate un assaggio, uno showcooking o un incontro con il commerciale.</p>
        <dl class="fiera">
          <div><dt>Quando</dt><dd>13 e 14 gennaio 2027</dd></div>
          <div><dt>Dove</dt><dd>MARCA by BolognaFiere &amp; ADM, Padiglione 37, Stand B66-C65</dd></div>
          <div><dt>Showcooking</dt><dd>Polpo e patate, ore 00:00 e 00:00 <span class="nota">da confermare</span></dd></div>
          <div><dt>Referente</dt><dd>Nome Cognome<br><a href="mailto:commerciale@example.com">commerciale@example.com</a><br><a href="tel:+390000000000">+39 000 000 0000</a></dd></div>
        </dl>
        <a class="profilo" href="#" download>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14"/></svg>
          <span><strong>Brand profile Fish Atelier</strong><span>Posizionamento, gamma, formati e novità. PDF, 2 pagine</span></span>
        </a>
      </div>

      <form class="modulo" name="assaggi" method="POST" action="/" data-netlify="true" netlify-honeypot="bot-field" novalidate data-form>
        <!-- Netlify Forms: il nome del form e la trappola per i bot -->
        <input type="hidden" name="form-name" value="assaggi">
        <p class="campo-trappola" aria-hidden="true"><label>Non compilare questo campo <input name="bot-field" tabindex="-1" autocomplete="off"></label></p>
        <div class="modulo-griglia">
          <div class="campo">
            <label for="f-nome">Nome e cognome</label>
            <input id="f-nome" name="nome" type="text" autocomplete="name" required aria-describedby="e-nome">
            <p class="campo-errore" id="e-nome">Inserisci nome e cognome.</p>
          </div>
          <div class="campo">
            <label for="f-insegna">Azienda</label>
            <input id="f-insegna" name="azienda" type="text" autocomplete="organization" required aria-describedby="e-insegna">
            <p class="campo-errore" id="e-insegna">Inserisci il nome dell'azienda.</p>
          </div>
        </div>
        <div class="campo">
          <label for="f-email">Email</label>
          <input id="f-email" name="email" type="email" autocomplete="email" required aria-describedby="e-email">
          <p class="campo-errore" id="e-email">Inserisci un'email valida, per esempio nome@azienda.it.</p>
        </div>
        <div class="campo">
          <label for="f-msg">Messaggio <span class="opz">facoltativo</span></label>
          <textarea id="f-msg" name="messaggio" rows="3" placeholder="Assaggio, showcooking o incontro: diteci cosa vi interessa"></textarea>
        </div>
        <div class="modulo-piede">
          <div class="campo">
            <label class="spunta" for="f-privacy"><input type="checkbox" name="privacy" id="f-privacy" required aria-describedby="e-privacy"><span>Ho letto l'<a href="#">informativa privacy</a></span></label>
            <p class="campo-errore" id="e-privacy">Per inviare la richiesta serve il consenso all'informativa.</p>
          </div>
          <button class="btn btn--chiaro" type="submit">Invia la richiesta</button>
        </div>
        <p class="modulo-esito modulo-esito--errore" role="alert" hidden>Invio non riuscito. Riprovate tra poco o scriveteci a commerciale@example.com.</p>
        <p class="modulo-esito" role="status" aria-live="polite" hidden>Richiesta inviata. Vi ricontattiamo entro 00 giorni lavorativi.</p>
      </form>
    </div>
  </section>

</main>

<!-- ============ FOOTER ============ -->
<footer class="site-footer tema-scuro" data-tema="scuro">
  <div class="fascia" aria-hidden="true" data-fascia></div>
  <div class="wrap footer-grid">
    <img class="footer-badge" src="assets/img/logo-fa-chiaro.webp" alt="Fish Atelier, Quality Seafood Experience, 1956" width="361" height="488" loading="lazy">
    <p class="footer-claim">Solo i prodotti del mare <em>di alta qualità</em>, sulla tua tavola.</p>
    <ul class="footer-link">
      <li><a href="#">Instagram</a></li>
      <li><a href="#">Facebook</a></li>
      <li><a href="#">Privacy e cookie</a></li>
    </ul>
  </div>
  <div class="wrap footer-legale"><p>Prodotto da Ragione sociale S.p.A., via Indirizzo 00, 00000 Città (XX), P. IVA 00000000000</p></div>
</footer>

<script src="assets/js/main.bundle.js" defer></script>
</body>
</html>
'''

ARCHIVIO_MATERIA = r'''  <!-- ============ LA MATERIA PRIMA: le due specie disegnate al tratto, come nella fascia del footer ============ -->
  <section class="materia" id="materia" aria-labelledby="materia-title" data-materia>
    <div class="wrap sezione-testa materia-testa">
      <h2 class="h2" id="materia-title">Da dove parte <em>il prezzo</em></h2>
      <p>Due materie prime che reggono metà della gamma. Per ognuna: come si cucina e in quali referenze la trovate.</p>
    </div>
    <div class="wrap materia-grid">
      <div class="materia-specie">
        <article class="specie" data-specie aria-labelledby="specie-gambero">
          {tratto("gambero", "specie-disegno", alt="Gambero disegnato a tratto blu")}
          <p class="specie-n"><em>1 di 2</em></p>
          <h3 class="specie-nome" id="specie-gambero">Gambero</h3>
          <dl class="specie-voci">
            <div><dt>Preparazione:</dt><dd>In padella o sulla griglia per 5–8 minuti</dd></div>
            <div><dt>Gusto:</dt><dd>Delicato e raffinato</dd></div>
            <div><dt>Nutrienti:</dt><dd>Proteine e omega 3</dd></div>
          </dl>
          <div class="specie-referenze">
            <p class="etichetta">Nelle referenze:</p>
            <ul><li>Code di gambero</li><li>Gamberi interi</li><li>Gambero Rosso Sicilia</li><li>Gamberi sgusciati</li></ul>
          </div>
        </article>
        <article class="specie" data-specie aria-labelledby="specie-polpo">
          {tratto("polpo", "specie-disegno", alt="Polpo disegnato a tratto blu")}
          <p class="specie-n"><em>2 di 2</em></p>
          <h3 class="specie-nome" id="specie-polpo">Polpo</h3>
          <dl class="specie-voci">
            <div><dt>Antipasto:</dt><dd>Insalata di polpo su crema di patate</dd></div>
            <div><dt>Primo:</dt><dd>Spaghettoni con ragù di polpo, datterini gialli e scorza di limone</dd></div>
            <div><dt>Secondo:</dt><dd>Polpo in padella con pomodorini, olive e capperi</dd></div>
          </dl>
          <div class="specie-referenze">
            <p class="etichetta">Nelle referenze:</p>
            <ul><li>Polpo e patate <em>novità</em></li><li>Insalata con polpo</li><li>Polpo tagliato cotto</li></ul>
          </div>
        </article>
      </div>
      <!-- su schermi larghi la tavola resta ferma e cambia disegno quando cambia la specie (stesse immagini degli articoli) -->
      <div class="materia-tavola" aria-hidden="true">
        <figure class="tavola-figura" data-tavola-figura>
          {tratto("gambero", "")}
          <figcaption><em>Tav. I</em> Gambero</figcaption>
        </figure>
        <figure class="tavola-figura tavola-figura--polpo" data-tavola-figura>
          {tratto("polpo", "")}
          <figcaption><em>Tav. II</em> Polpo</figcaption>
        </figure>
      </div>
    </div>
  </section>

'''
ARCHIVIO_ROTTA = r'''  <!-- ============ DAL PACK AL PIATTO ============ -->
  <section class="rotta tema-scuro" id="rotta" aria-labelledby="rotta-title" data-tema="scuro" data-rotta>
    <div class="rotta-palco">
      <h2 class="visually-hidden" id="rotta-title">Dal pack al piatto</h2>
      <ol class="tappe">
        <li class="tappa" data-tappa>
          <p class="tappa-parola" aria-hidden="true">Pack</p>
          <div class="oblo oblo--tappa">
            <div class="oblo-interno oblo-interno--carta">{pack("Polpo e patate", "polpo", "#C99A8E", " busta--tappa", big=True)}</div>
          </div>
          <div class="tappa-testo">
            <h3 class="tappa-titolo"><span class="tappa-n">1 di 3</span> Si apre la busta</h3>
            <p>Il prodotto si vede dalle finestre: quello che compri è quello che mangi. Si sceglie prima di cucinare.</p>
          </div>
        </li>
        <li class="tappa" data-tappa>
          <p class="tappa-parola" aria-hidden="true"><em>Ricetta</em></p>
          <div class="oblo oblo--tappa">
            <div class="oblo-interno oblo-interno--carta oblo-interno--ricetta">
              {decoro("polpo", "ricetta-polpo")}
              <p class="ricetta-menu"><span>Polpo e patate</span><em>olio, limone, prezzemolo</em></p>
            </div>
          </div>
          <div class="tappa-testo">
            <h3 class="tappa-titolo"><span class="tappa-n">2 di 3</span> Pochi minuti in padella</h3>
            <p>Direttamente da surgelato, senza scongelare: la ricetta è già fatta, con pochi ingredienti scelti.</p>
          </div>
        </li>
        <li class="tappa" data-tappa>
          <p class="tappa-parola" aria-hidden="true">Piatto</p>
          <div class="oblo oblo--tappa">
            <div class="oblo-interno">{foto("tagliolini", "Tagliolini al gambero rosso arrotolati sulla forchetta sopra il piatto", "oblo-foto", "(min-width: 861px) 32rem, 70vw", pos="48% 46%")}</div>
          </div>
          <div class="tappa-testo">
            <h3 class="tappa-titolo"><span class="tappa-n">3 di 3</span> Un piatto da ristorante</h3>
            <p>Il risultato che il cliente porta in tavola: pochi passaggi, un piatto da ristorante. Si riconosce quando si serve.</p>
          </div>
        </li>
      </ol>
    </div>
  </section>

'''

open(__import__("pathlib").Path(__file__).resolve().parent.parent / "index.html", "w").write(page)
print("ok", len(page))

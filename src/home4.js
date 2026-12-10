/* ==========================================================================
   HOME-4 — la hero di home-3 senza la macchia, con tre effetti da presentare.

   Cosa fa: la busta al centro, il nome grande dietro, il testo a sinistra e il
   sigillo Top Quality a destra restano fermi; sulla busta si sceglie uno di tre gesti
   (attributo data-effetto della hero, dall'indirizzo ?effetto=…):
     retro  — la busta si gira in 3D e mostra il retro vero (peso, minuti, conservazione);
     piatto — la busta si sposta di lato e da dietro esce l'oblò con il piatto pronto;
     luce   — nessun gesto sulla busta: una luce d'oro scorre piano sul nome e i piani
              della hero si spostano appena con il cursore.
   Perché: il cliente ha bocciato la macchia; questi tre gesti raccontano il prodotto
   (retro, piatto) o il marchio (luce) senza coprire la pagina.
   Il resto della pagina (Atelier, ricette) tiene le transizioni ad acqua di home-3.
   ========================================================================== */
import {
  WebGLRenderer, Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial,
  LinearFilter, TextureLoader, Vector2, Vector3, NoBlending,
} from 'three';

const SELECTORS = {
  hero: '[data-fluido]',
  busta: '[data-fluido-busta]',
  scritta: '[data-fluido-scritta]',
  suggerimento: '[data-fluido-hint]',
  bustaBox: '[data-busta-box]',
  bustaGiro: '[data-busta-giro]',
  proposte: '[data-proposte]',
  scegliEffetto: '[data-scegli-effetto]',
};
const COLORI = {                 // sRGB grezzo: lo shader non converte lo spazio colore
  velluto: new Vector3(10 / 255, 26 / 255, 39 / 255),
  carta: new Vector3(239 / 255, 238 / 255, 222 / 255),
  oro: new Vector3(200 / 255, 170 / 255, 105 / 255),
  inchiostro: new Vector3(0, 49 / 255, 79 / 255),
};

/* --- rumore simplex 2D (Ashima Arts / Stefan Gustavson, MIT) ------------- */
const SIMPLEX = /* glsl */ `
  vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod(i, 289.0);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m; m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }
`;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// la simulazione: r = densità dell'acqua, gb = velocità. Un fluido semplificato:
// la velocità trasporta sé stessa e la densità, si diffonde un poco e gira con un rumore "curl"
/* --- il loader: il marchio grande al centro vola al suo posto nell'header ---- */
const radice = document.documentElement;
const riduci = matchMedia('(prefers-reduced-motion: reduce)').matches;
const aspetta = (ms) => new Promise((fatto) => setTimeout(fatto, ms));
const immaginePronta = (img) => (!img || img.complete ? Promise.resolve() : new Promise((fatto) => { img.onload = fatto; img.onerror = fatto; }));

async function avviaLoader() {
  const loader = document.querySelector('[data-loader]');
  if (!loader) { radice.classList.remove('is-caricando'); return; }
  const logo = loader.querySelector('[data-loader-logo]');
  const destinazione = document.querySelector('.site-header .logo-blu');
  // il tempo per leggere il marchio, ma mai più di 2,4 s di attesa
  const pronto = Promise.all([document.fonts.ready, immaginePronta(document.querySelector('[data-fluido-busta]')), aspetta(riduci ? 200 : 1100)]);
  await Promise.race([pronto, aspetta(2400)]);

  loader.classList.add('is-via');
  if (!riduci && destinazione) {
    const da = logo.getBoundingClientRect();
    const a = destinazione.getBoundingClientRect();
    const scala = a.width / da.width;
    await logo.animate(
      [{ transform: 'translate(0, 0) scale(1)' }, { transform: `translate(${a.left - da.left}px, ${a.top - da.top}px) scale(${scala})` }],
      { duration: 950, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'forwards' },
    ).finished;
  } else {
    await logo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).finished;
  }
  radice.classList.remove('is-caricando');            // il logo dell'header compare nello stesso frame
  requestAnimationFrame(() => requestAnimationFrame(() => loader.remove()));
}

/* --- i prodotti: filtri e scheda nel dialog, come nella home --------------- */
function avviaProdotti() {
  const griglia = document.querySelector('[data-binario]');
  const filtri = document.querySelector('[data-filtri]');
  if (griglia && filtri) {
    filtri.hidden = false;
    const bottoni = [...filtri.querySelectorAll('[data-filtro]')];
    const voci = [...griglia.querySelectorAll('.referenza')];
    const applica = (filtro) => voci.forEach((voce) => { voce.hidden = filtro !== 'tutte' && voce.dataset.gruppo !== filtro; });
    const iniziale = bottoni.find((bottone) => bottone.getAttribute('aria-pressed') === 'true');
    if (iniziale) applica(iniziale.dataset.filtro);
    bottoni.forEach((bottone) => bottone.addEventListener('click', () => {
      bottoni.forEach((altro) => altro.setAttribute('aria-pressed', String(altro === bottone)));
      applica(bottone.dataset.filtro);
      if (!riduci) {
        voci.filter((voce) => !voce.hidden).forEach((voce, k) => voce.animate(
          [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }],
          { duration: 450, delay: k * 40, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' },
        ));
      }
    }));
  }

  const dialog = document.querySelector('[data-dialog]');
  if (!dialog || typeof dialog.showModal !== 'function') {
    radice.classList.remove('js');   // senza dialog la scheda si apre dentro la card
    return;
  }
  const titolo = dialog.querySelector('[data-scheda-titolo]');
  document.querySelectorAll('[data-scheda] > summary').forEach((summary) => summary.addEventListener('click', (evento) => {
    evento.preventDefault();
    const card = summary.closest('.referenza-card');
    const busta = card.querySelector('.busta').cloneNode(true);
    busta.classList.remove('busta--card');
    const img = busta.querySelector('img');
    img.src = '../assets/img/pack-finestre.webp';
    img.removeAttribute('loading');
    dialog.querySelector('[data-scheda-pack]').replaceChildren(busta);
    const stato = card.querySelector('.referenza-stato');
    const slotStato = dialog.querySelector('[data-scheda-stato]');
    slotStato.textContent = stato.textContent;
    slotStato.className = stato.className;
    titolo.textContent = card.querySelector('.referenza-nome').textContent;
    dialog.querySelector('[data-scheda-voci]').replaceChildren(card.querySelector('.scheda-voci').cloneNode(true));
    dialog.showModal();
  }));
  dialog.querySelector('[data-chiudi]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (evento) => { if (evento.target === dialog) dialog.close(); });
}

/* ==========================================================================
   ACQUA TRA DUE IMMAGINI — un fronte d'acqua che parte dal centro e scopre la
   seconda immagine: bordo che piega la foto come una lente, un riflesso chiaro
   e un alone d'oro sfumato. Lo stesso linguaggio della hero, in un cerchio.
   Usata per il piatto che si riempie (guidata dallo scroll) e per l'oblò delle
   ricette (guidata dal tempo). Disegna solo quando cambia qualcosa.
   ========================================================================== */
const ACQUA_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uDa;
  uniform sampler2D uA;
  uniform float uProgresso;  // 0 = solo la prima immagine, 1 = solo la seconda
  uniform vec2 uCentro;      // da dove parte l'acqua, 0..1
  uniform float uTempo;
  uniform vec3 uOro;
  uniform vec3 uFondo;       // il colore attorno a un'immagine "contenuta"
  uniform float uBox;        // larghezza / altezza del contenitore
  uniform vec2 uAspetti;     // larghezza / altezza delle due immagini
  uniform vec2 uZoom;        // 0 = copre tutto; > 0 = alta questa frazione, al centro
  uniform vec2 uMouse;       // dove sta il cursore, 0..1
  uniform float uTocco;      // 0 = cursore fuori, 1 = cursore sopra
  varying vec2 vUv;
  ${SIMPLEX}

  vec2 adatta(vec2 uv, float aspetto, float zoom) {
    vec2 c = uv - 0.5;
    if (zoom > 0.0) return c * vec2(uBox / (aspetto * zoom), 1.0 / zoom) + 0.5;
    return (uBox > aspetto) ? c * vec2(1.0, aspetto / uBox) + 0.5 : c * vec2(uBox / aspetto, 1.0) + 0.5;
  }
  vec3 leggi(sampler2D mappa, vec2 uv, float aspetto, float zoom) {
    vec2 q = adatta(uv, aspetto, zoom);
    vec3 colore = texture(mappa, clamp(q, 0.0, 1.0)).rgb;
    float fuori = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
    return mix(uFondo, colore, fuori);
  }

  void main() {
    vec2 dal = (vUv - uCentro) * vec2(uBox, 1.0);
    float raggio = length(dal);
    vec2 direzione = dal / max(raggio, 1e-4);
    float increspatura = snoise(vUv * 3.4 + uTempo * 0.12) * 0.05 + snoise(vUv * 9.0 - uTempo * 0.2) * 0.02;
    float fronte = uProgresso * 0.95 - raggio + increspatura;   // > 0 dentro l'acqua
    float dentro = smoothstep(0.0, 0.012, fronte);
    float lente = exp(-abs(fronte) * 38.0);

    vec2 piega = direzione * lente * 0.045;
    // la goccia sotto il cursore: ingrandisce come una lente e fa due cerchi che si allargano
    vec2 dm = (vUv - uMouse) * vec2(uBox, 1.0);
    float rm = length(dm);
    float goccia = exp(-rm * rm / 0.014) * uTocco;
    float cerchi = sin(rm * 70.0 - uTempo * 5.0) * exp(-rm * 9.0) * uTocco;
    piega += -dm * goccia * 0.45 + (dm / max(rm, 1e-4)) * cerchi * 0.004;
    vec3 prima = leggi(uDa, vUv + piega * 0.5, uAspetti.x, uZoom.x);
    vec3 dopo = leggi(uA, vUv - piega, uAspetti.y, uZoom.y);
    vec3 colore = mix(prima, dopo, dentro);

    // riflesso del menisco (luce dall'alto a sinistra) e alone d'oro sfumato appena fuori
    float riflesso = lente * pow(max(dot(direzione, normalize(vec2(-0.6, 0.75))), 0.0), 3.0);
    colore = mix(colore, vec3(1.0), riflesso * 0.5);
    float alone = smoothstep(-0.16, 0.0, fronte) * (1.0 - dentro);
    colore = mix(colore, uOro, alone * alone * 0.28);
    float bordoGoccia = exp(-pow((rm - 0.11) / 0.035, 2.0)) * uTocco;
    colore = mix(colore, vec3(1.0), bordoGoccia * 0.12 * max(dot(dm / max(rm, 1e-4), vec2(-0.6, 0.75)), 0.0));
    colore = mix(colore, uOro, bordoGoccia * 0.1);
    gl_FragColor = vec4(colore, 1.0);
  }
`;

class AcquaTransizione {
  constructor(contenitore, sorgenti, { centro = [0.5, 0.5], zoom = [] } = {}) {
    this.contenitore = contenitore;
    this.sorgenti = sorgenti;
    this.centro = centro;
    this.zoom = zoom;          // per ogni immagine: 0 copre, > 0 sta dentro alta quella frazione
    this.texture = [];
  }

  async init() {
    this.renderer = new WebGLRenderer({ antialias: false, alpha: false });
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.materiale = new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: ACQUA_FRAGMENT, blending: NoBlending,
      uniforms: {
        uDa: { value: null }, uA: { value: null }, uProgresso: { value: 0 },
        uCentro: { value: new Vector2(...this.centro) }, uTempo: { value: 0 }, uOro: { value: COLORI.oro },
        uFondo: { value: COLORI.velluto }, uBox: { value: 1 }, uAspetti: { value: new Vector2(1, 1) }, uZoom: { value: new Vector2(0, 0) },
        uMouse: { value: new Vector2(0.5, 0.5) }, uTocco: { value: 0 },
      },
    });
    this.scena = new Scene();
    this.scena.add(new Mesh(new PlaneGeometry(2, 2), this.materiale));
    const loader = new TextureLoader();
    this.texture = await Promise.all(this.sorgenti.map((src) => loader.loadAsync(src)));
    this.materiale.uniforms.uDa.value = this.texture[0];
    this.materiale.uniforms.uA.value = this.texture[1] ?? this.texture[0];
    this.ridimensiona = () => {
      const largo = this.contenitore.clientWidth;
      const alto = this.contenitore.clientHeight || largo;
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      this.renderer.setSize(largo, alto, false);
      this.materiale.uniforms.uBox.value = largo / alto;
      this.disegna();
    };
    addEventListener('resize', this.ridimensiona);
    this.contenitore.appendChild(this.canvas);
    this.ridimensiona();
    return this;
  }

  disegna() {
    this.materiale.uniforms.uTempo.value = performance.now() / 1000;
    this.renderer.render(this.scena, this.camera);
  }

  imposta(progresso, da, a) {
    const u = this.materiale.uniforms;
    const aspetto = (t) => t.image.width / t.image.height;
    if (da !== undefined) { u.uDa.value = this.texture[da]; this.indici = [da, this.indici?.[1] ?? 1]; }
    if (a !== undefined) { u.uA.value = this.texture[a]; this.indici = [this.indici?.[0] ?? 0, a]; }
    const [i, j] = this.indici ?? [0, 1];
    u.uAspetti.value.set(aspetto(this.texture[i]), aspetto(this.texture[Math.min(j, this.texture.length - 1)]));
    u.uZoom.value.set(this.zoom[i] ?? 0, this.zoom[j] ?? 0);
    u.uProgresso.value = progresso;
    this.disegna();
  }

  // passaggio a tempo da un'immagine all'altra, interrompibile: riparte da dove è
  vai(da, a, durata = 1100) {
    cancelAnimationFrame(this.corsa);
    const inizio = performance.now();
    const passo = (ora) => {
      const t = Math.min((ora - inizio) / durata, 1);
      const morbido = 1 - Math.pow(1 - t, 3);
      this.imposta(morbido * 1.25, da, a);
      if (t < 1) this.corsa = requestAnimationFrame(passo);
    };
    this.corsa = requestAnimationFrame(passo);
  }

  // il cursore sopra la foto muove l'acqua: si disegna solo finché la goccia è viva
  abilitaMouse() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return this;
    const u = this.materiale.uniforms;
    const bersaglio = new Vector2(0.5, 0.5);
    let tocco = 0;
    const giro = () => {
      u.uMouse.value.lerp(bersaglio, 0.14);
      u.uTocco.value += (tocco - u.uTocco.value) * 0.08;
      this.disegna();
      this.giroMouse = u.uTocco.value > 0.002 || tocco ? requestAnimationFrame(giro) : 0;
    };
    const avvia = () => { if (!this.giroMouse) this.giroMouse = requestAnimationFrame(giro); };
    this.contenitore.addEventListener('pointermove', (evento) => {
      const box = this.contenitore.getBoundingClientRect();
      bersaglio.set((evento.clientX - box.left) / box.width, 1 - (evento.clientY - box.top) / box.height);
      if (!tocco) u.uMouse.value.copy(bersaglio);
      tocco = 1; avvia();
    });
    this.contenitore.addEventListener('pointerleave', () => { tocco = 0; avvia(); });
    return this;
  }

  dispose() {
    cancelAnimationFrame(this.corsa);
    cancelAnimationFrame(this.giroMouse);
    removeEventListener('resize', this.ridimensiona);
    this.texture.forEach((texture) => texture.dispose());
    this.materiale.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
const haWebGL = () => !!document.createElement('canvas').getContext('webgl2');

/* --- I PRODOTTI: un carosello libero. Si trascina col mouse o si scorre di lato;
   lo scroll verticale della pagina non viene mai trattenuto ---------------------------- */
function avviaScaffale() {
  const scaffale = document.querySelector('[data-scaffale]');
  if (!scaffale) return null;
  const fila = scaffale.querySelector('[data-scaffale-fila]');
  const banco = scaffale.querySelector('[data-banco]');
  const barra = scaffale.querySelector('[data-scaffale-barra]');
  const carte = [...fila.querySelectorAll('.t3-prodotto-card')];
  const frecce = [...scaffale.querySelectorAll('[data-scaffale-passo]')];

  // le frecce spostano il banco di circa due buste alla volta (una sul telefono)
  frecce.forEach((freccia) => freccia.addEventListener('click', () => {
    const prima = fila.querySelector('.t3-prodotto');
    const larghezza = prima ? prima.getBoundingClientRect().width + (parseFloat(getComputedStyle(fila).columnGap) || 0) : fila.clientWidth / 3;
    const buste = fila.clientWidth > 900 ? 2 : 1;
    fila.scrollBy({ left: Number(freccia.dataset.scaffalePasso) * larghezza * buste, behavior: riduci ? 'auto' : 'smooth' });
  }));

  // ogni busta si gira e si rimpicciolisce con la distanza dal centro del carosello
  const aggiorna = () => {
    const corsa = Math.max(fila.scrollWidth - fila.clientWidth, 1);
    const p = fila.scrollLeft / corsa;
    if (barra) barra.style.setProperty('--avanza', p.toFixed(4));
    frecce.forEach((freccia) => {
      const passo = Number(freccia.dataset.scaffalePasso);
      freccia.disabled = passo < 0 ? fila.scrollLeft < 4 : fila.scrollLeft > corsa - 4;
    });
    if (riduci) return;
    const centro = fila.getBoundingClientRect().left + fila.clientWidth / 2;
    carte.forEach((carta) => {
      const box = carta.getBoundingClientRect();
      const k = Math.max(-1, Math.min(1, (box.left + box.width / 2 - centro) / (fila.clientWidth * 0.6)));
      carta.style.setProperty('--ry', `${(-k * 26).toFixed(2)}deg`);
      carta.style.setProperty('--sc', (1 - Math.abs(k) * 0.18).toFixed(3));
      carta.style.setProperty('--op', (1 - Math.abs(k) * 0.5).toFixed(3));
    });
  };
  // la striscia dei disegni resta ferma e passa a metà altezza delle buste, su desktop e sul telefono
  const striscia = scaffale.querySelector('.t3-banco');
  const allineaStriscia = () => {
    const busta = fila.querySelector('.busta--card');
    if (!striscia || !busta) return;
    const fissa = striscia.offsetParent || scaffale;
    const r = busta.getBoundingClientRect();
    const centro = (r.top + r.bottom) / 2 - fissa.getBoundingClientRect().top;
    striscia.style.top = `${centro.toFixed(1)}px`;
  };
  new ResizeObserver(allineaStriscia).observe(fila);   // anche quando le immagini pigre arrivano
  allineaStriscia();

  let inCoda = false;
  fila.addEventListener('scroll', () => { if (!inCoda) { inCoda = true; requestAnimationFrame(() => { inCoda = false; aggiorna(); }); } }, { passive: true });
  addEventListener('resize', aggiorna);

  // trascinare col mouse (il dito e il trackpad scorrono già da soli)
  let partenza = null;
  let mosso = false;
  fila.addEventListener('pointerdown', (evento) => {
    if (evento.pointerType !== 'mouse' || evento.button !== 0) return;
    partenza = { x: evento.clientX, sinistra: fila.scrollLeft };
    mosso = false;
  });
  addEventListener('pointermove', (evento) => {
    if (!partenza) return;
    const dx = evento.clientX - partenza.x;
    if (!mosso && Math.abs(dx) > 6) { mosso = true; fila.classList.add('is-trascinata'); }
    if (mosso) fila.scrollLeft = partenza.sinistra - dx;
  });
  addEventListener('pointerup', () => {
    if (!partenza) return;
    partenza = null;
    fila.classList.remove('is-trascinata');   // la calamita riporta la busta più vicina al centro
  });
  // dopo un trascinamento il clic non deve aprire la scheda
  fila.addEventListener('click', (evento) => { if (mosso) { evento.preventDefault(); evento.stopPropagation(); mosso = false; } }, true);

  aggiorna();
  return null;
}

/* --- L'ATELIER: la sezione resta ferma; materia prima, ricetta, piatto passano con l'acqua --- */
function avviaPiatto() {
  const scena = document.querySelector('[data-piatto-scena]');
  if (!scena) return null;
  const foto = scena.querySelector('[data-piatto]');
  const immagini = [...scena.querySelectorAll('[data-piatto-img]')];
  const pilastri = [...scena.querySelectorAll('[data-fase]')];
  const anello = scena.querySelector('[data-anello-atelier]');
  const voci = [...scena.querySelectorAll('[data-anello-voce]')];
  const oblo = scena.querySelector('[data-atelier-palco]');
  const segno = scena.querySelector('[data-atelier-segno]');
  // sul telefono i tre tempi vanno sotto l'oblò, nello stesso blocco fermo; su desktop tornano nella colonna del testo
  const elenco = scena.querySelector('.t3-pilastri');
  const colonnaTesto = scena.querySelector('.t3-atelier-testo');
  const telefono = matchMedia('(max-width: 860px)');
  const sistemaElenco = () => (telefono.matches ? oblo : colonnaTesto).appendChild(elenco);
  sistemaElenco();
  telefono.addEventListener('change', sistemaElenco);
  const limita = (v) => Math.min(Math.max(v, 0), 1);
  let acqua = null;
  if (!riduci && haWebGL()) {
    new AcquaTransizione(foto, immagini.map((img) => img.src)).init()
      .then((istanza) => { acqua = istanza.abilitaMouse(); foto.classList.add('is-acqua'); aggiorna(); });
  }
  const aggiorna = () => {
    const box = scena.getBoundingClientRect();
    const fermo = innerWidth > 860;
    // su desktop la sezione resta ferma; sul telefono restano fermi l'oblò e i tre tempi:
    // il conto parte quando l'oblò si aggancia in alto e dura una volta e mezza lo schermo
    const p = fermo
      ? limita(-box.top / Math.max(scena.offsetHeight - innerHeight, 1))
      : limita((parseFloat(getComputedStyle(oblo).top) - segno.getBoundingClientRect().top) / (innerHeight * 1.3));
    const t = limita((p - 0.12) / 0.3) + limita((p - 0.55) / 0.3);
    const da = Math.min(Math.floor(t), 1);
    if (acqua) acqua.imposta((t - da) * 1.25, da, da + 1);
    const attivo = t < 0.5 ? 0 : t < 1.5 ? 1 : 2;
    immagini.forEach((img, i) => img.classList.toggle('is-attiva', i === attivo));
    pilastri.forEach((voce, i) => voce.classList.toggle('is-attiva', i === attivo));
    // l'anello porta in alto il tempo attivo (un terzo di giro per ognuno)
    voci.forEach((voce, i) => voce.classList.toggle('is-attiva', i === attivo));
    if (anello) anello.style.setProperty('--giro-atelier', `${-attivo * 120}deg`);
  };
  return aggiorna;
}

/* --- un solo ascoltatore di scroll per tutti i gesti, un aggiornamento per frame --- */
function avviaScorrimento(aggiornamenti) {
  const anello = document.querySelector('[data-anello]');
  const limita = (v) => Math.min(Math.max(v, 0), 1);
  let inCoda = false;
  const aggiorna = () => {
    inCoda = false;
    aggiornamenti.forEach((fn) => fn && fn());
    if (riduci) return;
    if (anello) anello.style.setProperty('--giro', (scrollY / 4000).toFixed(4));
  };
  addEventListener('scroll', () => { if (!inCoda) { inCoda = true; requestAnimationFrame(aggiorna); } }, { passive: true });
  addEventListener('resize', aggiorna);
  aggiorna();
}

/* --- LE RICETTE: una riga aperta alla volta, la foto cambia con l'acqua; da sole avanzano --- */
function avviaRicette() {
  const sezione = document.querySelector('[data-ricette]');
  if (!sezione) return;
  const righe = [...sezione.querySelectorAll('[data-ric]')];
  const foto = [...sezione.querySelectorAll('[data-ricette-img]')];
  const lista = sezione.querySelector('[data-ric-lista]');
  const contenitore = sezione.querySelector('[data-ricette-foto]');
  const DURATA = 6000;
  let attiva = 0;
  let acqua = null;
  let timer = 0;
  lista.style.setProperty('--durata', `${DURATA}ms`);

  const mostra = (indice) => {
    if (indice === attiva) return;
    if (acqua) acqua.vai(attiva, indice, 1300);
    foto[attiva].classList.remove('is-attiva'); righe[attiva].classList.remove('is-attiva');
    foto[indice].classList.add('is-attiva'); righe[indice].classList.add('is-attiva');
    attiva = indice;
  };
  const programma = () => {
    clearTimeout(timer);
    if (riduci) return;
    timer = setTimeout(() => { mostra((attiva + 1) % righe.length); programma(); }, DURATA);
  };
  righe.forEach((riga, indice) => {
    riga.querySelector('.t3-ric-testa').addEventListener('click', () => { mostra(indice); programma(); });
    riga.addEventListener('pointerenter', () => { if (matchMedia('(hover: hover)').matches) mostra(indice); });
  });
  lista.addEventListener('pointerenter', () => { clearTimeout(timer); lista.classList.add('is-in-pausa'); });
  lista.addEventListener('pointerleave', () => {
    lista.classList.remove('is-in-pausa');
    righe[attiva].classList.remove('is-attiva'); void righe[attiva].offsetWidth; righe[attiva].classList.add('is-attiva');
    programma();
  });
  new IntersectionObserver(([voce]) => { if (voce.isIntersecting) programma(); else clearTimeout(timer); }, { threshold: 0.3 }).observe(lista);

  if (!riduci && haWebGL() && matchMedia('(min-width: 861px)').matches) {
    // l'acqua entra dal lato del menù
    new AcquaTransizione(contenitore, foto.map((img) => img.src), { centro: [-0.05, 0.5] }).init().then((istanza) => {
      acqua = istanza.abilitaMouse();
      acqua.imposta(0, attiva, attiva);
      contenitore.classList.add('is-acqua');
    });
  }
}

/* --- I VALORI: sui telefoni (niente hover) si riempie il riquadro al centro dello schermo --- */
function avviaValori() {
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const voci = document.querySelectorAll('.valore-voce');
  const osservatore = new IntersectionObserver((elenco) => elenco.forEach((voce) => voce.target.classList.toggle('is-piena', voce.isIntersecting)), { rootMargin: '-45% 0px -45% 0px' });
  voci.forEach((voce) => osservatore.observe(voce));
}

/* --- hero: tre gesti sulla busta, al posto della macchia ----------------------
   La parte visiva è tutta in CSS (home-4.css, blocco HOME-4): qui si sceglie
   l'effetto, si passa al CSS la posizione del cursore e si gestisce il tocco. */
const EFFETTI = ['retro', 'piatto', 'luce'];
const EFFETTO_PREDEFINITO = 'retro';
const puntatoreFine = matchMedia('(hover: hover) and (pointer: fine)');

// l'effetto arriva dall'indirizzo (?effetto=retro|piatto|luce)
function effettoDallIndirizzo() {
  const richiesto = new URLSearchParams(location.search).get('effetto');
  return EFFETTI.includes(richiesto) ? richiesto : EFFETTO_PREDEFINITO;
}

class EffettoHero {
  constructor(hero) {
    this.hero = hero;
    this.box = hero.querySelector(SELECTORS.bustaBox);
    this.giro = hero.querySelector(SELECTORS.bustaGiro);
    this.alMuovere = this.alMuovere.bind(this);
    this.alUscire = this.alUscire.bind(this);
    this.alTocco = this.alTocco.bind(this);
  }

  init() {
    if (!this.box || !this.giro) return;
    this.imposta(effettoDallIndirizzo());
    this.avviaProposte();
    this.giro.addEventListener('click', this.alTocco);
    if (!riduci && puntatoreFine.matches) {
      this.hero.addEventListener('pointermove', this.alMuovere);
      this.hero.addEventListener('pointerleave', this.alUscire);
    }
    this.hero.classList.add('is-fluido');   // da qui l'invito sotto la busta è visibile
  }

  imposta(effetto) {
    this.hero.dataset.effetto = effetto;
    this.hero.classList.remove('is-girata', 'is-aperta', 'is-provato');
    this.alUscire();
  }

  // con ?proposte compare il selettore per mostrare i tre effetti al cliente
  avviaProposte() {
    const pannello = this.hero.querySelector(SELECTORS.proposte);
    if (!pannello || !new URLSearchParams(location.search).has('proposte')) return;
    pannello.hidden = false;
    const segna = () => pannello.querySelectorAll(SELECTORS.scegliEffetto).forEach((bottone) => {
      bottone.setAttribute('aria-pressed', String(bottone.dataset.scegliEffetto === this.hero.dataset.effetto));
    });
    pannello.addEventListener('click', (evento) => {
      const bottone = evento.target.closest(SELECTORS.scegliEffetto);
      if (!bottone) return;
      this.imposta(bottone.dataset.scegliEffetto);
      const indirizzo = new URL(location.href);
      indirizzo.searchParams.set('effetto', bottone.dataset.scegliEffetto);
      history.replaceState(null, '', indirizzo);
      segna();
    });
    segna();
  }

  // tocco o clic: sul telefono è l'unico modo di girare la busta o aprire il piatto
  alTocco() {
    const effetto = this.hero.dataset.effetto;
    if (effetto === 'retro') this.hero.classList.toggle('is-girata');
    if (effetto === 'piatto') this.hero.classList.toggle('is-aperta');
    this.hero.classList.add('is-provato');
  }

  // il cursore: posizione nella hero (-0.5…0.5) e, sopra la busta, la sua inclinazione
  alMuovere(evento) {
    const hero = this.hero.getBoundingClientRect();
    this.hero.style.setProperty('--px', ((evento.clientX - hero.left) / hero.width - 0.5).toFixed(3));
    this.hero.style.setProperty('--py', ((evento.clientY - hero.top) / hero.height - 0.5).toFixed(3));
    const busta = this.box.getBoundingClientRect();
    const sopra = evento.clientX > busta.left && evento.clientX < busta.right && evento.clientY > busta.top && evento.clientY < busta.bottom;
    this.hero.classList.toggle('is-sopra', sopra);
    if (sopra) {
      this.hero.classList.add('is-provato');
      this.hero.style.setProperty('--bx', ((evento.clientX - busta.left) / busta.width - 0.5).toFixed(3));
      this.hero.style.setProperty('--by', ((evento.clientY - busta.top) / busta.height - 0.5).toFixed(3));
    }
  }

  alUscire() {
    this.hero.classList.remove('is-sopra');
    ['--px', '--py', '--bx', '--by'].forEach((nome) => this.hero.style.removeProperty(nome));
  }

  dispose() {
    this.giro?.removeEventListener('click', this.alTocco);
    this.hero.removeEventListener('pointermove', this.alMuovere);
    this.hero.removeEventListener('pointerleave', this.alUscire);
  }
}

/* --- avvio: prima il loader, poi la hero (busta piccola, poi cresce), poi l'effetto --- */
function avviaEffettoHero() {
  const hero = document.querySelector(SELECTORS.hero);
  if (hero) new EffettoHero(hero).init();
}
avviaProdotti();
avviaScorrimento([avviaScaffale(), avviaPiatto()]);
avviaRicette();
avviaValori();
avviaLoader()
  .then(() => aspetta(riduci ? 0 : 1500))                       // il tempo di leggere FISH ATELIER, poi arriva la busta
  .then(() => { document.querySelector(SELECTORS.hero)?.classList.add('is-cresciuta'); return aspetta(riduci ? 0 : 1600); })
  .then(avviaEffettoHero);

/* --- header che si stacca dal fondo e grazie dopo l'invio del modulo ------ */
const header = document.querySelector('[data-header]');
if (header) {
  const aggiorna = () => header.classList.toggle('is-scrolled', scrollY > 24);
  addEventListener('scroll', aggiorna, { passive: true });
  aggiorna();
}
if (/grazie=1/.test(location.search)) document.querySelector('[data-grazie]')?.removeAttribute('hidden');

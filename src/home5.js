/* ==========================================================================
   HOME-5 — copia della home-4 dell'11/12 con la variante "gamberi" (ingredienti che fluttuano e diventano
   la busta), tolta dalla home principale perché non convinceva. Il resto è come la home-4 di quel giorno.
   HOME-4 — la hero di home-3 senza la macchia. Effetto scelto dal cliente: sipario + banco
   (su mobile un percorso senza sipario). Le altre proposte restano con ?effetto=banco | ricetta.
   Perché: il cliente ha bocciato la macchia e i primi tre gesti; la proposta
   "banco" è la sua richiesta (la busta scende tra i prodotti), le altre due
   raccontano la ricetta della busta e l'ingresso nell'Atelier.
   Il resto della pagina (Atelier, ricette) tiene le transizioni ad acqua di home-3.
   ========================================================================== */
import {
  CanvasTexture,
  WebGLRenderer, Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial,
  LinearFilter, TextureLoader, Vector2, Vector3, NoBlending,
} from 'three';

const SELECTORS = {
  hero: '[data-fluido]',
  busta: '[data-fluido-busta]',
  scritta: '[data-fluido-scritta]',
  bustaBox: '[data-busta-box]',
  testataProdotti: '[data-testata-prodotti]',
  ingredienti: '[data-ingredienti]',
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

/* --- hero: tre proposte di effetto ---------------------------------------------
   banco   — scorrendo, una copia della busta vola dalla hero al primo posto del
             carosello dei prodotti (i Gamberi sgusciati) e lì passa il testimone;
   ricetta — i pezzi della ricetta di questa busta (paccheri, gamberi, datterino)
             galleggiano intorno su piani diversi e seguono il cursore in profondità;
   sipario — (predefinito) la hero resta ferma per un tratto: il nome si apre, il fondo
             diventa velluto e la busta cresce; poi la busta vola nel banco come in "banco".
   La parte visiva sta in home-4.css (blocco HERO — tre proposte); qui si calcola
   il progresso dello scroll e la posizione del cursore. */
const EFFETTI = ['banco', 'ricetta', 'sipario'];
const EFFETTO_PREDEFINITO = 'sipario';
const puntatoreFine = matchMedia('(hover: hover) and (pointer: fine)');
const schermoStretto = matchMedia('(max-width: 860px)');
const ROTAZIONE_BUSTA = 6;           // gradi: la busta della hero è appoggiata storta (vedi .t3-busta)
const ARRIVO_NELLO_SCHERMO = 0.52;   // la busta si posa quando la card del banco ha il centro al 52% dello schermo
const DISSOLVENZA_ARRIVO = 0.1;
const IMMAGINE_BUSTA_BANCO = '../assets/img/hero/3d/busta-card-gamberi.webp';
const INIZIO_IMMERSIONE = 0.25;      // l'acqua parte a un quarto del volo…
const FINE_IMMERSIONE = 0.82;        // …e ha coperto tutta la busta prima dell'arrivo
// due modi di immergersi, da mostrare al cliente (pulsante in basso a sinistra, o ?acqua=basso|gamberi):
// basso  — la busta entra nell'acqua dal fondo: il centro dell'onda è lontano sotto la busta,
//          così il fronte sale quasi dritto. "prima" e "dopo" sono i progressi in cui il fronte
//          tocca il primo bordo e ha superato l'ultimo angolo (fronte = progresso·0.95 − distanza).
// gamberi — nella hero al posto della busta ci sono dei gamberi; scendendo, l'acqua sale dal basso
//            e li trasforma nella busta. `da` è l'indice della prima immagine dell'acqua.
const IMMERSIONI = {
  basso: { centro: [0.5, -0.6], prima: 0.5, dopo: 1.9, da: 0, nome: 'Dal basso' },
  gamberi: { centro: [0.5, -0.6], prima: 0.5, dopo: 1.9, da: 2, nome: 'Gamberi → busta' },
};
// gli ingredienti della hero vengono ridisegnati su una tela 2D col fondo velluto (la tela WebGL è opaca,
// e quando parte il volo il fondo della pagina è proprio il velluto): così l'acqua parte da come sono adesso
const LATO_TELA_INGREDIENTI = [768, 868];   // stesse proporzioni della busta
const VELLUTO = '#0A1A27';
const immersioneDallIndirizzo = () => {
  const richiesta = new URLSearchParams(location.search).get('acqua');
  return richiesta in IMMERSIONI ? richiesta : 'basso';
};

const limita01 = (valore) => Math.min(1, Math.max(0, valore));
const morbido = (valore) => valore * valore * (3 - 2 * valore);              // smoothstep
const tra = (da, a, quanto) => da + (a - da) * quanto;

function effettoDallIndirizzo() {
  const richiesto = new URLSearchParams(location.search).get('effetto');
  return EFFETTI.includes(richiesto) ? richiesto : EFFETTO_PREDEFINITO;
}

/* --- IngredientiFluttuanti ------------------------------------------------------
   Gli ingredienti della variante "gamberi": ognuno si muove per conto suo, come se stesse in acqua.
   Perché: con una sola animazione CSS uguale per tutti sembravano incollati allo sfondo.
   Ogni pezzo somma quattro spinte e le insegue con una molla (inerzia, niente scatti):
   - galleggiamento: una deriva lenta e una piccola oscillazione, con fasi e velocità sue;
   - cursore: si sposta verso il mouse, di più se è "vicino" (profondità --p);
   - scroll: resta un po' indietro quando si scorre e poi recupera (scia);
   - sipario: mentre la busta cresce gli ingredienti girano appena e si calmano, così quando parte il volo
     sono tutti dentro il riquadro della busta (sulla tela dell'acqua ciò che esce verrebbe tagliato).
   Un solo requestAnimationFrame; si ferma da solo se la hero è fuori schermo e non c'è un volo. */
const MOLLA_RIGIDITA = 0.045;        // quanto in fretta un pezzo insegue il suo bersaglio
const MOLLA_SMORZAMENTO = 0.86;      // quanto perde velocità a ogni fotogramma (sotto 1: niente oscillazioni infinite)
const CURSORE_SPOSTAMENTO = 46;      // px per un pezzo a profondità 1 quando il mouse è sul bordo della hero
const SCIA_SCROLL = 0.11;            // quanto la velocità di scroll (px/fotogramma) diventa ritardo
const SCIA_MASSIMA = 70;             // px
const CALMA_IN_VOLO = 0.2;           // a fine sipario e in volo i movimenti scendono al 20%: restano dentro la busta

class IngredientiFluttuanti {
  constructor(contenitore, hero) {
    this.contenitore = contenitore;
    this.hero = hero;
    this.cursore = { x: 0, y: 0 };
    this.ultimoScroll = scrollY;
    this.velocitaScroll = 0;
    this.attivo = false;
    this.calma = 1;
    this.giro = this.giro.bind(this);
    this.alMouse = this.alMouse.bind(this);
    this.pezzi = [...contenitore.querySelectorAll('.t4-ing')].map((elemento, indice) => {
      const stile = elemento.style;
      const caso = (n) => Math.abs(Math.sin((indice + 1) * 12.9898 * n) * 43758.5453) % 1;   // pseudo-casuale ma stabile
      return {
        elemento,
        foto: elemento.firstElementChild,
        profondita: parseFloat(stile.getPropertyValue('--p')) || 1,
        rotazioneBase: parseFloat(stile.getPropertyValue('--r')) || 0,
        dx: (parseFloat(stile.getPropertyValue('--x')) - 50) / 100,      // direzione dal centro del gruppo
        dy: (parseFloat(stile.getPropertyValue('--y')) - 50) / 100,
        fasi: [caso(1) * 6.28, caso(2) * 6.28, caso(3) * 6.28],
        ritmo: 0.75 + caso(4) * 0.6,
        verso: caso(5) > 0.5 ? 1 : -1,
        x: 0, y: 0, vx: 0, vy: 0, rotazione: 0,
      };
    });
  }

  init() {
    if (riduci || !this.pezzi.length) return this;
    addEventListener('pointermove', this.alMouse, { passive: true });
    this.attivo = true;
    requestAnimationFrame(this.giro);
    return this;
  }

  alMouse(evento) {
    const hero = this.hero.getBoundingClientRect();
    this.cursore.x = limita01((evento.clientX - hero.left) / hero.width) - 0.5;
    this.cursore.y = limita01((evento.clientY - hero.top) / Math.max(hero.height, innerHeight)) - 0.5;
  }

  // la rotazione totale del pezzo adesso (la base del ritaglio più quella del movimento), per ridisegnarlo
  rotazioneDi(foto) {
    const pezzo = this.pezzi.find((p) => p.foto === foto);
    return pezzo ? pezzo.rotazioneBase + pezzo.rotazione : 0;
  }

  giro(ora) {
    if (!this.attivo) return;
    requestAnimationFrame(this.giro);
    if (!this.hero.hasAttribute('data-gamberi')) return;
    const inVolo = this.hero.classList.contains('is-in-volo');
    if (!inVolo && this.hero.getBoundingClientRect().bottom < 0) return;   // fuori schermo: niente lavoro

    const scroll = scrollY;
    this.velocitaScroll += ((scroll - this.ultimoScroll) - this.velocitaScroll) * 0.25;
    this.ultimoScroll = scroll;
    const secondi = ora / 1000;
    const apertura = parseFloat(this.hero.style.getPropertyValue('--avvicina')) || 0;
    // più il sipario è avanti, più i pezzi si calmano; in volo restano calmi
    const calmaVoluta = inVolo ? CALMA_IN_VOLO : 1 - (1 - CALMA_IN_VOLO) * apertura;
    this.calma += (calmaVoluta - this.calma) * 0.08;
    const calma = this.calma;
    const scia = Math.max(-SCIA_MASSIMA, Math.min(SCIA_MASSIMA, this.velocitaScroll * SCIA_SCROLL * 8));   // scorrendo giù restano un po' indietro (più in basso)

    for (const pezzo of this.pezzi) {
      const p = pezzo.profondita;
      // dove vorrebbe stare: cursore + scia dello scroll + apertura del sipario
      const bersaglioX = this.cursore.x * p * CURSORE_SPOSTAMENTO * calma;
      const bersaglioY = (this.cursore.y * p * CURSORE_SPOSTAMENTO * 0.7 + scia * p) * calma;
      // molla: i pezzi lontani (p piccolo) sono più lenti, quelli vicini più reattivi
      const rigidita = MOLLA_RIGIDITA * (0.7 + 0.3 * p);
      pezzo.vx = (pezzo.vx + (bersaglioX - pezzo.x) * rigidita) * MOLLA_SMORZAMENTO;
      pezzo.vy = (pezzo.vy + (bersaglioY - pezzo.y) * rigidita) * MOLLA_SMORZAMENTO;
      pezzo.x += pezzo.vx;
      pezzo.y += pezzo.vy;
      // galleggiamento: deriva lenta su due assi e una piccola oscillazione, mai uguale tra i pezzi
      const t = secondi * pezzo.ritmo;
      const derivaX = Math.sin(t * 0.55 + pezzo.fasi[0]) * (5 + 5 * p) * calma;
      const derivaY = Math.cos(t * 0.42 + pezzo.fasi[1]) * (7 + 6 * p) * calma;
      pezzo.rotazione = Math.sin(t * 0.37 + pezzo.fasi[2]) * 6 * (0.4 + 0.6 * calma)
        + pezzo.vx * 0.9                                   // si inclina nel verso in cui si muove
        + pezzo.verso * apertura * 5 * p;                  // nel sipario gira appena, ognuno per il suo verso
      pezzo.elemento.style.transform = `translate3d(${(pezzo.x + derivaX).toFixed(2)}px, ${(pezzo.y + derivaY).toFixed(2)}px, 0) rotate(${pezzo.rotazione.toFixed(2)}deg)`;
    }
    this.dopoGiro?.(inVolo);
  }

  dispose() {
    this.attivo = false;
    removeEventListener('pointermove', this.alMouse);
  }
}

class EffettoHero {
  constructor(hero) {
    this.hero = hero;
    this.busta = hero.querySelector(SELECTORS.busta);
    this.box = hero.querySelector(SELECTORS.bustaBox);
    this.corsa = hero.closest('.t4-hero-corsa');
    this.cardArrivo = document.querySelector('.t3-scaffale-fila .busta--card');
    this.volante = null;
    this.inCoda = false;
    this.alMuovere = this.alMuovere.bind(this);
    this.alUscire = this.alUscire.bind(this);
    this.alloScroll = this.alloScroll.bind(this);
    this.misura = this.misura.bind(this);
  }

  init() {
    if (!this.busta || !this.box) return;
    this.scelto = effettoDallIndirizzo();
    this.imposta(this.effettoPerSchermo());
    // passando da desktop a mobile (o viceversa) cambia il gesto: sipario sopra gli 860px, percorso sotto
    schermoStretto.addEventListener('change', () => { scrollTo(0, 0); this.imposta(this.effettoPerSchermo()); });
    if (riduci) return;                               // con il movimento ridotto la hero resta ferma
    if (puntatoreFine.matches) {
      this.hero.addEventListener('pointermove', this.alMuovere);
      this.hero.addEventListener('pointerleave', this.alUscire);
    }
    addEventListener('scroll', this.alloScroll, { passive: true });
    addEventListener('resize', this.misura);
    this.misura();
  }

  // su mobile il sipario non ha spazio per respirare: la busta fa il percorso verso il banco
  effettoPerSchermo() {
    return this.scelto === 'sipario' && schermoStretto.matches ? 'percorso' : this.scelto;
  }

  imposta(effetto) {
    this.hero.dataset.effetto = effetto;
    this.hero.classList.add('is-fluido', 'is-pronta');
    this.alUscire();
    this.pulisci();
    requestAnimationFrame(() => { this.misura(); this.aggiorna(); });
  }

  /* --- misure: la busta della hero con lo scroll a zero, in coordinate della pagina --- */
  misura() {
    const rettangolo = this.box.getBoundingClientRect();
    this.partenza = {
      cx: rettangolo.left + rettangolo.width / 2,
      cy: rettangolo.top + rettangolo.height / 2 + scrollY,
      larghezza: this.box.offsetWidth,
      altezza: this.box.offsetHeight,
    };
    if (this.acquaBox) {
      this.acquaBox.style.width = `${this.partenza.larghezza}px`;
      this.acquaBox.style.height = `${this.partenza.altezza}px`;
      this.acqua.ridimensiona();
    }
    this.preparaAcqua();
    this.aggiorna();
  }

  alloScroll() {
    if (this.inCoda) return;
    this.inCoda = true;
    requestAnimationFrame(() => { this.inCoda = false; this.aggiorna(); });
  }

  aggiorna() {
    const effetto = this.hero.dataset.effetto;
    if (effetto === 'banco') this.aggiornaBanco();
    if (effetto === 'ricetta') this.aggiornaRicetta();
    if (effetto === 'sipario') this.aggiornaSipario();
    if (effetto === 'percorso') this.aggiornaPercorso();
  }

  /* --- 1. nel banco --- */
  aggiornaBanco() {
    if (!this.cardArrivo || !this.partenza) return;
    // la busta della hero sale con la pagina: parte da lì, storta come nella hero
    this.vola(0, {
      cx: this.partenza.cx,
      cy: this.partenza.cy - scrollY,
      scala: 1,
      rotazione: ROTAZIONE_BUSTA,
    });
  }

  // il volo comune a banco e sipario: da `da` (posizione nello schermo) alla prima card del carosello.
  // scrollInizio è lo scroll a cui il volo comincia; l'arrivo è quando la card ha il centro al 52% dello schermo.
  vola(scrollInizio, da) {
    const arrivo = this.cardArrivo.getBoundingClientRect();
    const centroArrivoPagina = arrivo.top + arrivo.height / 2 + scrollY;
    const scrollFinale = Math.max(scrollInizio + 1, centroArrivoPagina - innerHeight * ARRIVO_NELLO_SCHERMO);
    const progresso = limita01((scrollY - scrollInizio) / (scrollFinale - scrollInizio));

    if (progresso <= 0 || progresso >= 1) { this.atterra(progresso >= 1); return; }

    const posizioneArrivo = {
      cx: arrivo.left + arrivo.width / 2,
      cy: arrivo.top + arrivo.height / 2,
      scala: arrivo.height / this.partenza.altezza,
      rotazione: 0,
    };
    this.disegna(da, posizioneArrivo, morbido(progresso));
    this.immergi(progresso);
    this.sfumaInArrivo(progresso);
  }

  // mette la copia in volo a metà strada (quanto 0…1) tra due posizioni nello schermo;
  // quantoRapido, se c'è, guida spostamento orizzontale e scala più in fretta del verticale
  disegna(da, a, quanto, quantoRapido = quanto) {
    const volante = this.creaVolante();
    const cx = tra(da.cx, a.cx, quantoRapido);
    const cy = tra(da.cy, a.cy, quanto);
    const scala = tra(da.scala, a.scala, quantoRapido);
    const rotazione = tra(da.rotazione, a.rotazione, quanto);
    // scala e rotazione attorno al centro (transform-origin 50% 50%): basta portare il centro su cx, cy
    volante.style.transform = `translate(${(cx - this.partenza.larghezza / 2).toFixed(1)}px, ${(cy - this.partenza.altezza / 2).toFixed(1)}px) scale(${scala.toFixed(4)}) rotate(${rotazione.toFixed(2)}deg)`;
    this.hero.classList.add('is-in-volo');
  }

  // nell'ultimo tratto del volo la copia sfuma e la busta del banco compare sotto
  sfumaInArrivo(progresso) {
    const sfumatura = limita01((progresso - (1 - DISSOLVENZA_ARRIVO)) / DISSOLVENZA_ARRIVO);
    this.volante.style.opacity = String(1 - sfumatura);
    this.cardArrivo.style.opacity = String(sfumatura);
  }

  /* --- mobile: il percorso ---
     La busta lascia la hero verso sinistra prima che arrivi il testo, rientra da destra accanto al titolo dei prodotti (il sopratitolo va a capo e lascia il posto),
     esce di nuovo mentre passa il testo e rientra poco più in basso per posarsi nella prima card. Ogni tappa segue un elemento vero della pagina. */
  aggiornaPercorso() {
    const testata = document.querySelector(SELECTORS.testataProdotti);
    if (!this.cardArrivo || !this.partenza || !testata) return;
    const altezzaSchermo = innerHeight;
    const larghezzaSchermo = document.documentElement.clientWidth;
    const scroll = scrollY;

    const titolo = testata.getBoundingClientRect();
    const margine = titolo.left;                                // stesso margine a destra e a sinistra
    const card = this.cardArrivo.getBoundingClientRect();
    const centroTitolo = titolo.top + titolo.height / 2;
    const centroCard = card.top + card.height / 2;

    // le tappe, in pixel di scroll
    const scrollTitolo = Math.max(1, centroTitolo + scroll - altezzaSchermo * 0.4);
    const scrollEsceHero = Math.min(scrollTitolo * 0.5, altezzaSchermo * 0.28);
    const scrollEntraTitolo = Math.max(scrollEsceHero + 1, Math.min(scrollTitolo - 1, centroTitolo + scroll - altezzaSchermo * 0.75));
    const scrollUscita = scrollTitolo + altezzaSchermo * 0.22;
    const scrollRientro = Math.max(scrollUscita + 1, centroCard + scroll - altezzaSchermo * 0.85);
    const scrollArrivo = Math.max(scrollRientro + 1, centroCard + scroll - altezzaSchermo * ARRIVO_NELLO_SCHERMO);

    if (scroll <= 0 || scroll >= scrollArrivo) { this.atterra(scroll >= scrollArrivo); return; }

    const scalaTitolo = (titolo.height * 1.05) / this.partenza.altezza;
    const mezzaTitolo = (this.partenza.larghezza * scalaTitolo) / 2;
    const scalaCard = card.height / this.partenza.altezza;
    // quanto deve stare lontano dal bordo il centro perché la busta, girata e con l'ombra, sia tutta fuori
    const fuori = (scala, gradi) => {
      const angolo = Math.abs(gradi) * Math.PI / 180;
      const mezzaLarghezzaGirata = (this.partenza.larghezza * Math.cos(angolo) + this.partenza.altezza * Math.sin(angolo)) * scala / 2;
      return mezzaLarghezzaGirata + 40;
    };

    const tappe = {
      hero:     { cx: this.partenza.cx, cy: this.partenza.cy - scroll, scala: 1, rotazione: ROTAZIONE_BUSTA },
      // dalla hero esce a sinistra; poi rientra sempre da destra
      heroFuori: { cx: -fuori(1, -14), cy: this.partenza.cy - scroll, scala: 1, rotazione: -14 },
      entrata:  { cx: larghezzaSchermo + fuori(scalaTitolo, 10), cy: centroTitolo, scala: scalaTitolo, rotazione: 10 },
      titolo:   { cx: larghezzaSchermo - margine - mezzaTitolo, cy: centroTitolo, scala: scalaTitolo, rotazione: -4 },
      uscita:   { cx: larghezzaSchermo + fuori(scalaTitolo, 10), cy: centroTitolo, scala: scalaTitolo, rotazione: 10 },
      rientro:  { cx: larghezzaSchermo + fuori(scalaCard, 10), cy: centroCard, scala: scalaCard, rotazione: 10 },
      card:     { cx: card.left + card.width / 2, cy: centroCard, scala: scalaCard, rotazione: 0 },
    };

    this.cardArrivo.style.opacity = '0';
    if (scroll < scrollEsceHero) {
      // dalla hero esce a sinistra alla sua altezza, prima che arrivi il testo sotto
      this.disegna(tappe.hero, tappe.heroFuori, morbido(scroll / scrollEsceHero));
    } else if (scroll < scrollEntraTitolo) {
      this.disegna(tappe.heroFuori, tappe.heroFuori, 0);        // fuori schermo mentre passa il testo della hero
    } else if (scroll < scrollTitolo) {
      // rientra da destra accanto al titolo dei prodotti
      this.disegna(tappe.entrata, tappe.titolo, morbido((scroll - scrollEntraTitolo) / (scrollTitolo - scrollEntraTitolo)));
    } else if (scroll < scrollUscita) {
      this.disegna(tappe.titolo, tappe.uscita, morbido((scroll - scrollTitolo) / (scrollUscita - scrollTitolo)));
    } else if (scroll < scrollRientro) {
      this.disegna(tappe.uscita, tappe.uscita, 0);             // fuori schermo mentre passa il testo
    } else {
      const progresso = (scroll - scrollRientro) / (scrollArrivo - scrollRientro);
      this.disegna(tappe.rientro, tappe.card, morbido(progresso));
      this.sfumaInArrivo(progresso);
      return;
    }
    this.volante.style.opacity = '1';
  }

  creaVolante() {
    if (this.volante) return this.volante;
    // su desktop vola la copia ad acqua (si trasforma nella busta del banco); su mobile la foto
    if (this.acqua && this.hero.dataset.effetto !== 'percorso') {
      this.volante = this.acquaBox;
      this.volante.style.visibility = 'visible';
      this.cardArrivo.classList.add('t4-arrivo');
      return this.volante;
    }
    this.volante = this.busta.cloneNode();
    this.volante.removeAttribute('data-fluido-busta');
    this.volante.className = 't4-volante';
    this.volante.alt = '';
    this.volante.style.width = `${this.partenza.larghezza}px`;
    this.volante.style.height = `${this.partenza.altezza}px`;
    document.body.append(this.volante);
    this.cardArrivo.classList.add('t4-arrivo');
    return this.volante;
  }

  // la copia ad acqua resta pronta (nascosta) per il prossimo volo; la foto clonata si toglie
  togliVolante() {
    if (this.volante === this.acquaBox) this.acquaBox.style.visibility = 'hidden';
    else this.volante?.remove();
    this.volante = null;
  }

  /* --- l'immersione: durante la discesa la foto della busta si trasforma, con la stessa acqua
     delle foto dell'Atelier, nel disegno della busta del banco. Così all'arrivo non cambia di colpo.
     busta-card-gamberi.webp è la busta della prima card fotografata dalla pagina (stesse proporzioni
     della foto della hero, 768×870): se cambia lo stile delle card va rifatta. */
  async preparaAcqua() {
    if (this.acqua || this.acquaInCorso || riduci || schermoStretto.matches) return;
    this.acquaInCorso = true;
    const box = document.createElement('div');
    box.className = 't4-volante t4-volante--acqua';
    box.style.visibility = 'hidden';
    box.style.width = `${this.partenza.larghezza}px`;
    box.style.height = `${this.partenza.altezza}px`;
    document.body.append(box);
    try {
      this.srcBusta = this.busta.currentSrc || this.busta.src;
      // la terza immagine è un segnaposto: prima di ogni volo diventa la foto degli ingredienti (fotografaIngredienti)
      const acqua = await new AcquaTransizione(box, [this.srcBusta, IMMAGINE_BUSTA_BANCO, this.srcBusta]).init();
      this.acquaBox = box;
      this.acqua = acqua;
      const contenitore = this.hero.querySelector(SELECTORS.ingredienti);
      if (contenitore) {
        this.fluttuanti = new IngredientiFluttuanti(contenitore, this.hero).init();
        // in volo gli ingredienti continuano a muoversi anche sulla tela dell'acqua, non solo quando si scorre
        this.fluttuanti.dopoGiro = (inVolo) => {
          if (inVolo && this.volante === this.acquaBox && this.nomeImmersione === 'gamberi') {
            this.fotografaIngredienti();
            this.acqua.disegna();
          }
        };
      }
      this.scegliImmersione(immersioneDallIndirizzo());
      this.creaSceltaImmersione();
    } catch {
      box.remove();                                   // senza WebGL resta il volo con la foto
    }
  }

  scegliImmersione(nome) {
    this.immersione = IMMERSIONI[nome];
    this.nomeImmersione = nome;
    this.acqua.materiale.uniforms.uCentro.value.set(...this.immersione.centro);
    this.acqua.imposta(this.immersione.prima, this.immersione.da, 1);
    // nella hero: gli ingredienti al posto della busta
    this.hero.toggleAttribute('data-gamberi', nome === 'gamberi');
    this.aggiorna();
  }

  // il pulsante per passare da un'immersione all'altra (solo desktop, dove c'è l'acqua)
  creaSceltaImmersione() {
    const gruppo = document.createElement('div');
    gruppo.className = 't4-scelta-acqua';
    gruppo.setAttribute('role', 'group');
    gruppo.setAttribute('aria-label', 'Come si trasforma la busta');
    gruppo.innerHTML = '<span>Immersione</span>' + Object.entries(IMMERSIONI)
      .map(([chiave, { nome }]) => `<button type="button" data-immersione="${chiave}">${nome}</button>`).join('');
    const segna = () => gruppo.querySelectorAll('button').forEach((bottone) => {
      bottone.setAttribute('aria-pressed', String(bottone.dataset.immersione === this.nomeImmersione));
    });
    gruppo.addEventListener('click', (evento) => {
      const bottone = evento.target.closest('button');
      if (!bottone) return;
      this.scegliImmersione(bottone.dataset.immersione);
      const indirizzo = new URL(location.href);
      indirizzo.searchParams.set('acqua', bottone.dataset.immersione);
      history.replaceState(null, '', indirizzo);
      segna();
    });
    segna();
    document.body.append(gruppo);
  }

  // ridisegna gli ingredienti, dove sono in questo momento (galleggiamento e cursore compresi),
  // sulla tela che l'acqua trasforma nella busta del banco
  fotografaIngredienti() {
    const contenitore = this.hero.querySelector(SELECTORS.ingredienti);
    if (!contenitore) return;
    if (!this.telaIngredienti) {
      this.telaIngredienti = document.createElement('canvas');
      [this.telaIngredienti.width, this.telaIngredienti.height] = LATO_TELA_INGREDIENTI;
      this.texturaIngredienti = new CanvasTexture(this.telaIngredienti);
      this.texturaIngredienti.minFilter = LinearFilter;
      this.acqua.texture[2] = this.texturaIngredienti;
    }
    const tela = this.telaIngredienti;
    const pennello = tela.getContext('2d');
    pennello.fillStyle = VELLUTO;
    pennello.fillRect(0, 0, tela.width, tela.height);
    const riquadro = contenitore.getBoundingClientRect();
    const scalaPagina = riquadro.width / contenitore.offsetWidth;        // il sipario lo ingrandisce
    const daPaginaATela = tela.width / contenitore.offsetWidth;
    contenitore.querySelectorAll('.t4-ing').forEach((pezzo) => {
      const foto = pezzo.firstElementChild;
      const rettangolo = foto.getBoundingClientRect();
      const centroX = ((rettangolo.left + rettangolo.width / 2 - riquadro.left) / scalaPagina) * daPaginaATela;
      const centroY = ((rettangolo.top + rettangolo.height / 2 - riquadro.top) / scalaPagina) * daPaginaATela;
      const larghezza = foto.offsetWidth * daPaginaATela;
      const altezza = foto.offsetHeight * daPaginaATela;
      pennello.save();
      pennello.translate(centroX, centroY);
      pennello.rotate((this.fluttuanti ? this.fluttuanti.rotazioneDi(foto) : parseFloat(getComputedStyle(foto).rotate) || 0) * Math.PI / 180);
      pennello.drawImage(foto, -larghezza / 2, -altezza / 2, larghezza, altezza);
      pennello.restore();
    });
    this.texturaIngredienti.needsUpdate = true;
  }

  // quanto è immersa la busta, dal progresso del volo
  immergi(progresso) {
    if (this.volante !== this.acquaBox) return;
    if (this.nomeImmersione === 'gamberi') {
      this.fotografaIngredienti();
      this.acqua.imposta(this.immersione.prima, 2, 1);
    }
    const quanto = morbido(limita01((progresso - INIZIO_IMMERSIONE) / (FINE_IMMERSIONE - INIZIO_IMMERSIONE)));
    this.acqua.imposta(tra(this.immersione.prima, this.immersione.dopo, quanto));
    // i gamberi non hanno il bordo né l'ombra di una busta: compaiono quando la busta è quasi fatta
    this.acquaBox.classList.toggle('is-senza-busta', this.nomeImmersione === 'gamberi' && quanto < 0.85);
  }

  // prima della partenza o dopo l'arrivo non c'è nulla in volo: ognuno al suo posto
  atterra(arrivata) {
    this.togliVolante();
    this.hero.classList.remove('is-in-volo');
    if (this.cardArrivo) this.cardArrivo.style.opacity = arrivata ? '1' : '0';
    if (this.cardArrivo && !arrivata && scrollY <= 0) this.cardArrivo.style.opacity = '';
  }

  /* --- 2. la ricetta: con lo scroll i pezzi si allontanano e svaniscono --- */
  aggiornaRicetta() {
    const progresso = limita01(scrollY / (this.hero.offsetHeight * 0.7));
    this.hero.style.setProperty('--apertura', (1 + progresso * 0.9).toFixed(3));
    this.hero.style.setProperty('--visibile', (1 - progresso).toFixed(3));
    this.hero.classList.toggle('is-scorre', progresso > 0);
  }

  /* --- 3. sipario, poi nel banco ---
     Finché la hero è ferma, il titolo si apre, il fondo diventa velluto e la busta cresce e si raddrizza.
     Finita la corsa la hero riprende a scorrere: da lì la busta parte, ingrandita com'è, e vola nel banco. */
  aggiornaSipario() {
    if (!this.corsa) return;
    const corsa = Math.max(1, this.corsa.offsetHeight - innerHeight);
    const progresso = limita01((scrollY - this.corsa.offsetTop) / corsa);
    const stile = this.hero.style;
    stile.setProperty('--apri', morbido(limita01(progresso / 0.7)).toFixed(4));
    stile.setProperty('--buio', morbido(limita01((progresso - 0.15) / 0.6)).toFixed(4));
    stile.setProperty('--avvicina', morbido(limita01((progresso - 0.1) / 0.8)).toFixed(4));
    stile.setProperty('--svanisci', limita01(progresso / 0.35).toFixed(4));

    if (!this.cardArrivo || !this.partenza) return;
    // a fine corsa la busta è dritta (6° della hero − 6° del sipario): il suo rettangolo è la sua forma vera
    const busta = this.busta.getBoundingClientRect();
    this.vola(this.corsa.offsetTop + corsa, {
      cx: busta.left + busta.width / 2,
      cy: busta.top + busta.height / 2,
      scala: busta.height / this.partenza.altezza,
      rotazione: 0,
    });
  }

  // cambiando effetto si riparte puliti
  pulisci() {
    this.togliVolante();
    this.hero.classList.remove('is-in-volo', 'is-scorre');
    if (this.cardArrivo) this.cardArrivo.style.opacity = '';
    ['--apertura', '--visibile', '--apri', '--buio', '--avvicina', '--svanisci'].forEach((nome) => this.hero.style.removeProperty(nome));
  }

  // il cursore: posizione nella hero (-0.5…0.5), usata dai pezzi della ricetta
  alMuovere(evento) {
    const hero = this.hero.getBoundingClientRect();
    this.hero.style.setProperty('--px', ((evento.clientX - hero.left) / hero.width - 0.5).toFixed(3));
    this.hero.style.setProperty('--py', ((evento.clientY - hero.top) / hero.height - 0.5).toFixed(3));
  }

  alUscire() {
    this.hero.style.removeProperty('--px');
    this.hero.style.removeProperty('--py');
  }

  dispose() {
    this.pulisci();
    this.hero.removeEventListener('pointermove', this.alMuovere);
    this.hero.removeEventListener('pointerleave', this.alUscire);
    removeEventListener('scroll', this.alloScroll);
    removeEventListener('resize', this.misura);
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
  .then(() => aspetta(riduci ? 0 : 600))                        // un attimo per leggere FISH ATELIER, poi arriva la busta
  .then(() => { document.querySelector(SELECTORS.hero)?.classList.add('is-cresciuta'); return aspetta(riduci ? 0 : 900); })
  .then(avviaEffettoHero);

/* --- header che si stacca dal fondo e grazie dopo l'invio del modulo ------ */
const header = document.querySelector('[data-header]');
if (header) {
  const aggiorna = () => header.classList.toggle('is-scrolled', scrollY > 24);
  addEventListener('scroll', aggiorna, { passive: true });
  aggiorna();
}
if (/grazie=1/.test(location.search)) document.querySelector('[data-grazie]')?.removeAttribute('hidden');

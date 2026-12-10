/* ==========================================================================
   HOME-3 — "Dalla busta al piatto": la scia del cursore scopre il piatto pronto.

   Cosa fa: sopra la hero (busta al centro, FISH ATELIER grande dietro) un canvas
   WebGL trasparente disegna, solo dove passa il cursore, il piatto finito sul
   velluto, come visto attraverso una pozza d'acqua (rifrazione, riflesso, caustiche). La scia è un campo di densità simulato a bassa risoluzione
   (ping-pong di due render target): si sposta con la velocità del mouse,
   ondeggia con un rumore "curl" e si spegne in un paio di secondi.
   Perché: è il racconto del marchio in un gesto — la busta che diventa piatto —
   e un solo movimento forte invece di dieci animazioni tiepide.
   Assunzioni: [data-fluido] è la hero, contiene [data-fluido-busta] e
   [data-fluido-scritta]; senza WebGL o con reduced-motion resta la hero statica.
   ========================================================================== */
import {
  WebGLRenderer, Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial,
  WebGLRenderTarget, HalfFloatType, LinearFilter, TextureLoader, CanvasTexture,
  Vector2, Vector3, NoBlending, Timer,
} from 'three';

const SELECTORS = {
  hero: '[data-fluido]',
  busta: '[data-fluido-busta]',
  scritta: '[data-fluido-scritta]',
  testiChiari: '.t3-hero-testo',
  suggerimento: '[data-fluido-hint]',
};
const PIATTO_SRC = '../assets/img/hero/oblo-piena-1200.webp';
// nella foto il centro del piatto sta al 50% in orizzontale e al 28% dal basso
const PIATTO_FUOCO = new Vector2(0.5, 0.28);
const CARTA_CSS = '#EFEEDE';      // i testi dentro l'inchiostro
const ORO_CHIARO_CSS = '#C8B482'; // il corsivo dentro l'inchiostro
const SIM_LATO = 384;            // risoluzione della simulazione: abbastanza per un bordo netto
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
const SIM_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uPrev;
  uniform vec2 uMouse;       // posizione attuale, 0..1
  uniform vec2 uMousePrev;   // posizione al frame prima
  uniform float uForza;      // 0 quando il cursore è fermo
  uniform float uAspetto;    // larghezza / altezza della hero
  uniform float uRaggio;     // raggio del pennello, in altezze di hero
  uniform float uTempo;
  uniform float uDt;
  uniform vec2 uTexel;       // 1 / risoluzione della simulazione
  varying vec2 vUv;
  ${SIMPLEX}

  vec2 curl(vec2 p) {
    const float e = 0.01;
    float n1 = snoise(p + vec2(0.0, e));
    float n2 = snoise(p - vec2(0.0, e));
    float n3 = snoise(p + vec2(e, 0.0));
    float n4 = snoise(p - vec2(e, 0.0));
    return vec2(n1 - n2, n4 - n3) / (2.0 * e);
  }

  float distanzaSegmento(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b - a;
    float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    return length(p - (a + ab * t));
  }

  void main() {
    vec2 scala = vec2(uAspetto, 1.0);
    vec4 qui = texture(uPrev, vUv);
    // l'acqua si muove con la sua velocità e con un vortice lento: il bordo ondeggia anche da fermo
    vec2 vortice = curl(vUv * scala * 1.6 + uTempo * 0.06) * 0.0014;
    vec2 indietro = vUv - qui.gb * uDt * 1.3 - vortice;
    vec4 campo = texture(uPrev, indietro);
    // diffusione: la media dei vicini ammorbidisce il fronte come una goccia che si allarga
    vec4 vicini = (texture(uPrev, indietro + vec2(uTexel.x, 0.0)) + texture(uPrev, indietro - vec2(uTexel.x, 0.0))
                 + texture(uPrev, indietro + vec2(0.0, uTexel.y)) + texture(uPrev, indietro - vec2(0.0, uTexel.y))) * 0.25;
    campo = mix(campo, vicini, 0.12);   // poca diffusione: le forme restano nette

    float densita = campo.r * pow(0.972, uDt * 60.0);     // la scia si spegne in poco più di un secondo
    vec2 velocita = campo.gb * pow(0.94, uDt * 60.0);     // e non si allunga in tentacoli

    float d = distanzaSegmento(vUv * scala, uMousePrev * scala, uMouse * scala);
    float pennello = exp(-(d * d) / (uRaggio * uRaggio));
    densita += pennello * uForza * 0.85;
    velocita += (uMouse - uMousePrev) * pennello * 5.0 * uForza;

    gl_FragColor = vec4(min(densita, 1.6), velocita, 1.0);
  }
`;

// la composizione: dove passa il cursore la foto del piatto appare con un bordo netto;
// la forma viene trascinata dal fluido e, mentre l'inchiostro si consuma, si sbriciola nella grana
const MOSTRA_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uSim;
  uniform sampler2D uPiatto;
  uniform sampler2D uScritta;
  uniform vec2 uRisoluzione;   // px della hero
  uniform vec2 uCentro;        // px, dal basso a sinistra: dove cade il centro della foto
  uniform float uLato;         // px: lato della foto (quadrata)
  uniform float uTempo;
  uniform vec2 uTexel;         // passo della simulazione per il gradiente
  uniform vec3 uVelluto;
  uniform vec3 uCarta;
  uniform vec3 uInchiostro;
  uniform vec3 uOro;
  varying vec2 vUv;
  ${SIMPLEX}

  void main() {
    vec2 px = vUv * uRisoluzione;
    vec2 q = px / uRisoluzione.y;
    vec4 sim = texture(uSim, vUv);

    float inchiostro = sim.r;

    // grana a tre scale: finché l'inchiostro è pieno il bordo è netto,
    // quando si consuma la soglia mangia prima i punti "bassi" e la forma si sbriciola
    float grana = snoise(q * 3.2 + uTempo * 0.05) * 0.55 + snoise(q * 9.0 - uTempo * 0.08) * 0.3 + snoise(q * 24.0) * 0.15;
    float campo = inchiostro + grana * 0.17 * (1.0 - smoothstep(0.7, 1.3, inchiostro));

    // bordo netto, antialias di un pixel e mezzo
    const float SOGLIA = 0.42;
    float aa = fwidth(campo) * 1.5 + 1e-4;
    float svela = smoothstep(SOGLIA - aa, SOGLIA + aa, campo);

    // la foto si trascina appena con la velocità del fluido
    vec2 uvPiatto = (px - uCentro) / uLato + 0.5 - sim.gb * 0.018;
    vec3 piatto = texture(uPiatto, uvPiatto).rgb;
    float dentro = smoothstep(0.0, 0.1, uvPiatto.x) * smoothstep(1.0, 0.9, uvPiatto.x)
                 * smoothstep(0.0, 0.1, uvPiatto.y) * smoothstep(1.0, 0.9, uvPiatto.y);
    piatto = mix(uVelluto, piatto, dentro);

    // dentro la forma i testi della hero restano leggibili: la tela li ha già ridisegnati in chiaro
    vec4 scritta = texture(uScritta, vUv);
    vec3 colore = mix(piatto, scritta.rgb, scritta.a * 0.95);

    gl_FragColor = vec4(colore * svela, svela);
  }
`;

export class FluidReveal {
  constructor(hero) {
    this.hero = hero;
    this.busta = hero.querySelector(SELECTORS.busta);
    this.scritta = hero.querySelector(SELECTORS.scritta);
    this.mouse = new Vector2(0.5, 0.5);
    this.mousePrima = new Vector2(0.5, 0.5);
    this.bersaglio = new Vector2(0.5, 0.5);
    this.forza = 0;
    this.utenteAttivo = false;
    this.toccoSolo = matchMedia('(hover: none)').matches;
    this.inVista = true;
  }

  init() {
    this.renderer = new WebGLRenderer({ alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'fluido-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.hero.appendChild(this.canvas);

    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new PlaneGeometry(2, 2);
    const opzioniRT = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
    this.rtA = new WebGLRenderTarget(SIM_LATO, SIM_LATO, opzioniRT);
    this.rtB = new WebGLRenderTarget(SIM_LATO, SIM_LATO, opzioniRT);

    this.simMat = new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: SIM_FRAGMENT, blending: NoBlending,
      uniforms: {
        uPrev: { value: null }, uMouse: { value: this.mouse }, uMousePrev: { value: this.mousePrima },
        uForza: { value: 0 }, uAspetto: { value: 1 }, uRaggio: { value: 0.075 }, uTempo: { value: 0 }, uDt: { value: 1 / 60 },
        uTexel: { value: new Vector2(1 / SIM_LATO, 1 / SIM_LATO) },
      },
    });
    this.simScene = new Scene();
    this.simScene.add(new Mesh(quad, this.simMat));

    this.scrittaTex = new CanvasTexture(document.createElement('canvas'));
    this.mostraMat = new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: MOSTRA_FRAGMENT, blending: NoBlending, transparent: true,
      uniforms: {
        uSim: { value: null }, uPiatto: { value: null }, uScritta: { value: this.scrittaTex },
        uRisoluzione: { value: new Vector2() }, uCentro: { value: new Vector2() }, uLato: { value: 1 },
        uTempo: { value: 0 },
        uTexel: { value: new Vector2(1 / SIM_LATO, 1 / SIM_LATO) },
        uVelluto: { value: COLORI.velluto }, uCarta: { value: COLORI.carta }, uInchiostro: { value: COLORI.inchiostro }, uOro: { value: COLORI.oro },
      },
    });
    this.mostraScene = new Scene();
    this.mostraScene.add(new Mesh(quad, this.mostraMat));

    this.timer = new Timer();
    this.timer.connect(document);
    this.onPointer = this.onPointer.bind(this);
    this.onResize = this.onResize.bind(this);
    this.hero.addEventListener('pointermove', this.onPointer, { passive: true });
    this.hero.addEventListener('pointerdown', this.onPointer, { passive: true });
    addEventListener('resize', this.onResize);
    this.osservatore = new IntersectionObserver(([voce]) => { this.inVista = voce.isIntersecting; this.aggiornaLoop(); });
    this.osservatore.observe(this.hero);

    new TextureLoader().load(PIATTO_SRC, (texture) => {
      this.mostraMat.uniforms.uPiatto.value = texture;
      this.onResize();
      this.inizio = performance.now();
      this.aggiornaLoop();
      requestAnimationFrame(() => this.hero.classList.add('is-fluido'));
    });
    document.fonts.ready.then(() => this.disegnaScritta());
  }

  aggiornaLoop() {
    const attivo = this.inVista && this.mostraMat.uniforms.uPiatto.value;
    this.renderer.setAnimationLoop(attivo ? () => this.update() : null);
  }

  onPointer(evento) {
    const box = this.hero.getBoundingClientRect();
    this.bersaglio.set((evento.clientX - box.left) / box.width, 1 - (evento.clientY - box.top) / box.height);
    if (!this.utenteAttivo) { this.mouse.copy(this.bersaglio); this.mousePrima.copy(this.bersaglio); }
    this.utenteAttivo = true;
    this.ultimoInput = performance.now();
    this.hero.classList.add('is-provato');
  }

  // percorso automatico: all'arrivo, e in loop sui dispositivi senza hover, un otto intorno alla busta
  percorsoAutomatico(ora) {
    const t = (ora - this.inizio) / 1000;
    const periodo = 7;
    const fase = t % periodo;
    const giro = fase / 2.8;                       // 2,8 s di disegno, poi la scia si spegne
    if (giro > 1) return false;
    const angolo = giro * Math.PI * 2.2 + Math.floor(t / periodo) * 1.3;
    this.bersaglio.set(0.5 + Math.sin(angolo) * 0.17, 0.56 + Math.sin(angolo * 2) * 0.13);
    return true;
  }

  update() {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 1 / 30);
    const ora = performance.now();
    const inattivo = !this.utenteAttivo || ora - this.ultimoInput > 2600;
    let disegna = false;
    if (inattivo && (this.toccoSolo || ora - this.inizio < 3000) && !this.utenteAttivo) disegna = this.percorsoAutomatico(ora);
    if (this.toccoSolo && inattivo && this.utenteAttivo) disegna = this.percorsoAutomatico(ora);

    this.mousePrima.copy(this.mouse);
    // il pennello insegue il cursore con un filo di ritardo: il tratto resta morbido anche a scatti
    this.mouse.lerp(this.bersaglio, 1 - Math.pow(0.001, dt * 2.2));
    const passo = this.mouse.distanceTo(this.mousePrima);
    const forzaVoluta = (this.utenteAttivo && !inattivo) || disegna ? Math.min(passo * 90, 1) : 0;
    this.forza += (forzaVoluta - this.forza) * 0.35;

    const s = this.simMat.uniforms;
    s.uPrev.value = this.rtA.texture;
    s.uForza.value = this.forza;
    s.uTempo.value = this.timer.getElapsed();
    s.uDt.value = dt;
    this.renderer.setRenderTarget(this.rtB);
    this.renderer.render(this.simScene, this.camera);
    [this.rtA, this.rtB] = [this.rtB, this.rtA];

    const m = this.mostraMat.uniforms;
    m.uSim.value = this.rtA.texture;
    m.uTempo.value = this.timer.getElapsed();
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.mostraScene, this.camera);
  }

  onResize() {
    const box = this.hero.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio, 1.5);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(box.width, box.height, false);
    const m = this.mostraMat.uniforms;
    m.uRisoluzione.value.set(box.width * dpr, box.height * dpr);
    this.simMat.uniforms.uAspetto.value = box.width / box.height;
    this.simMat.uniforms.uRaggio.value = box.width < 700 ? 0.09 : 0.11;

    // il piatto si centra dove sta la busta, grande una volta e mezza la busta
    const busta = this.busta.getBoundingClientRect();
    const altezzaPiena = this.busta.offsetHeight;   // senza la scala: il piatto ha sempre la stessa misura
    const lato = Math.max(altezzaPiena * 1.9, box.height * 1.05) * dpr;
    const cx = (busta.left + busta.width / 2 - box.left) * dpr;
    const cy = (box.bottom - (busta.top + busta.height / 2)) * dpr;
    m.uLato.value = lato;
    m.uCentro.value.set(cx - (PIATTO_FUOCO.x - 0.5) * lato, cy - (PIATTO_FUOCO.y - 0.5) * lato);
    this.disegnaScritta();
  }

  // ridisegna "FISH ATELIER" nella stessa posizione del testo HTML, per mostrarlo chiaro dentro l'acqua
  disegnaScritta() {
    if (!this.scritta) return;
    const box = this.hero.getBoundingClientRect();
    const tela = this.scrittaTex.image;
    const scala = Math.min(devicePixelRatio, 1.5);
    tela.width = Math.round(box.width * scala);
    tela.height = Math.round(box.height * scala);
    const ctx = tela.getContext('2d');
    ctx.clearRect(0, 0, tela.width, tela.height);
    const stile = getComputedStyle(this.scritta);
    ctx.font = `${stile.fontStyle} ${stile.fontWeight} ${parseFloat(stile.fontSize) * scala}px ${stile.fontFamily}`;
    ctx.fillStyle = CARTA_CSS;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // ogni riga ha un segnaposto alto zero sulla linea di base: da lì si legge dove scrivere
    this.scritta.querySelectorAll('[data-riga]').forEach((riga) => {
      const r = riga.getBoundingClientRect();
      const base = riga.querySelector('[data-base]').getBoundingClientRect().bottom;
      ctx.fillText(riga.textContent.trim(), (r.left + r.width / 2 - box.left) * scala, (base - box.top) * scala);
    });
    ctx.textAlign = 'left';
    this.hero.querySelectorAll(SELECTORS.testiChiari).forEach((blocco) => this.scriviTesto(ctx, blocco, box, scala));
    this.scrittaTex.needsUpdate = true;
  }

  // riscrive un blocco di testo HTML parola per parola, esattamente dove il browser l'ha impaginato:
  // così le righe a capo, i corsivi e il maiuscoletto coincidono con il testo vero
  scriviTesto(ctx, blocco, box, scala) {
    const camminatore = document.createTreeWalker(blocco, NodeFilter.SHOW_TEXT);
    // un'ombra scura morbida: il testo chiaro resta leggibile anche sopra il bianco del piatto
    ctx.shadowColor = 'rgba(10, 26, 39, 0.65)';
    ctx.shadowBlur = 10 * scala;
    const intervallo = document.createRange();
    for (let nodo = camminatore.nextNode(); nodo; nodo = camminatore.nextNode()) {
      const genitore = nodo.parentElement;
      if (genitore.closest('.visually-hidden, .btn')) continue;   // il pulsante sta sopra l'acqua, non va ridisegnato
      const stile = getComputedStyle(genitore);
      const corpo = parseFloat(stile.fontSize) * scala;
      ctx.font = `${stile.fontStyle} ${stile.fontWeight} ${corpo}px ${stile.fontFamily}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = stile.letterSpacing === 'normal' ? '0px' : `${parseFloat(stile.letterSpacing) * scala}px`;
      ctx.fillStyle = genitore.closest('.t3-h1-corsivo') ? ORO_CHIARO_CSS : CARTA_CSS;
      const maiuscolo = stile.textTransform === 'uppercase';
      const parole = /\S+/g;
      for (let trovata = parole.exec(nodo.textContent); trovata; trovata = parole.exec(nodo.textContent)) {
        intervallo.setStart(nodo, trovata.index);
        intervallo.setEnd(nodo, trovata.index + trovata[0].length);
        const r = intervallo.getClientRects()[0];
        if (!r) continue;
        const parola = maiuscolo ? trovata[0].toUpperCase() : trovata[0];
        const ascesa = ctx.measureText(parola).fontBoundingBoxAscent ?? corpo * 0.8;
        ctx.fillText(parola, (r.left - box.left) * scala, (r.top - box.top) * scala + ascesa);
      }
    }
    // i link hanno la sottolineatura continua: una riga per ogni riga di testo del link
    blocco.querySelectorAll('a:not(.btn)').forEach((link) => {
      const stile = getComputedStyle(link);
      const corpo = parseFloat(stile.fontSize) * scala;
      ctx.font = `${stile.fontStyle} ${stile.fontWeight} ${corpo}px ${stile.fontFamily}`;
      const metrica = ctx.measureText(link.textContent.trim());
      const discesa = metrica.fontBoundingBoxDescent ?? corpo * 0.2;
      ctx.fillStyle = CARTA_CSS;
      for (const r of link.getClientRects()) {
        const base = (r.bottom - box.top) * scala - discesa;
        ctx.fillRect((r.left - box.left) * scala, base + corpo * 0.25, r.width * scala, Math.max(1, scala));
      }
    });
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.shadowBlur = 0;
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.hero.removeEventListener('pointermove', this.onPointer);
    this.hero.removeEventListener('pointerdown', this.onPointer);
    removeEventListener('resize', this.onResize);
    this.osservatore.disconnect();
    this.timer.dispose();
    [this.rtA, this.rtB].forEach((rt) => rt.dispose());
    this.simMat.dispose();
    this.mostraMat.dispose();
    this.mostraMat.uniforms.uPiatto.value?.dispose();
    this.scrittaTex.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}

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

/* --- avvio: prima il loader, poi la hero (busta piccola, poi cresce), poi il fluido --- */
function avviaFluido() {
  const hero = document.querySelector(SELECTORS.hero);
  if (!hero || riduci || !haWebGL()) return;
  new FluidReveal(hero).init();
}
avviaProdotti();
avviaScorrimento([avviaScaffale(), avviaPiatto()]);
avviaRicette();
avviaValori();
avviaLoader()
  .then(() => aspetta(riduci ? 0 : 1500))                       // il tempo di leggere FISH ATELIER, poi arriva la busta
  .then(() => { document.querySelector(SELECTORS.hero)?.classList.add('is-cresciuta'); return aspetta(riduci ? 0 : 1600); })
  .then(avviaFluido);

/* --- header che si stacca dal fondo e grazie dopo l'invio del modulo ------ */
const header = document.querySelector('[data-header]');
if (header) {
  const aggiorna = () => header.classList.toggle('is-scrolled', scrollY > 24);
  addEventListener('scroll', aggiorna, { passive: true });
  aggiorna();
}
if (/grazie=1/.test(location.search)) document.querySelector('[data-grazie]')?.removeAttribute('hidden');

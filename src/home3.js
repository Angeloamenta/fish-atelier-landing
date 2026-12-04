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
  suggerimento: '[data-fluido-hint]',
};
const PIATTO_SRC = '../assets/img/hero/oblo-piena-1200.webp';
// nella foto il centro del piatto sta al 50% in orizzontale e al 28% dal basso
const PIATTO_FUOCO = new Vector2(0.5, 0.28);
const SIM_LATO = 256;            // risoluzione della simulazione: la scia è morbida, non serve di più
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
    vec2 vortice = curl(vUv * scala * 1.6 + uTempo * 0.06) * 0.0016;
    vec2 indietro = vUv - qui.gb * uDt * 1.6 - vortice;
    vec4 campo = texture(uPrev, indietro);
    // diffusione: la media dei vicini ammorbidisce il fronte come una goccia che si allarga
    vec4 vicini = (texture(uPrev, indietro + vec2(uTexel.x, 0.0)) + texture(uPrev, indietro - vec2(uTexel.x, 0.0))
                 + texture(uPrev, indietro + vec2(0.0, uTexel.y)) + texture(uPrev, indietro - vec2(0.0, uTexel.y))) * 0.25;
    campo = mix(campo, vicini, 0.45);

    float densita = campo.r * pow(0.975, uDt * 60.0);
    vec2 velocita = campo.gb * pow(0.965, uDt * 60.0);

    float d = distanzaSegmento(vUv * scala, uMousePrev * scala, uMouse * scala);
    float pennello = exp(-(d * d) / (uRaggio * uRaggio));
    densita += pennello * uForza * 0.6;
    velocita += (uMouse - uMousePrev) * pennello * 9.0 * uForza;

    gl_FragColor = vec4(min(densita, 1.6), velocita, 1.0);
  }
`;

// la composizione: dentro l'acqua il piatto, visto come attraverso una lente d'acqua;
// sul bordo un riflesso chiaro (luce dall'alto a sinistra), un'ombra sottile e un alone d'oro molto sfumato
const MOSTRA_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uSim;
  uniform sampler2D uPiatto;
  uniform sampler2D uScritta;
  uniform vec2 uRisoluzione;   // px della hero
  uniform vec2 uCentro;        // px, dal basso a sinistra: dove cade il centro della foto
  uniform float uLato;         // px: lato della foto (quadrata)
  uniform float uTempo;
  uniform float uPiede;        // 0..1 dal basso: la fascia dei testi resta sempre leggibile
  uniform vec2 uTexel;         // passo della simulazione per il gradiente
  uniform vec3 uVelluto;
  uniform vec3 uCarta;
  uniform vec3 uInchiostro;
  uniform vec3 uOro;
  varying vec2 vUv;
  ${SIMPLEX}

  float altezza(vec2 uv, float rumore) {
    return (texture(uSim, uv).r + rumore) * smoothstep(uPiede, uPiede + 0.12, uv.y);
  }

  void main() {
    vec2 px = vUv * uRisoluzione;
    vec2 q = px / uRisoluzione.y;
    float rumore = (snoise(q * 2.6 + vec2(0.0, uTempo * 0.1)) * 0.6 + snoise(q * 7.0 - uTempo * 0.15) * 0.25) * 0.12;
    vec4 sim = texture(uSim, vUv);
    float campo = altezza(vUv, rumore);

    // la superficie dell'acqua: il gradiente del campo è la sua pendenza
    vec2 passo = uTexel * 2.0;
    float dx = altezza(vUv + vec2(passo.x, 0.0), rumore) - altezza(vUv - vec2(passo.x, 0.0), rumore);
    float dy = altezza(vUv + vec2(0.0, passo.y), rumore) - altezza(vUv - vec2(0.0, passo.y), rumore);
    vec3 normale = normalize(vec3(-dx * 6.0, -dy * 6.0, 1.0));

    float svela = smoothstep(0.33, 0.39, campo);
    float bordo = smoothstep(0.26, 0.36, campo) * (1.0 - smoothstep(0.42, 0.62, campo));

    // rifrazione: sul bordo la lente piega la foto; dentro ondeggia appena con la velocità
    vec2 uvPiatto = (px - uCentro) / uLato + 0.5 + normale.xy * 0.07 + sim.gb * 0.035;
    vec3 piatto = texture(uPiatto, uvPiatto).rgb;
    float dentro = smoothstep(0.0, 0.1, uvPiatto.x) * smoothstep(1.0, 0.9, uvPiatto.x)
                 * smoothstep(0.0, 0.1, uvPiatto.y) * smoothstep(1.0, 0.9, uvPiatto.y);
    piatto = mix(uVelluto, piatto, dentro);

    // caustiche: la luce che passa nell'acqua disegna reti chiare che si muovono
    float caustica = pow(1.0 - abs(snoise(q * 5.0 + normale.xy * 2.0 + uTempo * 0.25)), 6.0);
    piatto += caustica * 0.05;

    float scritta = texture(uScritta, vUv + normale.xy * 0.02).a;
    vec3 colore = mix(piatto, uCarta, scritta * 0.9);

    // riflesso e ombra del menisco
    vec3 luce = normalize(vec3(-0.45, 0.55, 0.7));
    float riflesso = pow(max(dot(normale, luce), 0.0), 24.0) * bordo;
    float ombra = max(dot(normale.xy, vec2(0.45, -0.55)), 0.0) * bordo;
    colore = mix(colore, vec3(1.0), riflesso * 0.75);

    // un alone d'oro molto sfumato attorno all'acqua, che si spegne verso fuori
    float alone = smoothstep(0.06, 0.36, campo) * (1.0 - svela);
    // dentro, appena sotto il bordo, un velo d'oro che sfuma verso il centro
    float veloOro = smoothstep(0.62, 0.36, campo) * svela;
    colore = mix(colore, uOro, veloOro * 0.22);

    float aOro = alone * alone * 0.32;
    float aOmbra = ombra * 0.3 * (1.0 - svela);
    float aRiflesso = riflesso * 0.6 * (1.0 - svela);
    float resto = 1.0 - svela;
    vec3 rgb = colore * svela + vec3(1.0) * aRiflesso + uInchiostro * aOmbra * (1.0 - aOro) + uOro * aOro * resto;
    gl_FragColor = vec4(rgb, svela + min(aRiflesso + aOmbra + aOro * resto, 1.0 - svela));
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
        uTempo: { value: 0 }, uPiede: { value: 0.16 }, uTexel: { value: new Vector2(1 / SIM_LATO, 1 / SIM_LATO) },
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
    this.simMat.uniforms.uRaggio.value = box.width < 700 ? 0.085 : 0.1;

    // il piatto si centra dove sta la busta, grande una volta e mezza la busta
    const busta = this.busta.getBoundingClientRect();
    const altezzaPiena = this.busta.offsetHeight;   // senza la scala: il piatto ha sempre la stessa misura
    const lato = Math.max(altezzaPiena * 1.9, box.height * 1.05) * dpr;
    const cx = (busta.left + busta.width / 2 - box.left) * dpr;
    const cy = (box.bottom - (busta.top + busta.height / 2)) * dpr;
    m.uLato.value = lato;
    m.uCentro.value.set(cx - (PIATTO_FUOCO.x - 0.5) * lato, cy - (PIATTO_FUOCO.y - 0.5) * lato);
    m.uPiede.value = Math.min(0.4, (box.bottom - busta.bottom) / box.height * 0.55);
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
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // ogni riga ha un segnaposto alto zero sulla linea di base: da lì si legge dove scrivere
    this.scritta.querySelectorAll('[data-riga]').forEach((riga) => {
      const r = riga.getBoundingClientRect();
      const base = riga.querySelector('[data-base]').getBoundingClientRect().bottom;
      ctx.fillText(riga.textContent.trim(), (r.left + r.width / 2 - box.left) * scala, (base - box.top) * scala);
    });
    this.scrittaTex.needsUpdate = true;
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
  // "Richiedi un campione": chiude, porta al modulo e scrive già la richiesta
  dialog.querySelector('[data-scheda-cta]').addEventListener('click', (evento) => {
    evento.preventDefault();
    dialog.close();
    const scelta = document.querySelector('#f-richiesta');
    if (scelta) scelta.value = 'Campionatura delle novità';
    document.querySelector('#richiesta').scrollIntoView({ behavior: riduci ? 'auto' : 'smooth' });
  });
}

/* --- il piatto vuoto si riempie mentre attraversa lo schermo ------------- */
function avviaPiatto() {
  const piatto = document.querySelector('[data-piatto]');
  if (!piatto) return;
  if (riduci) { piatto.style.setProperty('--riempi', 1); return; }
  const aggiorna = () => {
    const box = piatto.getBoundingClientRect();
    // 0 quando il piatto entra dal basso, 1 quando il suo centro arriva a un terzo dello schermo
    const t = (innerHeight - box.top) / (innerHeight * 0.67 + box.height * 0.5);
    piatto.style.setProperty('--riempi', Math.min(Math.max(t, 0), 1).toFixed(3));
  };
  addEventListener('scroll', aggiorna, { passive: true });
  aggiorna();
}

/* --- i gesti legati allo scroll: un solo ascoltatore, un aggiornamento per frame ---
   hero: la busta cresce; ricette: l'anello gira; valori: le parole si riempiono;
   tracciabilità: la rotta si disegna e le tappe si accendono; sostenibilità: il mare scorre */
function avviaScorrimento() {
  if (riduci) return;
  const hero = document.querySelector(SELECTORS.hero);
  const anello = document.querySelector('[data-anello]');
  const parole = [...document.querySelectorAll('.valore-parola')];
  const rotta = document.querySelector('[data-rotta]');
  const tappe = rotta ? [...rotta.querySelectorAll('.t3-tappa-oblo')] : [];
  const sost = document.querySelector('.sost');
  const limita = (v) => Math.min(Math.max(v, 0), 1);
  // 0 quando l'elemento entra dal basso, 1 quando arriva all'altezza indicata dello schermo
  const entrata = (el, arrivo = 0.4) => {
    const box = el.getBoundingClientRect();
    return limita((innerHeight - box.top) / (innerHeight * (1 - arrivo)));
  };
  let inCoda = false;
  const aggiorna = () => {
    inCoda = false;
    if (hero) hero.style.setProperty('--cresci', limita(scrollY / (hero.offsetHeight * 0.45)).toFixed(3));
    if (anello) anello.style.setProperty('--giro', (scrollY / 4000).toFixed(4));
    parole.forEach((parola) => parola.style.setProperty('--pieno', entrata(parola, 0.45).toFixed(3)));
    if (rotta) {
      const p = entrata(rotta.querySelector('.t3-rotta-corpo'), 0.35);
      rotta.style.setProperty('--rotta', p.toFixed(3));
      tappe.forEach((tappa, i) => tappa.style.setProperty('--tappa', limita(p * 3 - i).toFixed(3)));
    }
    if (sost) sost.style.setProperty('--deriva', entrata(sost, 0).toFixed(3));
  };
  addEventListener('scroll', () => { if (!inCoda) { inCoda = true; requestAnimationFrame(aggiorna); } }, { passive: true });
  addEventListener('resize', aggiorna);
  aggiorna();
}

/* --- prodotti: la busta si inclina verso il cursore, il disegno dietro va dall'altra parte --- */
function avviaInclinazione() {
  if (riduci || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.querySelectorAll('.gamma .referenza-card').forEach((card) => {
    const scena = card.querySelector('.referenza-scena');
    scena.addEventListener('pointermove', (evento) => {
      const box = scena.getBoundingClientRect();
      const x = (evento.clientX - box.left) / box.width - 0.5;
      const y = (evento.clientY - box.top) / box.height - 0.5;
      card.classList.add('is-inclinata');
      scena.style.setProperty('--ry', `${(x * 18).toFixed(2)}deg`);
      scena.style.setProperty('--rx', `${(-y * 14).toFixed(2)}deg`);
      scena.style.setProperty('--ix', `${(-x * 14).toFixed(1)}px`);
      scena.style.setProperty('--iy', `${(-y * 10).toFixed(1)}px`);
    });
    scena.addEventListener('pointerleave', () => {
      ['--ry', '--rx', '--ix', '--iy'].forEach((nome) => scena.style.removeProperty(nome));
      card.classList.remove('is-inclinata');
    });
  });
}

/* --- avvio: prima il loader, poi la hero; il fluido mai con reduced-motion --- */
function avviaFluido() {
  const hero = document.querySelector(SELECTORS.hero);
  if (!hero || riduci) return;
  const prova = document.createElement('canvas');
  if (!prova.getContext('webgl2')) return;   // senza WebGL2 resta la hero statica
  new FluidReveal(hero).init();
}
avviaProdotti();
avviaPiatto();
avviaScorrimento();
avviaInclinazione();
avviaLoader().then(() => aspetta(riduci ? 0 : 1100)).then(avviaFluido);

/* --- le ricette: la riga sotto il cursore porta il suo piatto nell'oblò ---- */
const righe = [...document.querySelectorAll('[data-menu-riga]')];
const fotoMenu = [...document.querySelectorAll('[data-menu-foto]')];
if (righe.length && fotoMenu.length) {
  let attiva = 0;
  righe[0].classList.add('is-attiva');
  righe.forEach((riga, indice) => {
    const mostra = () => {
      if (indice === attiva) return;
      fotoMenu[attiva].classList.remove('is-attiva'); righe[attiva].classList.remove('is-attiva');
      fotoMenu[indice].classList.add('is-attiva'); riga.classList.add('is-attiva');
      attiva = indice;
    };
    riga.addEventListener('pointerenter', mostra);
    riga.addEventListener('focusin', mostra);
  });
}

/* --- header che si stacca dal fondo e grazie dopo l'invio del modulo ------ */
const header = document.querySelector('[data-header]');
if (header) {
  const aggiorna = () => header.classList.toggle('is-scrolled', scrollY > 24);
  addEventListener('scroll', aggiorna, { passive: true });
  aggiorna();
}
if (/grazie=1/.test(location.search)) document.querySelector('[data-grazie]')?.removeAttribute('hidden');

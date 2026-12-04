/* ==========================================================================
   HOME-3 — "Dalla busta al piatto": la scia del cursore scopre il piatto pronto.

   Cosa fa: sopra la hero (busta al centro, FISH ATELIER grande dietro) un canvas
   WebGL trasparente disegna, solo dove passa il cursore, il piatto finito sul
   velluto. La scia è un campo di densità simulato a bassa risoluzione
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
  oro: new Vector3(200 / 255, 180 / 255, 130 / 255),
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

// la simulazione: r = densità della scia, gb = velocità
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
  varying vec2 vUv;
  ${SIMPLEX}

  // curl del rumore: un campo che gira senza comprimersi, dà alla scia l'aria di un liquido
  vec2 curl(vec2 p) {
    const float e = 0.01;
    float n1 = snoise(p + vec2(0.0, e));
    float n2 = snoise(p - vec2(0.0, e));
    float n3 = snoise(p + vec2(e, 0.0));
    float n4 = snoise(p - vec2(e, 0.0));
    return vec2(n1 - n2, n4 - n3) / (2.0 * e);
  }

  // distanza dal segmento percorso dal cursore in questo frame: niente buchi se il mouse va veloce
  float distanzaSegmento(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b - a;
    float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    return length(p - (a + ab * t));
  }

  void main() {
    vec2 scala = vec2(uAspetto, 1.0);
    vec4 prima = texture(uPrev, vUv);
    vec2 vortice = curl(vUv * scala * 2.2 + uTempo * 0.08) * 0.0011;
    vec2 indietro = vUv - prima.gb * uDt * 0.9 - vortice;
    vec4 campo = texture(uPrev, indietro);

    float densita = campo.r * pow(0.972, uDt * 60.0);          // si spegne in ~2 s
    vec2 velocita = campo.gb * pow(0.93, uDt * 60.0);

    float d = distanzaSegmento(vUv * scala, uMousePrev * scala, uMouse * scala);
    float pennello = exp(-(d * d) / (uRaggio * uRaggio));
    densita += pennello * uForza * 0.75;
    velocita += (uMouse - uMousePrev) * pennello * 6.0 * uForza;

    gl_FragColor = vec4(min(densita, 1.6), velocita, 1.0);
  }
`;

// la composizione: dentro la scia il piatto sul velluto e la scritta in oro, sul bordo un filo d'oro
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
  uniform vec3 uVelluto;
  uniform vec3 uOro;
  uniform vec3 uInchiostro;
  varying vec2 vUv;
  ${SIMPLEX}

  void main() {
    vec2 px = vUv * uRisoluzione;
    vec4 sim = texture(uSim, vUv);
    vec2 q = px / uRisoluzione.y;
    float rumore = snoise(q * 3.2 + vec2(0.0, uTempo * 0.12)) * 0.6 + snoise(q * 9.0 - uTempo * 0.2) * 0.25;
    float campo = (sim.r + rumore * 0.16) * smoothstep(uPiede, uPiede + 0.12, vUv.y);

    float svela = smoothstep(0.36, 0.42, campo);
    float filo = smoothstep(0.30, 0.355, campo) * (1.0 - svela);
    float alone = smoothstep(0.05, 0.32, campo) * (1.0 - svela - filo);

    // la foto si deforma appena con la velocità: sembra vista attraverso l'acqua
    vec2 uvPiatto = (px - uCentro) / uLato + 0.5 + sim.gb * 0.05;
    vec3 piatto = texture(uPiatto, uvPiatto).rgb;
    float dentro = smoothstep(0.0, 0.1, uvPiatto.x) * smoothstep(1.0, 0.9, uvPiatto.x)
                 * smoothstep(0.0, 0.1, uvPiatto.y) * smoothstep(1.0, 0.9, uvPiatto.y);
    piatto = mix(uVelluto, piatto, dentro);

    float scritta = texture(uScritta, vUv + sim.gb * 0.02).a;
    vec3 colore = mix(piatto, uOro, scritta * 0.92);

    // colore premoltiplicato: il canvas è trasparente fuori dalla scia
    float aFilo = filo * 0.85;
    float aAlone = alone * 0.07;
    vec3 rgb = colore * svela + uOro * aFilo + uInchiostro * aAlone;
    gl_FragColor = vec4(rgb, svela + aFilo + aAlone);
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
        uTempo: { value: 0 }, uPiede: { value: 0.16 },
        uVelluto: { value: COLORI.velluto }, uOro: { value: COLORI.oro }, uInchiostro: { value: COLORI.inchiostro },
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
    const lato = Math.max(busta.height * 1.9, box.height * 1.05) * dpr;
    const cx = (busta.left + busta.width / 2 - box.left) * dpr;
    const cy = (box.bottom - (busta.top + busta.height / 2)) * dpr;
    m.uLato.value = lato;
    m.uCentro.value.set(cx - (PIATTO_FUOCO.x - 0.5) * lato, cy - (PIATTO_FUOCO.y - 0.5) * lato);
    m.uPiede.value = Math.min(0.4, (box.bottom - busta.bottom) / box.height * 0.55);
    this.disegnaScritta();
  }

  // ridisegna "FISH ATELIER" nella stessa posizione del testo HTML, per mostrarlo in oro dentro la scia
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

/* --- avvio: dopo il caricamento della pagina, mai con reduced-motion ------ */
function avvia() {
  const hero = document.querySelector(SELECTORS.hero);
  if (!hero || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const prova = document.createElement('canvas');
  if (!prova.getContext('webgl2')) return;   // senza WebGL2 resta la hero statica
  new FluidReveal(hero).init();
}
if (document.readyState === 'complete') avvia(); else addEventListener('load', avvia);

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

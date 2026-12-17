/* ==========================================================================
   Pack3D — la busta della hero di home-6 in 3D (three.js)

   Cosa fa:    al posto della foto, nella hero c'è la busta vera in volume: gonfia,
               lucida, che ondeggia piano e si inclina verso il mouse. Durante il
               sipario si raddrizza, si gira di fronte e si sgonfia fino a diventare
               piatta; a fine sipario sfuma sull'immagine 2D identica (la busta del
               banco), e da lì il volo verso i prodotti è quello di home-4.
   Perché:     il cambio "ad acqua" durante la discesa era un effetto in più; così il
               passaggio dal 3D al 2D è il movimento stesso, e all'arrivo la busta è
               già uguale a quella della card.
   Assunzioni: il contenitore [data-pack3d] sta dentro .t3-busta-box ed è più grande
               del riquadro (inset negativo), così la busta girata non viene tagliata.
               La larghezza della busta in pixel è quella del riquadro.
               Il progresso del sipario arriva dalla variabile --avvicina della hero
               (la scrive EffettoHero in home6.js).
   ========================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, MeshPhysicalMaterial, MeshBasicMaterial,
  TextureLoader, SRGBColorSpace, NoColorSpace, PMREMGenerator, DirectionalLight,
  NeutralToneMapping, MathUtils, Vector2,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// la forma della busta: la stessa della giostra 3D della prima home (src/hero3d.js)
const PROPORZIONE = 868 / 768;   // altezza / larghezza, come la foto della busta
const SALDATURA = 0.062;         // altezza delle saldature (frazione dell'altezza)
const GONFIORE = 0.1;            // quanto è gonfia ogni faccia (frazione della larghezza)
const SEGMENTI = { x: 28, y: 32 };
const APERTURA_OBIETTIVO = 22;   // gradi: prospettiva leggera, da foto di prodotto

// il movimento a riposo e col mouse (gradi), tutto moltiplicato per (1 − sipario)
const ONDEGGIO_Y = 16;
const ONDEGGIO_X = 5;
const MOUSE_Y = 14;
const MOUSE_X = 8;
const SMORZA_MOUSE = 0.06;       // quanto in fretta l'inclinazione insegue il mouse
// a fine sipario il 3D lascia il posto all'immagine piatta: prima compare l'immagine sotto la tela
// (che resta piena), poi la tela sfuma. Così non c'è un momento in cui si vede attraverso la busta.
const STRATO_PIATTO_DA = 0.45;   // da metà sipario i riflessi lasciano il posto alla stampa piatta
const IMMAGINE_DA = 0.8;
const IMMAGINE_A = 0.88;
const TELA_DA = 0.88;
const TELA_A = 0.98;

const riduci = matchMedia('(prefers-reduced-motion: reduce)').matches;
const limita01 = (valore) => Math.min(1, Math.max(0, valore));
const morbido = (valore) => valore * valore * (3 - 2 * valore);

function profiloGonfio(t) {
  // 0 ai bordi, 1 al centro, con le spalle larghe di una busta piena
  return Math.pow(Math.sin(Math.PI * MathUtils.clamp(t, 0, 1)), 0.45);
}

function faccia(retro) {
  const geometria = new PlaneGeometry(1, PROPORZIONE, SEGMENTI.x, SEGMENTI.y);
  const posizioni = geometria.attributes.position;
  const uv = geometria.attributes.uv;
  for (let i = 0; i < posizioni.count; i += 1) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const corpo = (v - SALDATURA) / (1 - SALDATURA * 2);
    const dentro = corpo > 0 && corpo < 1;
    posizioni.setZ(i, dentro ? GONFIORE * profiloGonfio(u) * profiloGonfio(corpo) : 0);
  }
  geometria.computeVertexNormals();
  if (retro) geometria.rotateY(Math.PI);   // il retro si legge dritto quando la busta è voltata
  return geometria;
}

function materiale(mappa, normale) {
  // pellicola lucida ma non a specchio, altrimenti il riflesso copre le finestre
  return new MeshPhysicalMaterial({
    map: mappa, normalMap: normale, normalScale: new Vector2(0.6, 0.6),
    clearcoatNormalMap: normale, clearcoatNormalScale: new Vector2(0.9, 0.9),
    roughness: 0.5, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.32,
  });
}

export class Pack3D {
  constructor(contenitore, hero, busta, { fronte, retro, normale }) {
    this.contenitore = contenitore;
    this.hero = hero;
    this.busta = busta;                    // la foto 2D: misura e arrivo del volo
    this.sorgenti = { fronte, retro, normale };
    this.mouse = { x: 0, y: 0 };
    this.inclinazione = { x: 0, y: 0 };
    this.visibile = true;
    this.disegna = this.disegna.bind(this);
    this.alMouse = this.alMouse.bind(this);
    this.misura = this.misura.bind(this);
  }

  async init() {
    const tela = document.createElement('canvas');
    this.contenitore.append(tela);
    this.renderer = new WebGLRenderer({ canvas: tela, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = NeutralToneMapping;   // tiene i colori del pack, senza virarli
    this.renderer.toneMappingExposure = 1.05;

    this.scena = new Scene();
    this.pmrem = new PMREMGenerator(this.renderer);
    this.ambiente = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scena.environment = this.ambiente;
    this.scena.environmentIntensity = 0.65;
    const luce = new DirectionalLight('#fff7e8', 0.9);
    luce.position.set(-0.6, 1, 0.9);
    this.scena.add(luce);
    this.camera = new PerspectiveCamera(APERTURA_OBIETTIVO, 1, 1, 10000);

    const caricatore = new TextureLoader();
    const [fronte, retro, normale] = await Promise.all([
      caricatore.loadAsync(this.sorgenti.fronte), caricatore.loadAsync(this.sorgenti.retro), caricatore.loadAsync(this.sorgenti.normale),
    ]);
    fronte.colorSpace = SRGBColorSpace;
    retro.colorSpace = SRGBColorSpace;
    normale.colorSpace = NoColorSpace;
    const anisotropia = this.renderer.capabilities.getMaxAnisotropy();
    [fronte, retro, normale].forEach((t) => { t.anisotropy = anisotropia; });
    this.texture = [fronte, retro, normale];

    this.geometrie = [faccia(false), faccia(true)];
    this.materiali = [materiale(fronte, normale), materiale(retro, normale)];
    // lo strato piatto: la stessa stampa senza luci né riflessi (e senza tone mapping), appena davanti.
    // Nel sipario passa da invisibile a pieno: a fine sipario la busta ha i colori esatti dell'immagine 2D.
    this.piatto = new MeshBasicMaterial({ map: fronte, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
    this.materiali.push(this.piatto);
    const stratoPiatto = new Mesh(this.geometrie[0], this.piatto);
    stratoPiatto.renderOrder = 1;
    this.pacco = new Group();
    this.pacco.add(new Mesh(this.geometrie[0], this.materiali[0]), new Mesh(this.geometrie[1], this.materiali[1]), stratoPiatto);
    this.scena.add(this.pacco);

    this.osservaMisure = new ResizeObserver(this.misura);
    this.osservaMisure.observe(this.contenitore);
    this.misura();
    // si disegna solo quando la hero è sullo schermo
    this.osservaVista = new IntersectionObserver(([voce]) => { this.visibile = voce.isIntersecting; });
    this.osservaVista.observe(this.hero);
    addEventListener('pointermove', this.alMouse, { passive: true });
    this.renderer.setAnimationLoop(this.disegna);
    this.hero.classList.add('is-pack3d');
    return this;
  }

  misura() {
    const larghezza = this.contenitore.clientWidth;
    const altezza = this.contenitore.clientHeight;
    if (!larghezza || !altezza) return;
    this.renderer.setSize(larghezza, altezza, false);
    this.camera.aspect = larghezza / altezza;
    // a questa distanza, sul piano z = 0, un'unità vale un pixel CSS
    const distanza = (altezza / 2) / Math.tan(MathUtils.degToRad(APERTURA_OBIETTIVO / 2));
    this.camera.position.set(0, 0, distanza);
    this.camera.near = distanza * 0.1;
    this.camera.far = distanza * 4;
    this.camera.updateProjectionMatrix();
    this.larghezzaBusta = this.busta.offsetWidth;   // la busta 3D è larga quanto la foto
  }

  alMouse(evento) {
    const hero = this.hero.getBoundingClientRect();
    this.mouse.x = limita01((evento.clientX - hero.left) / hero.width) - 0.5;
    this.mouse.y = limita01((evento.clientY - hero.top) / Math.min(hero.height, innerHeight)) - 0.5;
  }

  disegna(ora) {
    if (!this.visibile) return;
    const sipario = parseFloat(this.hero.style.getPropertyValue('--avvicina')) || 0;
    const libero = 1 - sipario;                                  // quanto è ancora "3D"
    const secondi = riduci ? 0 : ora / 1000;

    this.inclinazione.x += (this.mouse.x - this.inclinazione.x) * SMORZA_MOUSE;
    this.inclinazione.y += (this.mouse.y - this.inclinazione.y) * SMORZA_MOUSE;
    const giroY = riduci ? 0 : Math.sin(secondi * 0.45) * ONDEGGIO_Y + this.inclinazione.x * MOUSE_Y * 2;
    const giroX = riduci ? 0 : Math.sin(secondi * 0.31 + 1) * ONDEGGIO_X - this.inclinazione.y * MOUSE_X * 2;

    this.pacco.rotation.set(
      MathUtils.degToRad(giroX * libero),
      MathUtils.degToRad(giroY * libero),
      0,                                                         // l'inclinazione di 6° la fa il CSS, come per la foto
      'YXZ',
    );
    this.pacco.position.y = riduci ? 0 : Math.sin(secondi * 0.6) * this.larghezzaBusta * 0.012 * libero;
    // si sgonfia: a fine sipario è piatta come l'immagine
    this.pacco.scale.set(this.larghezzaBusta, this.larghezzaBusta, this.larghezzaBusta * Math.max(0.001, libero));
    this.piatto.opacity = morbido(limita01((sipario - STRATO_PIATTO_DA) / (1 - STRATO_PIATTO_DA)));

    // a fine sipario la busta 3D lascia il posto all'immagine piatta, identica
    // prima si disegna, poi si nasconde la foto: la prima volta la compilazione degli shader può
    // prendere qualche istante, e in quel tempo deve restare visibile l'immagine
    this.renderer.render(this.scena, this.camera);
    this.busta.style.opacity = String(morbido(limita01((sipario - IMMAGINE_DA) / (IMMAGINE_A - IMMAGINE_DA))));
    this.contenitore.style.opacity = String(1 - morbido(limita01((sipario - TELA_DA) / (TELA_A - TELA_DA))));
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    removeEventListener('pointermove', this.alMouse);
    this.osservaMisure?.disconnect();
    this.osservaVista?.disconnect();
    this.geometrie.forEach((g) => g.dispose());
    this.materiali.forEach((m) => m.dispose());
    this.texture.forEach((t) => t.dispose());
    this.ambiente.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    this.contenitore.replaceChildren();
    this.hero.classList.remove('is-pack3d');
    this.busta.style.opacity = '';
  }
}

/* ==========================================================================
   Fish Atelier — hero "dalla busta al piatto"

   Cosa fa:    la sezione resta ferma e lo scroll guida una sola sequenza:
               1. la giostra delle buste (3D, three.js) scorre e si ferma sui
                  Gamberi sgusciati; le buste galleggiano, le lontane sfumano;
               2. la busta scelta resta sola: due tooltip ("si apre facilmente",
                  "5–9 minuti in padella"), poi gira su se stessa mostrando il
                  retro e la saldatura alta si strappa;
               3. l'oblò si apre con un cerchio che si allarga, la busta si
                  inclina, scuote e versa gamberi, paccheri e pomodorini;
               4. il piatto si riempie, sale il fumo ("nel piatto"), poi la firma.
   Perché:     il prodotto è il protagonista dall'inizio alla fine; i reference
               (Agrumea, Hungry Tiger) mostrano il prodotto come un oggetto vero.
   Assunzioni: con "riduci movimento", senza WebGL o senza texture la hero è
               statica (classe .is-statica): fila di buste HTML, piatto pronto.
               Le buste HTML della giostra restano nel DOM, invisibili, sopra le
               buste 3D: portano nome, focus da tastiera e clic (apre la scheda).
   ========================================================================== */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createHero3D } from './hero3d.js';

const SEL = {
  hero: '[data-hero]',
  stage: '[data-hero-palco]',
  canvas: '[data-h-3d]',
  items: '[data-giostra-voce]',
  chosen: '[data-giostra-scelta]',
  arrows: '[data-giostra-frecce]',
  prev: '[data-giostra-prev]',
  next: '[data-giostra-next]',
  packButtons: '.giostra-pack',
  background: '[data-hero-fondo]',
  title: '[data-hero-titolo]',
  footer: '[data-hero-piede]',
  porthole: '[data-h-oblo]',
  photos: '[data-h-oblo] .h-oblo-foto',
  fullPlate: '[data-h-piena]',
  steam: '[data-h-fumo]',
  pieces: '.h-pezzo',
  tips: '[data-h-tip]',
  steps: '[data-h-passi] li',
  signature: '[data-h-firma]',
  signatureParts: '[data-h-firma] .firma > span, [data-h-firma] .h-firma-link',
};

// --- geometria (frazioni del diametro dell'oblò, misurate sulla foto ritagliata) ---
const PHOTO_SIDE = 1670;                     // lato del ritaglio quadrato della foto, in px originali
const BOWL = { x: 0.005, y: 0.241, rx: 0.2, ry: 0.05 };   // centro del piatto rispetto al centro dell'oblò, e dove si sparpagliano i pezzi
const PIECE_WIDTH = [264, 197, 256, 218, 250, 234];       // larghezza originale dei pezzi ritagliati (px)
const POUR_ANGLE = 135;                      // gradi in senso orario: la bocca della busta guarda in basso a destra
const MOUTH = { x: -0.07, y: -0.3 };         // dove sta la bocca mentre versa (frazioni di D dal centro dell'oblò)
const PACK_RATIO = 1.13;

// --- giostra 3D ---
const CAROUSEL_START = 1;                    // indice della busta al centro quando si arriva
const SPACING = 1.45;                        // distanza tra le buste (larghezze busta); su telefono 1,15
const DEPTH = 0.6;                           // quanto arretrano le buste lontane dal centro (larghezze busta)
const TURN_AWAY = 22;                        // gradi: le buste laterali guardano verso il centro
const LOOK_DOWN = 8;                         // gradi: si vede un filo del bordo alto, come in una foto di prodotto
// inclinazioni proprie di ogni busta (gradi), come i vasetti di Agrumea: ognuno un po' storto a modo suo
const TILT = [-9, 6, -4, 10, 0, -7, 5, -11, 8];
const PICK_SCALE = 1.12;                     // la busta scelta cresce un poco quando resta sola

// --- tempi della sequenza (unità della timeline: 10,6 = tutta la hero) ---
const T = {
  carousel: 3, handoff: 3, tip1: 3.5, tip2: 3.9, turn: 4.4, tear: 5.5,
  open: 5.9, pour: 7, fill: 8.4, out: 8.6, sign: 9.2, end: 10.6,
};
const POUR_SPREAD = 0.9;                     // in quanto tempo escono tutti i pezzi
const FALL = 0.55;                           // durata della caduta di un pezzo

const PIECE_ORDER_SEED = 7;                  // per avere sempre gli stessi spostamenti casuali

function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function supportsWebGL() {
  try {
    const probe = document.createElement('canvas');
    return Boolean(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch (error) {
    return false;
  }
}

export function setupHero({ reducedMotion, openCard, getLenis }) {
  const hero = document.querySelector(SEL.hero);
  if (!hero) return;
  const stage = hero.querySelector(SEL.stage);
  const canvas = hero.querySelector(SEL.canvas);
  const items = gsap.utils.toArray(SEL.items, hero);
  const chosen = hero.querySelector(SEL.chosen);
  const chosenIndex = items.indexOf(chosen);
  const buttons = items.map((item) => item.querySelector(SEL.packButtons));

  // il clic su una busta apre la sua scheda, in ogni modalità
  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      const title = document.getElementById(button.dataset.ref);
      const card = title?.closest('.referenza-card');
      if (card) openCard(card);
    });
  });

  const goStatic = () => hero.classList.add('is-statica');
  if (reducedMotion || chosenIndex < 0 || !canvas || !window.FA_TEXTURE_3D || !supportsWebGL()) {
    goStatic();
    return;
  }

  let scene3d;
  try {
    scene3d = createHero3D({ canvas, textureKeys: items.map((item) => item.dataset.tex), chosenIndex });
  } catch (error) {
    goStatic();
    return;
  }
  hero.classList.add('is-3d');

  const porthole = hero.querySelector(SEL.porthole);
  const steam = hero.querySelector(SEL.steam);
  const pieces = gsap.utils.toArray(SEL.pieces, hero);
  const tips = gsap.utils.toArray(SEL.tips, hero);
  const steps = gsap.utils.toArray(SEL.steps, hero);
  const arrows = hero.querySelector(SEL.arrows);
  const isNarrow = () => window.matchMedia('(max-width: 860px)').matches;

  /* ---------- misure: tutto in pixel; il mondo 3D ha l'origine al centro del palco ---------- */
  const geo = {};
  const random = seededRandom(PIECE_ORDER_SEED);
  const pieceJitter = pieces.map(() => ({
    start: [random() - 0.5, random() - 0.5],
    end: [random() * 2 - 1, random() * 2 - 1],
    spin: (random() - 0.5) * 540,
    delay: random(),
  }));

  function measure() {
    geo.w = stage.clientWidth;
    geo.h = stage.clientHeight;
    geo.pw = items[0].offsetWidth;                // = var(--pw)
    geo.ph = geo.pw * PACK_RATIO;
    geo.spacing = geo.pw * (isNarrow() ? 1.15 : SPACING);
    // la busta a riposo sta al 50% / 52% del palco: nel mondo 3D è un filo sotto il centro
    geo.restY = -geo.h * 0.02;
    // l'oblò è posizionato con left/top al suo centro (translate -50%): offsetLeft/Top sono già il centro
    geo.d = porthole.offsetWidth;
    geo.cx = porthole.offsetLeft;
    geo.cy = porthole.offsetTop;
    geo.bowlX = geo.cx + BOWL.x * geo.d;
    geo.bowlY = geo.cy + BOWL.y * geo.d;
    // la busta mentre versa: alta come il 42% dell'oblò, con la bocca sopra il piatto
    geo.pourScale = Math.min(PICK_SCALE, (geo.d * 0.42) / geo.ph);
    const half = (geo.ph * geo.pourScale) / 2;
    const angle = (POUR_ANGLE * Math.PI) / 180;
    geo.mouthX = geo.cx + MOUTH.x * geo.d;
    geo.mouthY = geo.cy + MOUTH.y * geo.d;
    // dalla bocca (bordo alto ruotato) risalgo al centro della busta, poi passo al mondo 3D
    geo.pourX = geo.mouthX - half * Math.sin(angle) - geo.w / 2;
    geo.pourY = geo.h / 2 - (geo.mouthY + half * Math.cos(angle));
    pieces.forEach((piece, index) => {
      const source = Number(piece.src.match(/pezzo-(\d)/)?.[1] ?? 0);
      pieceJitter[index].size = (PIECE_WIDTH[source] / PHOTO_SIDE) * geo.d;
      piece.style.width = `${pieceJitter[index].size}px`;
    });
    scene3d.resize(geo.w, geo.h, geo.pw);
  }

  /* ---------- stato guidato dallo scroll ---------- */
  const carousel = { pos: CAROUSEL_START, exit: 0 };
  // la busta scelta dopo il passaggio di consegne: la timeline scrive qui
  const picked = { x: 0, y: 0, z: 0, rx: LOOK_DOWN, ry: 0, rz: 0, s: 1, a: 1, float: 1 };
  const sealMotion = { rz: 0, x: 0, y: 0, a: 1 };
  const hover = items.map(() => ({ now: 0, target: 0 }));

  buttons.forEach((button, index) => {
    button.addEventListener('pointerenter', () => { hover[index].target = 1; });
    button.addEventListener('pointerleave', () => { hover[index].target = 0; });
    button.addEventListener('focus', () => { hover[index].target = 1; });
    button.addEventListener('blur', () => { hover[index].target = 0; });
  });

  // posa di una busta nella giostra, dato l'indice al centro (pixel e gradi)
  function carouselPose(index, time) {
    const distance = index - carousel.pos;
    const away = Math.abs(distance);
    const leaving = index === chosenIndex ? 0 : gsap.utils.clamp(0, 1, carousel.exit * 1.6 - Math.min(away, 4) * 0.15);
    const lift = hover[index].now;
    const bob = Math.sin(time * 1.1 + index * 1.3);
    const sway = Math.sin(time * 0.7 + index * 2.1);
    return {
      x: distance * geo.spacing,
      y: geo.restY - Math.min(away, 3) ** 2 * geo.pw * 0.04 + bob * geo.pw * 0.018 - leaving * geo.h * 0.65,
      z: -(Math.min(away, 4) ** 1.15) * geo.pw * DEPTH + lift * geo.pw * 0.2 - leaving * geo.pw,
      rx: LOOK_DOWN + sway * 2,
      ry: gsap.utils.clamp(-40, 40, -distance * TURN_AWAY) * (1 - lift) + sway * 4,
      rz: (TILT[index % TILT.length] * Math.min(away, 1) + bob * 1.5) * (1 - lift * 0.8) + leaving * distance * 18,
      s: 1,
      a: gsap.utils.clamp(0, 1, 2.6 - away * 0.55) * (1 - leaving),
    };
  }

  /* ---------- il disegno: ogni frame, finché la hero è sullo schermo ---------- */
  let centered = -1;
  function frame() {
    const time = gsap.ticker.time;
    const handedOff = carousel.exit > 0;
    // avvicinamento al bersaglio dell'hover indipendente dai fps (deltaRatio vale NaN prima del primo tick)
    const ratio = gsap.ticker.deltaRatio(60);
    const ease = Number.isFinite(ratio) ? 1 - Math.exp(-Math.min(ratio, 4) * 0.12) : 0.12;
    scene3d.packs.forEach((pack, index) => {
      hover[index].now += (hover[index].target - hover[index].now) * ease;
      let pose;
      if (index === chosenIndex && handedOff) {
        // dopo il passaggio la posa viene dalla timeline; il galleggiare si spegne piano
        const bob = Math.sin(time * 1.1 + index * 1.3) * picked.float;
        pose = { ...picked, y: picked.y + bob * geo.pw * 0.018, rz: picked.rz + bob * 1.5 };
      } else {
        pose = carouselPose(index, time);
      }
      Object.assign(pack.state, pose);
      // l'etichetta HTML (nome, clic, focus) segue la proiezione della busta 3D
      const f = scene3d.perspectiveScale(pose.z);
      gsap.set(items[index], {
        x: pose.x * f,
        y: -pose.y * f + geo.restY,
        scale: f * pose.s,
        autoAlpha: handedOff ? 0 : pose.a,
      });
    });
    Object.assign(scene3d.packs[chosenIndex].sealState, sealMotion);
    scene3d.render();

    const nearest = Math.round(carousel.pos);
    if (nearest !== centered) {
      items.forEach((item, index) => item.classList.toggle('is-centro', index === nearest));
      centered = nearest;
    }
  }

  // il ciclo di disegno gira solo mentre la hero è visibile
  let running = false;
  const visibility = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !running) { gsap.ticker.add(frame); running = true; }
    if (!entry.isIntersecting && running) { gsap.ticker.remove(frame); running = false; }
  });

  /* ---------- stati discreti: fumo, passaggio attivo, frecce ---------- */
  function setDiscreteState(time) {
    steam.classList.toggle('is-vivo', time > T.fill - 0.2);
    const activeStep = time >= T.fill ? 2 : time >= T.tip2 ? 1 : time >= T.tip1 ? 0 : -1;
    steps.forEach((step, index) => step.classList.toggle('is-attivo', index === activeStep));
    if (arrows) arrows.hidden = time > T.carousel - 0.2;
  }

  /* ---------- la sequenza ---------- */
  measure();
  picked.y = geo.restY;
  gsap.set(tips, { y: 10 });
  gsap.set(SEL.signatureParts, { autoAlpha: 0, y: 24 });

  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    onUpdate: () => setDiscreteState(timeline.time()),
  });

  // 1. la giostra scorre fino ai Gamberi sgusciati, poi le altre buste escono a onda
  timeline
    .to(carousel, { pos: chosenIndex, duration: T.carousel, ease: 'power1.inOut' }, 0)
    .to(SEL.background, { xPercent: -8, duration: T.open, ease: 'none' }, 0)
    .to(carousel, { exit: 1, duration: 0.7, ease: 'power2.in' }, T.handoff)
    .to([SEL.title, SEL.footer], { autoAlpha: 0, y: -16, duration: 0.5, ease: 'power2.out' }, T.handoff)
    .to(picked, { s: PICK_SCALE, rx: 0, y: () => geo.restY + geo.h * 0.03, float: 0.35, duration: 0.6, ease: 'power3.out' }, T.handoff + 0.05)
    .to('[data-h-passi]', { autoAlpha: 1, duration: 0.4 }, T.tip1)

    // 2. prima della rotazione: i due tooltip attorno alla busta
    .to(tips[0], { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, T.tip1)
    .to(tips[0], { autoAlpha: () => (isNarrow() ? 0 : 1), duration: 0.2 }, T.tip2 - 0.1)
    .to(tips[1], { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, T.tip2)
    .to([tips[0], tips[1]], { autoAlpha: 0, y: -8, duration: 0.25 }, T.turn)

    // la busta gira su se stessa: un giro intero (si vede il retro), inclinandosi e salendo un poco
    .to(picked, { ry: 360, duration: 1, ease: 'power2.inOut' }, T.turn)
    .to(picked, { rx: -14, duration: 0.5, ease: 'sine.inOut', yoyo: true, repeat: 1 }, T.turn)
    .to(picked, { y: () => geo.restY + geo.h * 0.08, duration: 0.5, ease: 'sine.inOut', yoyo: true, repeat: 1 }, T.turn)
    .set(picked, { ry: 0 }, T.turn + 1.01)

    // lo strappo: la saldatura si solleva da destra, poi vola via; la busta ha un piccolo scatto
    .to(sealMotion, { rz: 9, duration: 0.15, ease: 'power1.out' }, T.tear)
    .to(sealMotion, { rz: 38, x: 0.05, y: 0.35, a: 0, duration: 0.4, ease: 'power2.in' }, T.tear + 0.15)
    .to(picked, { rz: 3, duration: 0.08, ease: 'power1.out', yoyo: true, repeat: 1 }, T.tear + 0.15)

    // 3. l'oblò si apre allargandosi dal centro; la busta va sopra il piatto e si inclina
    .to(SEL.background, { autoAlpha: 0, duration: 0.6 }, T.open)
    .fromTo(porthole, { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)', duration: 1, ease: 'power3.out' }, T.open)
    .fromTo(SEL.photos, { scale: 1.15 }, { scale: 1, duration: 1.2, ease: 'power2.out' }, T.open)
    .to(picked, {
      x: () => geo.pourX, y: () => geo.pourY, s: () => geo.pourScale,
      rz: -POUR_ANGLE, ry: -22, rx: 6, float: 0,
      duration: 1, ease: 'power3.inOut',
    }, T.open + 0.1)
    // mentre versa la busta scuote: due colpi di polso
    .to(picked, { rz: -POUR_ANGLE - 7, duration: 0.18, ease: 'sine.inOut', yoyo: true, repeat: 3 }, T.pour);

  pieces.forEach((piece, index) => {
    const jitter = pieceJitter[index];
    const start = T.pour + jitter.delay * POUR_SPREAD;
    timeline
      .fromTo(piece,
        {
          x: () => geo.mouthX + jitter.start[0] * geo.d * 0.04 - jitter.size / 2,
          y: () => geo.mouthY + jitter.start[1] * geo.d * 0.03 - jitter.size / 2,
          rotation: 0, scale: 0.7, autoAlpha: 0,
        },
        { x: () => geo.bowlX + jitter.end[0] * BOWL.rx * geo.d - jitter.size / 2, rotation: jitter.spin, scale: 0.95, duration: FALL }, start)
      .to(piece, { autoAlpha: 1, duration: 0.06 }, start + 0.04)
      // la caduta accelera (gravità), il resto del movimento è lineare
      .to(piece, { y: () => geo.bowlY + jitter.end[1] * BOWL.ry * geo.d - jitter.size / 2, duration: FALL, ease: 'power2.in' }, start)
      // atterrati, si fondono nel piatto pronto
      .to(piece, { autoAlpha: 0, scale: 0.85, duration: 0.35 }, T.fill + 0.15);
  });

  // 4. il piatto si riempie, sale il fumo, la busta esce, la firma
  timeline
    .fromTo(SEL.fullPlate, { autoAlpha: 0, scale: 1.04 }, { autoAlpha: 1, scale: 1, duration: 0.7, ease: 'power2.out' }, T.fill)
    .to(steam, { autoAlpha: 1, duration: 0.8 }, T.fill)
    .to(tips[2], { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, T.fill + 0.2)
    .to(picked, { y: () => geo.pourY + geo.h * 0.7, rz: -POUR_ANGLE + 40, a: 0, duration: 0.8, ease: 'power2.in' }, T.out)
    .set(SEL.signature, { autoAlpha: 1 }, T.sign)
    .to(SEL.signatureParts, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.12, ease: 'power3.out' }, T.sign)
    .to({}, { duration: 0.6 }, T.end - 0.6);

  const trigger = ScrollTrigger.create({
    trigger: hero,
    start: 'top top',
    end: () => `+=${Math.round(window.innerHeight * 6)}`,
    pin: stage,
    scrub: 0.8,
    animation: timeline,
    invalidateOnRefresh: true,
    onRefreshInit: measure,
  });

  visibility.observe(hero);
  frame();

  /* ---------- frecce: spostano la pagina di una busta ---------- */
  if (arrows) {
    arrows.hidden = false;
    const carouselShare = T.carousel / T.end;
    const scrollForPosition = (position) => {
      const progress = ((position - CAROUSEL_START) / (chosenIndex - CAROUSEL_START)) * carouselShare;
      return trigger.start + gsap.utils.clamp(0, carouselShare, progress) * (trigger.end - trigger.start);
    };
    const step = (direction) => {
      const target = gsap.utils.clamp(CAROUSEL_START, chosenIndex, Math.round(carousel.pos) + direction);
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(scrollForPosition(target), { duration: 1 });
      else window.scrollTo({ top: scrollForPosition(target), behavior: 'smooth' });
    };
    hero.querySelector(SEL.prev)?.addEventListener('click', () => step(-1));
    hero.querySelector(SEL.next)?.addEventListener('click', () => step(1));
  }

  return trigger;
}

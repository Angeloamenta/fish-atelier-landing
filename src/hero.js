/* ==========================================================================
   Fish Atelier — hero "dalla busta al piatto"

   Cosa fa:    la sezione resta ferma e lo scroll guida una sola sequenza:
               1. la giostra delle buste scorre e si ferma sui Gamberi sgusciati;
               2. la busta scelta ruota in 3D e si strappa in alto ("si apre");
               3. sotto si apre l'oblò sul piatto vuoto, la busta si inclina e
                  versa gamberi, paccheri e pomodorini ("5–9 minuti in padella");
               4. il fumo sale e il piatto si riempie ("nel piatto"), poi la firma.
   Perché:     il prodotto è il protagonista dall'inizio alla fine; i reference
               (Agrumea per la giostra, Hungry Tiger per il prodotto che si muove)
               chiedono un solo gesto lungo, non tanti effetti sparsi.
   Assunzioni: con "riduci movimento" o senza GSAP la hero è statica (classe
               .is-statica): fila di buste, piatto pronto, tre passaggi in chiaro.
               Un clic su una busta apre sempre la sua scheda.
   ========================================================================== */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const SEL = {
  hero: '[data-hero]',
  stage: '[data-hero-palco]',
  items: '[data-giostra-voce]',
  chosen: '[data-giostra-scelta]',
  arrows: '[data-giostra-frecce]',
  prev: '[data-giostra-prev]',
  next: '[data-giostra-next]',
  packButtons: '.giostra-pack',
  background: '[data-hero-fondo]',
  title: '[data-hero-titolo]',
  footer: '[data-hero-piede]',
  pack: '[data-h-pack]',
  packTurn: '[data-h-pack-giro]',
  tear: '[data-h-strappo]',
  mouth: '[data-h-bocca]',
  porthole: '[data-h-oblo]',
  fullPlate: '[data-h-piena]',
  steam: '[data-h-fumo]',
  pieces: '.h-pezzo',
  tips: '[data-h-tip]',
  steps: '[data-h-passi] li',
  signature: '[data-h-firma]',
};

// --- geometria (frazioni del diametro dell'oblò, misurate sulla foto ritagliata) ---
const PHOTO_SIDE = 1670;                     // lato del ritaglio quadrato della foto, in px originali
const BOWL = { x: 0.005, y: 0.241, rx: 0.2, ry: 0.05 };   // centro del piatto rispetto al centro dell'oblò, e dove si sparpagliano i pezzi
const PIECE_WIDTH = [264, 197, 256, 218, 250, 234];       // larghezza originale dei pezzi ritagliati (px)
const POUR_ANGLE = 135;                      // gradi: la bocca della busta guarda in basso a destra
const MOUTH = { x: -0.07, y: -0.3 };         // dove sta la bocca mentre versa (frazioni di D dal centro dell'oblò)

// --- giostra ---
const CAROUSEL_START = 1;                    // indice della busta al centro quando si arriva
const CAROUSEL_SCALE = 0.82;                 // la busta centrale nella giostra; diventa 1 quando è scelta
const TILT_DEG = 9;                          // inclinazione delle buste laterali, come i vasetti di Agrumea

// --- tempi della sequenza (unità della timeline: 10 = tutta la hero) ---
const T = { carousel: 3, handoff: 3, turn: 3.6, tear: 4.6, open: 5, pour: 6, fill: 7.6, out: 7.8, sign: 8.6, end: 10 };

const PIECE_ORDER_SEED = 7;                  // per avere sempre gli stessi spostamenti casuali

function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

export function setupHero({ reducedMotion, openCard, getLenis }) {
  const hero = document.querySelector(SEL.hero);
  if (!hero) return;
  const stage = hero.querySelector(SEL.stage);
  const items = gsap.utils.toArray(SEL.items, hero);
  const chosen = hero.querySelector(SEL.chosen);
  const chosenIndex = items.indexOf(chosen);

  // il clic su una busta apre la sua scheda, in ogni modalità
  hero.querySelectorAll(SEL.packButtons).forEach((button) => {
    button.addEventListener('click', () => {
      const title = document.getElementById(button.dataset.ref);
      const card = title?.closest('.referenza-card');
      if (card) openCard(card);
    });
  });

  if (reducedMotion || chosenIndex < 0) {
    hero.classList.add('is-statica');
    return;
  }

  const pack = hero.querySelector(SEL.pack);
  const packTurn = hero.querySelector(SEL.packTurn);
  const porthole = hero.querySelector(SEL.porthole);
  const steam = hero.querySelector(SEL.steam);
  const pieces = gsap.utils.toArray(SEL.pieces, hero);
  const tips = gsap.utils.toArray(SEL.tips, hero);
  const steps = gsap.utils.toArray(SEL.steps, hero);
  const arrows = hero.querySelector(SEL.arrows);

  /* ---------- misure: tutto dipende da schermo, busta e oblò ---------- */
  const geo = {};
  const random = seededRandom(PIECE_ORDER_SEED);
  const pieceJitter = pieces.map(() => ({
    start: [random() - 0.5, random() - 0.5],
    end: [random() * 2 - 1, random() * 2 - 1],
    spin: (random() - 0.5) * 540,
    delay: random(),
  }));

  function measure() {
    // misure senza trasformazioni: l'oblò all'inizio è in scala 0, la busta è ruotata
    geo.w = stage.clientWidth;
    geo.h = stage.clientHeight;
    geo.pw = pack.offsetWidth;
    geo.ph = pack.offsetHeight || geo.pw * 1.13;
    geo.spacing = geo.pw * (geo.w < 861 ? 0.92 : 1.08);
    // il centro della busta, a riposo, è al 50% / 52% del palco (vedi CSS)
    geo.restX = geo.w / 2;
    geo.restY = geo.h * 0.52;
    // l'oblò è posizionato con left/top al suo centro (translate -50%): offsetLeft/Top sono già il centro
    geo.d = porthole.offsetWidth;
    geo.cx = porthole.offsetLeft;
    geo.cy = porthole.offsetTop;
    geo.bowlX = geo.cx + BOWL.x * geo.d;
    geo.bowlY = geo.cy + BOWL.y * geo.d;
    // la busta mentre versa: alta come il 42% dell'oblò, con la bocca sopra il piatto
    geo.pourScale = Math.min(1, (geo.d * 0.42) / geo.ph);
    const half = (geo.ph * geo.pourScale) / 2;
    const angle = (POUR_ANGLE * Math.PI) / 180;
    geo.mouthX = geo.cx + MOUTH.x * geo.d;
    geo.mouthY = geo.cy + MOUTH.y * geo.d;
    // la bocca è il bordo alto della busta ruotato: da lì risalgo al centro
    geo.pourX = geo.mouthX - half * Math.sin(angle) - geo.restX;
    geo.pourY = geo.mouthY + half * Math.cos(angle) - geo.restY;
    pieces.forEach((piece, index) => {
      const source = Number(piece.src.match(/pezzo-(\d)/)?.[1] ?? 0);
      piece.style.width = `${(PIECE_WIDTH[source] / PHOTO_SIDE) * geo.d}px`;
      pieceJitter[index].size = (PIECE_WIDTH[source] / PHOTO_SIDE) * geo.d;
    });
  }

  /* ---------- la giostra: posizione di ogni busta dato l'indice al centro ---------- */
  const carousel = { pos: CAROUSEL_START, exit: 0 };
  let centered = -1;
  function placeCarousel() {
    items.forEach((item, index) => {
      const distance = index - carousel.pos;
      const away = Math.abs(distance);
      const isChosen = index === chosenIndex;
      const leaving = isChosen ? 0 : carousel.exit;
      // dopo il passaggio di consegne la busta scelta della giostra resta nascosta: c'è quella in 3D
      const handedOff = isChosen && carousel.exit > 0;
      gsap.set(item, {
        x: distance * geo.spacing,
        y: distance * distance * geo.pw * 0.05 + leaving * geo.ph * 0.6,
        rotation: distance * TILT_DEG,
        scale: CAROUSEL_SCALE * (1 - Math.min(away, 3) * 0.12),
        autoAlpha: handedOff ? 0 : gsap.utils.clamp(0, 1, 1.9 - away * 0.42) * (1 - leaving),
        zIndex: 100 - Math.round(away * 10),
      });
    });
    const nearest = Math.round(carousel.pos);
    if (nearest !== centered) {
      items.forEach((item, index) => item.classList.toggle('is-centro', index === nearest));
      centered = nearest;
    }
  }

  /* ---------- stati discreti: fumo, passaggio attivo, frecce ---------- */
  function setDiscreteState(time) {
    steam.classList.toggle('is-vivo', time > T.pour + 0.8);
    const activeStep = time >= T.fill ? 2 : time >= T.pour ? 1 : time >= T.turn ? 0 : -1;
    steps.forEach((step, index) => step.classList.toggle('is-attivo', index === activeStep));
    if (arrows) arrows.hidden = time > T.carousel - 0.2;
  }

  /* ---------- la sequenza ---------- */
  measure();
  gsap.set(pack, { scale: CAROUSEL_SCALE });
  gsap.set(porthole, { scale: 0, autoAlpha: 0 });
  placeCarousel();

  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    onUpdate: () => setDiscreteState(timeline.time()),
  });

  // 1. la giostra scorre fino ai Gamberi sgusciati
  timeline
    .to(carousel, { pos: chosenIndex, duration: T.carousel, ease: 'power1.inOut', onUpdate: placeCarousel }, 0)
    .to(SEL.background, { xPercent: -8, duration: T.open, ease: 'none' }, 0)
    // passaggio di consegne: la busta della giostra lascia il posto a quella in 3D, identica
    .set(pack, { autoAlpha: 1 }, T.handoff)
    .to(carousel, { exit: 1, duration: 0.6, ease: 'power2.in', onUpdate: placeCarousel }, T.handoff)
    .to([SEL.title, SEL.footer], { autoAlpha: 0, y: -16, duration: 0.5 }, T.handoff)
    .to('[data-h-passi]', { autoAlpha: 1, duration: 0.4 }, T.turn)

    // 2. la busta cresce, gira su se stessa e si strappa
    .to(pack, { scale: 1, duration: 0.6, ease: 'power2.out' }, T.turn)
    .fromTo(packTurn, { rotationY: 0, rotationX: 0 }, { rotationY: 360, duration: 1, ease: 'power2.inOut' }, T.turn)
    .to(packTurn, { rotationX: 8, duration: 0.5, ease: 'sine.inOut', yoyo: true, repeat: 1 }, T.turn)
    .to(tips[0], { autoAlpha: 1, y: 0, duration: 0.3 }, T.turn + 0.7)
    .fromTo(SEL.tear, { rotation: 0, x: 0, y: 0, autoAlpha: 1 }, { rotation: -16, x: () => geo.pw * 0.18, y: () => -geo.ph * 0.18, autoAlpha: 0, duration: 0.4, ease: 'power2.in' }, T.tear)
    .to(SEL.mouth, { autoAlpha: 1, duration: 0.2 }, T.tear + 0.15)

    // 3. si apre l'oblò; la busta sale, si inclina e versa nel piatto
    .to(tips[0], { autoAlpha: 0, duration: 0.25 }, T.open)
    .to(SEL.background, { autoAlpha: 0, duration: 0.6 }, T.open)
    .to(porthole, { scale: 1, autoAlpha: 1, duration: 0.8, ease: 'power3.out' }, T.open)
    .to(pack, {
      x: () => geo.pourX, y: () => geo.pourY, scale: () => geo.pourScale, rotation: POUR_ANGLE,
      duration: 0.9, ease: 'power2.inOut',
    }, T.open + 0.1)
    .to(tips[1], { autoAlpha: 1, y: 0, duration: 0.3 }, T.pour + 0.1);

  pieces.forEach((piece, index) => {
    const jitter = pieceJitter[index];
    const start = T.pour + jitter.delay * 1.1;
    const fall = 0.55;
    timeline
      .fromTo(piece,
        {
          x: () => geo.mouthX + jitter.start[0] * geo.d * 0.04 - jitter.size / 2,
          y: () => geo.mouthY + jitter.start[1] * geo.d * 0.03 - jitter.size / 2,
          rotation: 0, scale: 0.7, autoAlpha: 0,
        },
        { x: () => geo.bowlX + jitter.end[0] * BOWL.rx * geo.d - jitter.size / 2, rotation: jitter.spin, scale: 0.95, duration: fall }, start)
      .to(piece, { autoAlpha: 1, duration: 0.08 }, start)
      .to(piece, { y: () => geo.bowlY + jitter.end[1] * BOWL.ry * geo.d - jitter.size / 2, duration: fall, ease: 'power2.in' }, start)
      // atterrati, si fondono nel piatto pronto
      .to(piece, { autoAlpha: 0, scale: 0.8, duration: 0.35 }, T.fill + 0.2);
  });

  // 4. il piatto si riempie, la busta esce, la firma
  timeline
    .to(SEL.fullPlate, { autoAlpha: 1, duration: 0.6 }, T.fill)
    .to(steam, { autoAlpha: 1, duration: 0.6 }, T.pour + 0.8)
    .to(tips[1], { autoAlpha: 0, duration: 0.25 }, T.fill)
    .to(tips[2], { autoAlpha: 1, y: 0, duration: 0.3 }, T.fill + 0.2)
    .to(pack, { y: () => geo.pourY - geo.h * 0.7, rotation: POUR_ANGLE - 40, autoAlpha: 0, duration: 0.8, ease: 'power2.in' }, T.out)
    .to(SEL.signature, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power2.out' }, T.sign)
    .to({}, { duration: T.end - T.sign - 0.6 });

  gsap.set(tips, { y: 10 });
  gsap.set(SEL.signature, { y: 20 });

  const trigger = ScrollTrigger.create({
    trigger: hero,
    start: 'top top',
    end: () => `+=${Math.round(window.innerHeight * 6)}`,
    pin: stage,
    scrub: 0.8,
    animation: timeline,
    invalidateOnRefresh: true,
    onRefreshInit: () => {
      measure();
      placeCarousel();
    },
  });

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

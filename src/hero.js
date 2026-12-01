/* ==========================================================================
   Fish Atelier — hero "dalla busta al piatto"

   Cosa fa:    la sezione resta ferma e lo scroll guida una sola sequenza:
               1. la giostra delle buste scorre e si ferma sui Gamberi sgusciati;
               2. la busta scelta resta sola; prima della rotazione due tooltip
                  ("si apre facilmente", "5–9 minuti in padella"), poi gira in 3D
                  (ha uno spessore: a metà giro non diventa un foglio) e si strappa;
               3. l'oblò si apre con un cerchio che si allarga, la busta si inclina,
                  scuote e versa gamberi, paccheri e pomodorini nel piatto vuoto;
               4. il piatto si riempie, sale il fumo ("nel piatto"), poi la firma.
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
  signatureParts: '[data-h-firma] .firma > span, [data-h-firma] .h-firma-link',
  photos: '[data-h-oblo] .h-oblo-foto',
  sheen: '.busta--hero .busta-riflesso',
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
const TILT_DEG = 4;                          // inclinazione delle buste laterali: poca, tutte verso il centro
const ARC = 0.035;                           // quanto scendono le buste lontane dal centro (frazione della larghezza busta)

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
      // escono prima le vicine, poi le lontane: un'onda, non un blocco
      const leaving = isChosen ? 0 : gsap.utils.clamp(0, 1, carousel.exit * 1.6 - Math.min(away, 4) * 0.15);
      // dopo il passaggio di consegne la busta scelta della giostra resta nascosta: c'è quella in 3D
      const handedOff = isChosen && carousel.exit > 0;
      gsap.set(item, {
        x: distance * geo.spacing,
        y: Math.min(away, 3) ** 2 * geo.pw * ARC + leaving * geo.ph * 0.7,
        rotation: gsap.utils.clamp(-1.5, 1.5, distance) * TILT_DEG,
        scale: CAROUSEL_SCALE * (1 - Math.min(away, 3) * 0.1),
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
    steam.classList.toggle('is-vivo', time > T.fill - 0.2);
    const activeStep = time >= T.fill ? 2 : time >= T.tip2 ? 1 : time >= T.tip1 ? 0 : -1;
    steps.forEach((step, index) => step.classList.toggle('is-attivo', index === activeStep));
    if (arrows) arrows.hidden = time > T.carousel - 0.2;
  }

  /* ---------- la sequenza ---------- */
  measure();
  gsap.set(pack, { scale: CAROUSEL_SCALE });
  gsap.set(tips, { y: 10 });
  gsap.set(SEL.signatureParts, { autoAlpha: 0, y: 24 });
  placeCarousel();
  // su telefono i tooltip stanno uno sopra l'altro in basso: uno alla volta
  const isNarrow = () => window.matchMedia('(max-width: 860px)').matches;

  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    onUpdate: () => setDiscreteState(timeline.time()),
  });

  // 1. la giostra scorre fino ai Gamberi sgusciati
  timeline
    .to(carousel, { pos: chosenIndex, duration: T.carousel, ease: 'power1.inOut', onUpdate: placeCarousel }, 0)
    .to(SEL.background, { xPercent: -8, duration: T.open, ease: 'none' }, 0)
    // passaggio di consegne: la busta della giostra lascia il posto a quella in 3D, identica e nello stesso punto
    .set(pack, { autoAlpha: 1 }, T.handoff)
    .to(carousel, { exit: 1, duration: 0.7, ease: 'power2.in', onUpdate: placeCarousel }, T.handoff)
    .to([SEL.title, SEL.footer], { autoAlpha: 0, y: -16, duration: 0.5, ease: 'power2.out' }, T.handoff)
    .to(pack, { scale: 1, y: () => -geo.h * 0.02, duration: 0.5, ease: 'power3.out' }, T.handoff + 0.1)
    .to('[data-h-passi]', { autoAlpha: 1, duration: 0.4 }, T.tip1)

    // 2. prima della rotazione: i due tooltip attorno alla busta
    .to(tips[0], { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, T.tip1)
    .to(tips[0], { autoAlpha: () => (isNarrow() ? 0 : 1), duration: 0.2 }, T.tip2 - 0.1)
    .to(tips[1], { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, T.tip2)
    .to([tips[0], tips[1]], { autoAlpha: 0, y: -8, duration: 0.25 }, T.turn)

    // la busta gira su se stessa: un giro intero, con un'inclinazione e un piccolo salto
    .fromTo(packTurn, { rotationY: 0 }, { rotationY: 360, duration: 1, ease: 'power2.inOut' }, T.turn)
    .to(packTurn, { rotationX: 10, duration: 0.5, ease: 'sine.inOut', yoyo: true, repeat: 1 }, T.turn)
    .to(pack, { y: () => -geo.h * 0.05, duration: 0.5, ease: 'sine.inOut', yoyo: true, repeat: 1 }, T.turn)
    .fromTo(SEL.sheen, { xPercent: -25 }, { xPercent: 25, duration: 1, ease: 'power2.inOut' }, T.turn)

    // lo strappo: la striscia si solleva da destra, poi vola via; la busta ha un piccolo scatto
    .to(SEL.tear, { rotation: -7, duration: 0.15, ease: 'power1.out' }, T.tear)
    .to(SEL.tear, { rotation: -30, x: () => -geo.pw * 0.1, y: () => -geo.ph * 0.32, autoAlpha: 0, duration: 0.35, ease: 'power2.in' }, T.tear + 0.15)
    .to(packTurn, { rotation: -3, duration: 0.08, ease: 'power1.out', yoyo: true, repeat: 1 }, T.tear + 0.15)
    .to(SEL.mouth, { autoAlpha: 1, duration: 0.2 }, T.tear + 0.25)

    // 3. l'oblò si apre allargandosi dal centro; la busta va sopra il piatto e si inclina
    .to(SEL.background, { autoAlpha: 0, duration: 0.6 }, T.open)
    .fromTo(porthole, { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)', duration: 1, ease: 'power3.out' }, T.open)
    .fromTo(SEL.photos, { scale: 1.15 }, { scale: 1, duration: 1.2, ease: 'power2.out' }, T.open)
    .to(pack, {
      x: () => geo.pourX, y: () => geo.pourY, scale: () => geo.pourScale, rotation: POUR_ANGLE,
      duration: 1, ease: 'power3.inOut',
    }, T.open + 0.1)
    // mentre versa la busta scuote: due colpi di polso
    .to(pack, { rotation: POUR_ANGLE + 7, duration: 0.18, ease: 'sine.inOut', yoyo: true, repeat: 3 }, T.pour);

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
    .to(pack, { y: () => geo.pourY - geo.h * 0.7, rotation: POUR_ANGLE - 40, autoAlpha: 0, duration: 0.8, ease: 'power2.in' }, T.out)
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

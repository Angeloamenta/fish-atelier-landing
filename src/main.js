/* ==========================================================================
   Fish Atelier — Landing v5 "Carta"

   Cosa fa:    la hero (src/hero.js) porta la busta dalla giostra al piatto;
               sotto, la gamma è un nastro di pack da trascinare con la scheda
               in un dialog; ricette, valori e form completano la pagina.
   Perché:     il prodotto è sempre al primo posto: lo si sceglie, si apre,
               finisce nel piatto. Il resto della pagina resta quieto.
   Assunzioni: senza JS la pagina è completa (hero statica, schede apribili
               nella card). Con "riduci movimento" niente smooth scroll né pin.
   ========================================================================== */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { setupHero } from './hero.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

const SELECTORS = {
  header: '[data-header]',
  nav: '.main-nav',
  progress: '[data-progress]',
  darkSections: '[data-tema="scuro"]',
  hero: '[data-hero]',
  heroStage: '[data-hero-palco]',
  heroLines: '[data-hero-riga]',
  porthole: '[data-oblo]',
  portholeRing: '[data-oblo-anello]',
  portholeSignature: '[data-oblo-firma]',
  route: '[data-rotta]',
  stops: '[data-tappa]',
  video: '[data-video]',
  rail: '[data-binario]',
  railControls: '[data-comandi]',
  filters: '[data-filtri]',
  dialog: '[data-dialog]',
  drift: '[data-deriva]',
  valueRows: '[data-valore]',
  band: '[data-fascia]',
  form: '[data-form]',
  splitTitles: 'main .h2',
};

const DURATION = { fast: 0.32, base: 0.6, slow: 1.1 };
const EASE = { out: 'expo.out', inOut: 'power3.inOut', soft: 'power2.out' };

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let lenis = null;

/* ==========================================================================
   SCROLL MORBIDO — un solo ticker per Lenis e ScrollTrigger
   ========================================================================== */
function setupSmoothScroll() {
  if (reducedMotion) return;
  // allowNestedScroll: il nastro orizzontale della gamma scorre da solo con trackpad e rotella
  lenis = new Lenis({ lerp: 0.1, allowNestedScroll: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const id = link.getAttribute('href');
      if (id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      event.preventDefault();
      // posizione assoluta in px: con un elemento Lenis aggiungerebbe lo scroll-padding-top dell'html.
      // Si arriva con la sezione in cima: l'header copre il suo margine superiore, del suo stesso colore,
      // invece di lasciarci sotto l'ultima striscia della sezione precedente.
      const destination = window.scrollY + target.getBoundingClientRect().top;
      lenis.scrollTo(destination, { duration: 1.4 });
      history.replaceState(null, '', id);
    });
  });
}

/* ==========================================================================
   NAVIGAZIONE — la voce della sezione in vista resta segnata
   ========================================================================== */
function setupNavCurrent() {
  const links = gsap.utils.toArray(`${SELECTORS.nav} a[href^="#"]`);
  const setCurrent = (activeLink) => {
    links.forEach((link) => {
      if (link === activeLink) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  links.forEach((link) => {
    const section = document.querySelector(link.getAttribute('href'));
    if (!section) return;
    ScrollTrigger.create({
      trigger: section,
      start: 'top center',
      end: 'bottom center',
      onToggle: (self) => {
        if (self.isActive) setCurrent(link);
        else if (link.hasAttribute('aria-current')) setCurrent(null);
      },
    });
  });
}

/* ==========================================================================
   HEADER E BARRA: chiari sul ghiaccio, ribaltati sulle sezioni scure
   ========================================================================== */
const darkUnderHeader = new Set();
const darkUnderBar = new Set();
let heroIsDark = false;

function applyTheme() {
  const header = document.querySelector(SELECTORS.header);
  const bar = document.querySelector(SELECTORS.progress);
  header?.classList.toggle('is-scuro', heroIsDark || darkUnderHeader.size > 0);
  bar?.classList.toggle('is-scuro', heroIsDark || darkUnderBar.size > 0);
}

function setupHeaderTheme() {
  const header = document.querySelector(SELECTORS.header);
  if (!header) return;
  const headerMiddle = () => header.offsetHeight / 2;

  document.querySelectorAll(SELECTORS.darkSections).forEach((section) => {
    ScrollTrigger.create({
      trigger: section,
      start: () => `top top+=${headerMiddle()}`,
      end: () => `bottom top+=${headerMiddle()}`,
      onToggle: (self) => { self.isActive ? darkUnderHeader.add(section) : darkUnderHeader.delete(section); applyTheme(); },
    });
    ScrollTrigger.create({
      trigger: section, start: 'top center', end: 'bottom center',
      onToggle: (self) => { self.isActive ? darkUnderBar.add(section) : darkUnderBar.delete(section); applyTheme(); },
    });
  });

  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function setupProgressBar() {
  const fill = document.querySelector(`${SELECTORS.progress} span`);
  if (!fill) return;
  const setScale = gsap.quickSetter(fill, 'scaleY');
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => setScale(self.progress),
  });
}

/* ==========================================================================
   VIDEO — la cornice si allarga mentre arriva
   ========================================================================== */
function setupVideo() {
  const frame = document.querySelector(SELECTORS.video);
  if (!frame || reducedMotion) return;
  gsap.fromTo(frame,
    { clipPath: 'inset(8% 14% 8% 14% round 999px)' },
    {
      clipPath: 'inset(0% 0% 0% 0% round 16px)', ease: 'none',
      scrollTrigger: { trigger: frame, start: 'top 95%', end: 'center 55%', scrub: 0.6 },
    });
}

/* ==========================================================================
   LA GAMMA — nastro trascinabile, filtri, scheda nel dialog
   ========================================================================== */
function setupRail() {
  const rail = document.querySelector(SELECTORS.rail);
  const controls = document.querySelector(SELECTORS.railControls);
  if (!rail || !controls) return;
  controls.hidden = false;

  const previousButton = controls.querySelector('[data-prev]');
  const nextButton = controls.querySelector('[data-next]');
  const fill = controls.querySelector('[data-nastro-pieno]');

  const updateControls = () => {
    const maxScroll = rail.scrollWidth - rail.clientWidth;
    const visibleShare = rail.clientWidth / rail.scrollWidth;
    const progress = maxScroll > 0 ? rail.scrollLeft / maxScroll : 1;
    fill.style.transform = `scaleX(${visibleShare + (1 - visibleShare) * progress})`;
    previousButton.disabled = rail.scrollLeft < 4;
    nextButton.disabled = rail.scrollLeft > maxScroll - 4;
  };

  const step = (direction) => {
    const card = rail.querySelector('.referenza:not([hidden])');
    const distance = card ? card.offsetWidth * 2 : rail.clientWidth * 0.8;
    rail.scrollBy({ left: direction * distance, behavior: reducedMotion ? 'auto' : 'smooth' });
  };
  previousButton.addEventListener('click', () => step(-1));
  nextButton.addEventListener('click', () => step(1));
  rail.addEventListener('scroll', updateControls, { passive: true });
  window.addEventListener('resize', updateControls);
  updateControls();

  setupRailDrag(rail);
  return updateControls;
}

// trascinamento col mouse (su touch lo scroll nativo basta già)
function setupRailDrag(rail) {
  let startX = 0;
  let startScroll = 0;
  let dragging = false;
  let moved = false;

  rail.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    dragging = true;
    moved = false;
    startX = event.clientX;
    startScroll = rail.scrollLeft;
  });
  window.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const delta = event.clientX - startX;
    if (Math.abs(delta) > 6 && !moved) {
      moved = true;
      rail.classList.add('is-trascinando');
    }
    if (moved) rail.scrollLeft = startScroll - delta;
  });
  window.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    rail.classList.remove('is-trascinando');
  });
  // dopo un trascinamento il rilascio non deve aprire la scheda
  rail.addEventListener('click', (event) => {
    if (moved) { event.preventDefault(); event.stopPropagation(); moved = false; }
  }, true);
}

function setupFilters(onChange) {
  const group = document.querySelector(SELECTORS.filters);
  const rail = document.querySelector(SELECTORS.rail);
  if (!group || !rail) return;
  group.hidden = false;

  const buttons = [...group.querySelectorAll('[data-filtro]')];
  const items = [...rail.querySelectorAll('.referenza')];

  // all'arrivo vale il filtro già premuto nel markup (le novità), senza animazione
  const initial = buttons.find((button) => button.getAttribute('aria-pressed') === 'true');
  if (initial) items.forEach((item) => { item.hidden = initial.dataset.filtro !== 'tutte' && item.dataset.gruppo !== initial.dataset.filtro; });

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      const filter = button.dataset.filtro;
      buttons.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
      items.forEach((item) => { item.hidden = filter !== 'tutte' && item.dataset.gruppo !== filter; });
      rail.scrollLeft = 0;
      onChange?.();
      if (!reducedMotion) {
        gsap.fromTo(items.filter((item) => !item.hidden),
          { y: 24, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: DURATION.base, ease: EASE.out, stagger: 0.04, clearProps: 'transform,opacity,visibility' });
      }
    });
  });
}

// apre la scheda di una referenza nel dialog; senza dialog apre il <details> nella card
let openCard = (card) => {
  const details = card.querySelector('[data-scheda]');
  if (details) details.open = true;
  card.scrollIntoView({ block: 'center' });
};

function setupProductDialog() {
  const dialog = document.querySelector(SELECTORS.dialog);
  if (!dialog || typeof dialog.showModal !== 'function') return; // senza dialog resta la scheda dentro la card

  const packSlot = dialog.querySelector('[data-scheda-pack]');
  const statusSlot = dialog.querySelector('[data-scheda-stato]');
  const titleSlot = dialog.querySelector('[data-scheda-titolo]');
  const entriesSlot = dialog.querySelector('[data-scheda-voci]');
  const sampleLink = dialog.querySelector('[data-scheda-cta]');

  openCard = (card) => {
    const pack = card.querySelector('.busta').cloneNode(true);
    pack.classList.remove('busta--card');
    const image = pack.querySelector('img');
    image.src = 'assets/img/pack-finestre.webp';
    image.removeAttribute('loading');

    packSlot.replaceChildren(pack);
    const status = card.querySelector('.referenza-stato');
    statusSlot.textContent = status.textContent;
    statusSlot.className = status.className;
    titleSlot.textContent = card.querySelector('.referenza-nome').textContent;
    const entries = card.querySelector('.scheda-voci').cloneNode(true);
    entriesSlot.replaceChildren(entries);

    dialog.showModal();
    lenis?.stop();
  };
  document.querySelectorAll('[data-scheda] > summary').forEach((summary) => {
    summary.addEventListener('click', (event) => {
      event.preventDefault();
      openCard(summary.closest('.referenza-card'));
    });
  });

  dialog.addEventListener('close', () => lenis?.start());
  dialog.querySelector('[data-chiudi]').addEventListener('click', () => dialog.close());
  // clic sul fondo scuro: chiude
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  // "Chiedi un campione": chiude, porta al form e preseleziona la richiesta giusta
  sampleLink.addEventListener('click', (event) => {
    event.preventDefault();
    dialog.close();
    const choice = document.querySelector('input[name="richiesta"][value="campioni"]');
    if (choice) choice.checked = true;
    const message = document.querySelector('#f-msg');
    if (message && !message.value) message.value = `Vorrei ricevere un campione di: ${titleSlot.textContent}.`;
    const target = document.querySelector('#buyer');
    if (lenis) lenis.scrollTo(target, { duration: 1.4 });
    else target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  });
}

/* ==========================================================================
   LE RICETTE — il menù: la riga sotto il cursore (o col focus) porta il suo piatto nell'oblò
   ========================================================================== */
function setupRecipeMenu() {
  const rows = [...document.querySelectorAll('[data-menu-riga]')];
  const photos = [...document.querySelectorAll('[data-menu-foto]')];
  if (!rows.length || !photos.length) return;
  let active = 0;
  const show = (index) => {
    if (index === active) return;
    photos[active].classList.remove('is-attiva');
    photos[index].classList.add('is-attiva');
    rows[active].classList.remove('is-attiva');
    rows[index].classList.add('is-attiva');
    active = index;
  };
  rows[0].classList.add('is-attiva');
  rows.forEach((row, index) => {
    row.addEventListener('pointerenter', () => show(index));
    row.addEventListener('focusin', () => show(index));
  });
}

/* ==========================================================================
   PERCHÉ PREMIUM — le parole entrano, i disegni derivano
   ========================================================================== */
function setupValueRows() {
  if (reducedMotion) return;
  gsap.utils.toArray(SELECTORS.valueRows).forEach((row) => {
    gsap.from(row.querySelectorAll('.valore-parola, p'), {
      x: -24, autoAlpha: 0, duration: DURATION.slow, ease: EASE.out, stagger: 0.12,
      scrollTrigger: { trigger: row, start: 'top 80%', once: true },
    });
  });
  gsap.utils.toArray(SELECTORS.drift).forEach((drawing, index) => {
    gsap.fromTo(drawing,
      { yPercent: 12, rotation: index % 2 ? 6 : -6 },
      { yPercent: -12, rotation: index % 2 ? -3 : 3, ease: 'none',
        scrollTrigger: { trigger: drawing.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
}

function setupSplitTitles() {
  if (reducedMotion) return;
  document.querySelectorAll(SELECTORS.splitTitles).forEach((title) => {
    const split = SplitText.create(title, { type: 'lines', mask: 'lines' });
    gsap.from(split.lines, {
      yPercent: 105, duration: DURATION.slow, ease: EASE.out, stagger: 0.08,
      scrollTrigger: { trigger: title, start: 'top 85%', once: true },
    });
  });
}

function setupBand() {
  const band = document.querySelector(SELECTORS.band);
  if (!band || reducedMotion) return;
  // la fascia dei pesci scorre di lato mentre il footer entra
  gsap.fromTo(band, { '--x': '0px' }, {
    '--x': '-320px', ease: 'none',
    scrollTrigger: { trigger: band, start: 'top bottom', end: 'bottom top', scrub: true },
    onUpdate() { band.style.backgroundPositionX = band.style.getPropertyValue('--x'); },
  });
}

/* ==========================================================================
   FORM — validazione e invio a Netlify Forms
   ========================================================================== */
function setupForm() {
  const form = document.querySelector(SELECTORS.form);
  if (!form) return;

  const rules = [
    { input: form.querySelector('#f-nome'), valid: (value) => value.trim().length > 1 },
    { input: form.querySelector('#f-insegna'), valid: (value) => value.trim().length > 1 },
    { input: form.querySelector('#f-email'), valid: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) },
    { input: form.querySelector('#f-privacy'), valid: (_value, input) => input.checked },
  ];

  const validate = ({ input, valid }) => {
    const ok = valid(input.value, input);
    input.closest('.campo').classList.toggle('ha-errore', !ok);
    input.setAttribute('aria-invalid', String(!ok));
    return ok;
  };

  rules.forEach((rule) => {
    rule.input.addEventListener('blur', () => { if (rule.input.value || rule.input.type === 'checkbox') validate(rule); });
    rule.input.addEventListener('input', () => { if (rule.input.closest('.ha-errore')) validate(rule); });
    rule.input.addEventListener('change', () => { if (rule.input.closest('.ha-errore')) validate(rule); });
  });

  const submitButton = form.querySelector('button[type="submit"]');
  const errorMessage = form.querySelector('.modulo-esito--errore');
  const successMessage = form.querySelector('.modulo-esito:not(.modulo-esito--errore)');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const results = rules.map(validate);
    if (!results.every(Boolean)) {
      rules[results.indexOf(false)].input.focus();
      return;
    }
    // le richieste arrivano in Netlify > Forms > assaggi
    submitButton.disabled = true;
    errorMessage.hidden = true;
    try {
      const response = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString(),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      successMessage.hidden = false;
      successMessage.focus?.();
    } catch (error) {
      submitButton.disabled = false;
      errorMessage.hidden = false;
    }
  });
}

/* ---------- Avvio ---------- */
function init() {
  setupSmoothScroll();
  setupProductDialog();
  setupHero({ reducedMotion, openCard: (card) => openCard(card), getLenis: () => lenis });
  setupVideo();
  const updateRail = setupRail();
  setupFilters(updateRail);
  setupValueRows();
  setupRecipeMenu();
  setupSplitTitles();
  setupBand();
  setupForm();
  setupNavCurrent();
  // dopo i pin della hero e del palco: così i trigger del tema tengono conto dello spazio aggiunto
  setupHeaderTheme();
  setupProgressBar();

  // i font cambiano le misure: ricalcolo i trigger quando sono pronti
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

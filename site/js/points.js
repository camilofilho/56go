// anime.js effects that point at what matters on the home page:
// the 128 Pixeles TV (rotating ads and hotspots), prices that count up,
// pins next to key plan features, and cards that come in one after another.
// Content is complete without this file. Hidden-before-animation states are set here only,
// and only when the person has not asked for reduced motion.
import { animate, stagger } from './vendor/anime.esm.min.js';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function onceInView(el, run, amount = 0.3) {
  if (!('IntersectionObserver' in window)) { run(); return; }
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); run(); }
  }, { threshold: amount });
  io.observe(el);
}

const clp = (n) => `$${Math.round(n).toLocaleString('es-CL')}`;

/* Pins: a small label pointing at a plan feature. Added for everyone; only the entrance moves. */
function addPins(motion) {
  document.querySelectorAll('[data-pin]').forEach((li) => {
    if (li.querySelector('.pin')) return;
    const pin = document.createElement('span');
    pin.className = 'pin';
    pin.textContent = li.dataset.pin;
    li.append(pin);
    if (!motion) return;
    pin.style.opacity = '0';
    onceInView(li, () => animate(pin, { opacity: [0, 1], translateX: [-14, 0], duration: 600, delay: 250, ease: 'outBack(1.6)' }), 0.6);
  });
}

/* Prices count up from zero the first time they appear. */
function countPrices() {
  document.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count);
    onceInView(el, () => {
      const box = { n: 0 };
      animate(box, { n: target, duration: 1100, ease: 'outExpo', onUpdate: () => { el.textContent = clp(box.n); }, onComplete: () => { el.textContent = clp(target); } });
    }, 0.8);
  });
}

/* Groups of cards come in one after another. */
function staggerGroups() {
  document.querySelectorAll('[data-stagger]').forEach((group) => {
    const items = [...group.children];
    const box = group.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) return; // already on screen: leave it be
    items.forEach((i) => { i.style.opacity = '0'; });
    onceInView(group, () => animate(items, { opacity: [0, 1], translateY: [28, 0], duration: 700, delay: stagger(110), ease: 'outExpo' }), 0.15);
  });
}

/* The TV: ads take turns, a bar shows the time left, hotspots pop in and keep pulsing. */
function initTv(motion) {
  const tv = document.querySelector('[data-tv]');
  if (!tv) return;
  const slides = [...tv.querySelectorAll('[data-tv-slide]')];
  const bar = tv.querySelector('[data-tv-bar]');
  const spots = [...tv.querySelectorAll('[data-hotspot]')];
  tv.dataset.tvState = 'ready';
  if (!motion) return; // first slide and every hotspot stay visible, without movement

  spots.forEach((s) => { s.style.opacity = '0'; });
  let at = 0, timer = 0, running = false;
  const HOLD = 3600;

  function show(next) {
    const from = slides[at], to = slides[next];
    if (from !== to) {
      animate(from, { opacity: [1, 0], translateY: [0, -16], duration: 420, ease: 'inQuad', onComplete: () => from.classList.remove('is-on') });
      to.classList.add('is-on');
      animate(to, { opacity: [0, 1], translateY: [22, 0], duration: 620, ease: 'outExpo' });
    }
    at = next;
    tv.dataset.tvSlide = String(at);
    if (bar) animate(bar, { scaleX: [0, 1], duration: HOLD, ease: 'linear' });
  }
  function loop() { timer = window.setTimeout(() => { show((at + 1) % slides.length); loop(); }, HOLD); }
  function start() { if (running) return; running = true; show(at); loop(); }
  function stop() { running = false; window.clearTimeout(timer); }

  let popped = false;
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      start();
      if (!popped) {
        popped = true;
        animate(spots, { opacity: [0, 1], scale: [0.4, 1], duration: 700, delay: stagger(260, { start: 400 }), ease: 'outBack(2)' });
        animate(spots.map((s) => s.querySelector('i')), { scale: [1, 1.35], duration: 900, delay: stagger(300), loop: true, alternate: true, ease: 'inOutSine' });
      }
    } else stop();
  }, { threshold: 0.35 }).observe(tv);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
}

export function initPoints() {
  const motion = !reduced();
  addPins(motion);
  initTv(motion);
  if (!motion) return;
  countPrices();
  staggerGroups();
  document.documentElement.dataset.points = 'on';
}

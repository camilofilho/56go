// Movement for the public pages: section reveals, the scroll path and the hero particles.
// Rule: content is visible by default. Hidden-before-reveal states are set here, only
// after Motion has loaded and only when the person has not asked for reduced motion.

const RED = '#FF002F';
const BLUE = '#127EFF';

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function loadMotion() {
  if (window.Motion) return Promise.resolve(window.Motion);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('./vendor/motion.js', import.meta.url).href;
    script.onload = () => (window.Motion ? resolve(window.Motion) : reject(new Error('Motion missing')));
    script.onerror = () => reject(new Error('Motion failed to load'));
    document.head.append(script);
  });
}

/* Which section is on screen: plain state, not animation, so it always runs. */
function trackSections() {
  const links = [...document.querySelectorAll('[data-trail]')];
  if (!links.length || !('IntersectionObserver' in window)) return;
  const order = links.map((a) => a.dataset.trail);
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const at = order.indexOf(entry.target.id);
      links.forEach((a, i) => {
        a.classList.toggle('is-current', i === at);
        a.classList.toggle('is-past', i < at);
        if (i === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    }
  }, { rootMargin: '-45% 0px -45% 0px' });
  order.forEach((id) => { const el = document.getElementById(id); if (el) observer.observe(el); });
}

function setProgress(value) {
  const p = Math.max(0, Math.min(1, value));
  const svg = document.querySelector('[data-scroll-path]');
  if (svg) {
    svg.dataset.progress = String(Math.round(p * 1000) / 1000);
    const draw = svg.querySelector('.trail__draw');
    if (draw) draw.style.strokeDashoffset = String(1 - p);
  }
  const bar = document.querySelector('[data-progress-bar]');
  if (bar) bar.style.transform = `scaleX(${p})`;
}

function initReveals({ animate, inView }) {
  const targets = [...document.querySelectorAll('[data-reveal], #tool-grid, #route-grid, #source-grid')];
  for (const el of targets) {
    const box = el.getBoundingClientRect();
    const onScreen = box.top < window.innerHeight && box.bottom > 0;
    const siblings = [...el.parentElement.children].filter((c) => targets.includes(c));
    const delay = Math.min(siblings.indexOf(el), 6) * 0.07;
    if (onScreen) {
      animate(el, { opacity: [0, 1], y: [18, 0] }, { duration: 0.6, delay: 0.1 + delay, ease: [0.22, 1, 0.36, 1] });
      continue;
    }
    el.style.opacity = '0';
    inView(el, () => {
      animate(el, { opacity: 1, y: [26, 0] }, { duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] });
    }, { amount: 0.15 });
  }
}

function initMicro({ animate, hover, press }) {
  hover('.btn, .chip', (el) => {
    animate(el, { scale: 1.03 }, { type: 'spring', stiffness: 420, damping: 22 });
    return () => animate(el, { scale: 1 }, { type: 'spring', stiffness: 420, damping: 26 });
  });
  press('.btn, .chip', (el) => {
    animate(el, { scale: 0.97 }, { duration: 0.1 });
    return () => animate(el, { scale: 1 }, { type: 'spring', stiffness: 500, damping: 24 });
  });
  hover('.card--interactive, .path', (el) => {
    animate(el, { y: -4 }, { type: 'spring', stiffness: 320, damping: 22 });
    return () => animate(el, { y: 0 }, { type: 'spring', stiffness: 320, damping: 26 });
  });
  document.addEventListener('modal:open', (event) => {
    const panel = event.target.querySelector('.modal__panel');
    if (panel) animate(panel, { opacity: [0, 1], y: [28, 0], scale: [0.97, 1] }, { duration: 0.32, ease: [0.22, 1, 0.36, 1] });
  });
  // The hero artwork leans a little toward the pointer.
  const art = document.querySelector('.hero__art');
  const hero = document.querySelector('.hero');
  if (art && hero && window.matchMedia('(pointer: fine)').matches) {
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      const dx = (e.clientX - r.left) / r.width - 0.5;
      const dy = (e.clientY - r.top) / r.height - 0.5;
      animate(art, { x: dx * 18, y: dy * 14, rotate: dx * 1.5 }, { type: 'spring', stiffness: 60, damping: 16 });
    });
    hero.addEventListener('pointerleave', () => animate(art, { x: 0, y: 0, rotate: 0 }, { type: 'spring', stiffness: 60, damping: 16 }));
  }
}

/* Hero particles: small slashes and dots in the brand colors, drawn on a light canvas. */
function initParticles() {
  const canvas = document.querySelector('[data-particles]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const host = canvas.parentElement;
  const count = window.innerWidth < 700 ? 16 : 42;
  canvas.dataset.particlesCount = String(count);
  let width = 0, height = 0, running = false, frame = 0;
  const pointer = { x: -9999, y: -9999 };
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    width = host.clientWidth; height = host.clientHeight;
    canvas.width = width * dpr; canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  const particles = Array.from({ length: count }, (_, i) => ({
    x: Math.random() * width, y: Math.random() * height,
    vx: 0.12 + Math.random() * 0.22, vy: -(0.18 + Math.random() * 0.3),
    ox: 0, oy: 0,
    size: 4 + Math.random() * 9,
    color: i % 3 === 0 ? BLUE : RED,
    slash: i % 4 !== 0,
    alpha: 0.1 + Math.random() * 0.22,
  }));

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) {
      p.x += p.vx; p.y += p.vy;
      if (p.y < -20) { p.y = height + 20; p.x = Math.random() * width; }
      if (p.x > width + 20) p.x = -20;
      // Gentle push away from the pointer, easing back afterwards.
      const dx = p.x - pointer.x, dy = p.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 130 && dist > 0) {
        const force = (1 - dist / 130) * 1.6;
        p.ox += (dx / dist) * force; p.oy += (dy / dist) * force;
      }
      p.ox *= 0.92; p.oy *= 0.92;
      const x = p.x + p.ox, y = p.y + p.oy;
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.slash) {
        const w = p.size, h = p.size * 1.5;
        ctx.moveTo(x + w * 0.45, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w * 0.55, y + h); ctx.lineTo(x, y + h);
      } else {
        ctx.arc(x, y, p.size / 3, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (running) frame = requestAnimationFrame(draw);
  }
  function start() { if (running) return; running = true; canvas.dataset.particlesState = 'on'; frame = requestAnimationFrame(draw); }
  function stop() { running = false; cancelAnimationFrame(frame); canvas.dataset.particlesState = 'paused'; }

  let visible = true;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !document.hidden) start(); else stop();
  }).observe(host);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (visible) start(); });
  window.addEventListener('resize', resize);
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
  });
  host.addEventListener('pointerleave', () => { pointer.x = -9999; pointer.y = -9999; });
  start();
}

function turnOff() {
  setProgress(1);
  const canvas = document.querySelector('[data-particles]');
  if (canvas) canvas.dataset.particlesState = 'off';
  document.documentElement.dataset.motion = 'off';
}

export async function initMotion() {
  trackSections();
  if (prefersReducedMotion()) { turnOff(); return; }
  let Motion;
  try {
    Motion = await loadMotion();
  } catch {
    turnOff();
    return;
  }
  setProgress(0);
  Motion.scroll((progress) => setProgress(progress));
  initReveals(Motion);
  initMicro(Motion);
  initParticles();
  document.documentElement.dataset.motion = 'on';
}

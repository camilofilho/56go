// Hero slider. Without JavaScript the slides are a plain sideways-scrolling list; this adds
// arrows, dots, keyboard order and unattended advance (off when the person prefers less motion).
const INTERVAL = 6000;

export function initSlider(root) {
  const track = root.querySelector('[data-track]');
  const slides = [...root.querySelectorAll('[data-slide]')];
  const dotsBox = root.querySelector('[data-dots]');
  if (!track || slides.length === 0) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0;

  const dots = slides.map((_, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'slider__dot';
    dot.dataset.dot = String(i);
    dot.setAttribute('aria-label', `Ir a la novedad ${i + 1} de ${slides.length}`);
    dot.addEventListener('click', () => go(i));
    dotsBox.append(dot);
    return dot;
  });

  function mark(i) {
    index = i;
    slides.forEach((slide, n) => {
      const on = n === i;
      if (on) slide.setAttribute('aria-current', 'true'); else slide.removeAttribute('aria-current');
      // Slides off screen stay out of the keyboard's way.
      slide.querySelectorAll('a, button').forEach((el) => { el.tabIndex = on ? 0 : -1; });
    });
    dots.forEach((dot, n) => { if (n === i) dot.setAttribute('aria-current', 'true'); else dot.removeAttribute('aria-current'); });
  }

  function go(i) {
    const next = (i + slides.length) % slides.length;
    mark(next);
    track.scrollTo({ left: slides[next].offsetLeft - track.offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
  }

  root.querySelector('[data-prev]').addEventListener('click', () => go(index - 1));
  root.querySelector('[data-next]').addEventListener('click', () => go(index + 1));

  // A swipe or trackpad scroll moves the track by hand: follow it once it settles.
  track.addEventListener('scrollend', () => {
    const nearest = slides.reduce((best, slide, n) => (
      Math.abs(slide.offsetLeft - track.offsetLeft - track.scrollLeft) < Math.abs(slides[best].offsetLeft - track.offsetLeft - track.scrollLeft) ? n : best), 0);
    if (nearest !== index) mark(nearest);
  });

  // Unattended advance, paused while someone is pointing at or tabbing through the slider.
  if (!reduce && slides.length > 1) {
    let timer = null;
    const start = () => { if (!timer) timer = setInterval(() => { if (!document.hidden) go(index + 1); }, INTERVAL); };
    const stop = () => { clearInterval(timer); timer = null; };
    root.addEventListener('pointerenter', stop);
    root.addEventListener('pointerleave', start);
    root.addEventListener('focusin', stop);
    root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) start(); });
    start();
  }

  mark(0);
  root.setAttribute('data-ready', '');
}

// HTML for the home page cards. Pure functions: used in the browser by home.js and by
// scripts/prerender.mjs, which writes the same markup into index.html so the page reads without JavaScript.
import { escapeHtml as h } from './text.js';

export function courseCard(c, i) {
  return `
    <button type="button" class="card card--interactive tool course" data-course="${h(c.id)}">
      <span class="tool__meta"><span>Curso ${String(i + 1).padStart(2, '0')}</span><span>En línea</span></span>
      <h3>${h(c.name)}</h3>
      <p>${h(c.summary)}</p>
      <span class="tool__foot"><span class="tag tag--soon">Próximamente</span><span class="tool__more">Ver más</span></span>
    </button>`;
}

export function sourceCard(s, i) {
  return `
  <article class="card source">
    <span class="source__n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
    <h3>${h(s.name)}</h3>
    <p>${h(s.summary)}</p>
    <p class="source__links">${s.links.map(([label, url]) => `<a class="btn btn--secondary" href="${h(url)}" target="_blank" rel="noopener">${h(label)}<span class="sr-only"> (se abre en otra pestaña)</span></a>`).join('')}</p>
  </article>`;
}

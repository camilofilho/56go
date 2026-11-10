// HTML for the catalog cards. Pure functions: used in the browser by home.js and by scripts/prerender.mjs,
// which writes the same markup into index.html so the page reads without JavaScript.
import { escapeHtml as h } from './text.js';

export function statusTag(tool) {
  return tool.status === 'available'
    ? '<span class="tag tag--available">Demo disponible</span>'
    : '<span class="tag tag--soon">Próximamente</span>';
}

export function filterChips(categories) {
  return ['Todas', ...categories].map((c) =>
    `<button type="button" class="chip" data-filter="${h(c)}" aria-pressed="${c === 'Todas'}">${h(c)}</button>`).join('');
}

export function toolCard(t) {
  return `
    <button type="button" class="card card--interactive tool" data-tool="${h(t.id)}" data-category="${h(t.category)}">
      <span class="tool__meta"><span>${h(t.category)}</span><span>${h(t.plan)}</span></span>
      <h3>${h(t.name)}</h3>
      <p>${h(t.summary)}</p>
      <span class="tool__foot">${statusTag(t)}<span class="tool__more">Ver detalle</span></span>
    </button>`;
}

export function routeCard(r, i) {
  return `
  <button type="button" class="card card--interactive route" data-route="${h(r.id)}">
    <span class="route__n">Ruta ${String(i + 1).padStart(2, '0')}</span>
    <h3>${h(r.name)}</h3>
    <p>${h(r.summary)}</p>
    <span class="tool__foot"><span class="tag tag--soon">${r.lessons.length} clases propuestas</span><span class="tool__more">Ver temario</span></span>
  </button>`;
}

export function sourceCard(s) {
  return `
  <article class="card source">
    <h3>${h(s.name)}</h3>
    <p>${h(s.summary)}</p>
    <p class="source__links">${s.links.map(([label, url]) => `<a href="${h(url)}" target="_blank" rel="noopener">${h(label)}<span class="sr-only"> (se abre en otra pestaña)</span></a>`).join('')}</p>
  </article>`;
}

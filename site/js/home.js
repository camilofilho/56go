import { renderLayout } from './layout.js';
import { initModalTriggers, openModal, closeModal } from './modal.js';
import { normalize, escapeHtml as h } from './text.js';
import { TOOLS, ROUTES, SOURCES, CATEGORIES } from './catalog-data.js';

renderLayout();
initModalTriggers();

/* Tools */
const grid = document.querySelector('#tool-grid');
const search = document.querySelector('#tool-search');
const filters = document.querySelector('#tool-filters');
let activeFilter = 'Todas';

filters.innerHTML = ['Todas', ...CATEGORIES].map((c) =>
  `<button type="button" class="chip" data-filter="${h(c)}" aria-pressed="${c === 'Todas'}">${h(c)}</button>`).join('');

function statusTag(tool) {
  return tool.status === 'available'
    ? '<span class="tag tag--available">Demo disponible</span>'
    : '<span class="tag tag--soon">Próximamente</span>';
}

function renderTools() {
  const q = normalize(search.value);
  const items = TOOLS.filter((t) => (activeFilter === 'Todas' || t.category === activeFilter)
    && normalize(`${t.name} ${t.summary} ${t.category}`).includes(q));
  grid.innerHTML = items.map((t) => `
    <button type="button" class="card card--interactive tool" data-tool="${h(t.id)}" data-category="${h(t.category)}">
      <span class="tool__meta"><span>${h(t.category)}</span><span>${h(t.plan)}</span></span>
      <h3>${h(t.name)}</h3>
      <p>${h(t.summary)}</p>
      <span class="tool__foot">${statusTag(t)}<span class="tool__more">Ver detalle</span></span>
    </button>`).join('')
    || '<p class="empty" role="status">No encontramos herramientas con esa búsqueda. Prueba otra palabra o categoría.</p>';
}

filters.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-filter]');
  if (!chip) return;
  activeFilter = chip.dataset.filter;
  filters.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === chip)));
  renderTools();
});
search.addEventListener('input', renderTools);

grid.addEventListener('click', (e) => {
  const card = e.target.closest('[data-tool]');
  if (!card) return;
  const t = TOOLS.find((x) => x.id === card.dataset.tool);
  const available = t.status === 'available';
  openModal({
    title: t.name,
    content: `
      <p class="modal__meta">${h(t.category)} · ${h(t.plan)} ${statusTag(t)}</p>
      <p>${h(t.summary)}</p>
      <h3>Qué contempla</h3>
      <ul>${t.detail.map((d) => `<li>${h(d)}</li>`).join('')}</ul>
      ${available
        ? '<div class="notice"><p>Hoy puedes probarla como demostración: los datos se guardan solo en tu navegador.</p></div><p class="modal__actions"><a class="btn btn--primary" href="studio.html">Abrir el estudio</a></p>'
        : '<div class="notice"><p>Esta herramienta está en preparación. Todavía no se puede activar ni comprar. La modalidad indicada corresponde a la propuesta de 56GO.</p></div>'}`,
  });
});
renderTools();

/* Learning routes */
const routeGrid = document.querySelector('#route-grid');
routeGrid.innerHTML = ROUTES.map((r, i) => `
  <button type="button" class="card card--interactive route" data-route="${h(r.id)}">
    <span class="route__n">Ruta ${String(i + 1).padStart(2, '0')}</span>
    <h3>${h(r.name)}</h3>
    <p>${h(r.summary)}</p>
    <span class="tool__foot"><span class="tag tag--soon">${r.lessons.length} clases propuestas</span><span class="tool__more">Ver temario</span></span>
  </button>`).join('');
routeGrid.addEventListener('click', (e) => {
  const card = e.target.closest('[data-route]');
  if (!card) return;
  const r = ROUTES.find((x) => x.id === card.dataset.route);
  const total = r.lessons.reduce((sum, l) => sum + l[1], 0);
  openModal({
    title: r.name,
    content: `
      <p>${h(r.summary)}</p>
      <p class="modal__meta">Temario propuesto · ${total} minutos estimados</p>
      <ol class="syllabus">${r.lessons.map(([name, min]) => `<li><span>${h(name)}</span><small>${min} min</small></li>`).join('')}</ol>
      <div class="notice"><p>Las duraciones son estimadas. Aún no hay videos, matrícula ni certificados disponibles.</p></div>`,
  });
});

/* Official sources */
document.querySelector('#source-grid').innerHTML = SOURCES.map((s) => `
  <article class="card source">
    <h3>${h(s.name)}</h3>
    <p>${h(s.summary)}</p>
    <p class="source__links">${s.links.map(([label, url]) => `<a href="${h(url)}" target="_blank" rel="noopener">${h(label)}<span class="sr-only"> (se abre en otra pestaña)</span></a>`).join('')}</p>
  </article>`).join('');

document.addEventListener('click', (e) => { if (e.target.closest('[data-modal-close]')) closeModal(); });

import('./motion.js').then((m) => m.initMotion()).catch(() => {});

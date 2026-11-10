import { renderLayout, signedIn } from './layout.js';
import { initModalTriggers, openModal, closeModal } from './modal.js';
import { normalize, escapeHtml as h } from './text.js';
import { TOOLS, ROUTES, SOURCES, CATEGORIES } from './catalog-data.js';
import { statusTag, filterChips, toolCard, routeCard, sourceCard } from './cards.js';

renderLayout();
initModalTriggers();

/* Tools */
const grid = document.querySelector('#tool-grid');
const search = document.querySelector('#tool-search');
const filters = document.querySelector('#tool-filters');
let activeFilter = 'Todas';

filters.innerHTML = filterChips(CATEGORIES);

function renderTools() {
  const q = normalize(search.value);
  const items = TOOLS.filter((t) => (activeFilter === 'Todas' || t.category === activeFilter)
    && normalize(`${t.name} ${t.summary} ${t.category}`).includes(q));
  grid.innerHTML = items.map(toolCard).join('')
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
        ? `<div class="notice"><p>Hoy puedes probarla como demostración: los datos se guardan solo en tu navegador.</p></div><p class="modal__actions">${signedIn()
          ? '<a class="btn btn--primary" href="studio.html">Abrir el estudio</a>'
          : '<button class="btn btn--primary" type="button" data-join="studio.html">Crea tu cuenta gratis para usarla</button>'}</p>`
        : '<div class="notice"><p>Esta herramienta está en preparación. Todavía no se puede activar ni comprar. La modalidad indicada corresponde a la propuesta de 56GO.</p></div>'}`,
  });
});
renderTools();

/* Learning routes */
const routeGrid = document.querySelector('#route-grid');
routeGrid.innerHTML = ROUTES.map(routeCard).join('');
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
document.querySelector('#source-grid').innerHTML = SOURCES.map(sourceCard).join('');

// Using a tool needs an account: offer the three ways in, each returning to the tool afterwards.
function openJoin(target) {
  const destino = encodeURIComponent(`/${target}`);
  openModal({
    title: 'Crea tu cuenta gratis',
    content: `
      <p>Con tu cuenta de 56GO entras al estudio de campañas y a las herramientas que se vayan sumando. No tiene costo.</p>
      <p class="join">
        <a class="btn btn--secondary btn--block" href="cuenta/registro.html?google=1&destino=${destino}">Continuar con Google</a>
        <a class="btn btn--primary btn--block" href="cuenta/registro.html?destino=${destino}">Registrarme con mi correo</a>
      </p>
      <p class="join__alt">¿Ya tienes cuenta? <a href="cuenta/entrar.html?destino=${destino}">Ya tengo cuenta</a></p>`,
  });
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-modal-close]')) closeModal();
  const join = e.target.closest('[data-join]');
  if (join) openJoin(join.dataset.join);
});

import('./motion.js').then((m) => m.initMotion()).catch(() => {});

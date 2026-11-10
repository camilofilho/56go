// Clientes screen (administrators and sales): who has registered on the site. Read-only,
// except that an administrator can open «Editar cuenta» to add someone to the team or suspend them.
import { supabase } from '../supabase.js';
import { normalize, escapeHtml as h } from '../text.js';
import { lostSession, openEditAccount } from './users.js';

const date = (iso) => (iso ? new Date(iso).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

export async function renderCustomers(container, { canEdit = false, onSessionLost } = {}) {
  container.innerHTML = '<p>Cargando clientes…</p>';
  const { data, error } = await supabase.from('profiles')
    .select('id, full_name, email, role, active, business_name, industry, comuna, phone, marketing_consent_at, created_at')
    .eq('role', 'cliente').order('created_at', { ascending: false });
  if (error) {
    if (lostSession(error) && onSessionLost) return onSessionLost();
    container.innerHTML = '<div class="notice notice--error"><p>No pudimos cargar los clientes. Recarga la página para intentarlo de nuevo.</p></div>';
    return;
  }
  if (!data.length) {
    container.innerHTML = '<p class="empty">Todavía no hay clientes registrados. Aparecerán aquí cuando alguien cree su cuenta en el sitio.</p>';
    return;
  }
  container.innerHTML = `
    <div class="toolbar toolbar--panel">
      <label class="search"><span class="sr-only">Buscar cliente</span>
        <input id="customer-search" type="search" placeholder="Buscar por nombre, correo o negocio" autocomplete="off"></label>
      <p class="toolbar__count" data-count></p>
    </div>
    <div data-results></div>`;
  const results = container.querySelector('[data-results]');
  const count = container.querySelector('[data-count]');
  const search = container.querySelector('#customer-search');

  function draw() {
    const q = normalize(search.value);
    const rows = data.filter((c) => normalize(`${c.full_name} ${c.email} ${c.business_name} ${c.industry} ${c.comuna}`).includes(q));
    count.textContent = `${rows.length} de ${data.length}`;
    if (!rows.length) { results.innerHTML = '<p class="empty" role="status">Ningún cliente coincide con esa búsqueda.</p>'; return; }
    results.innerHTML = `<div class="table-scroll"><table class="table">
      <thead><tr><th>Cliente</th><th>Negocio</th><th>Rubro</th><th>Comuna</th><th>Registro</th><th>Novedades</th>${canEdit ? '<th><span class="sr-only">Acciones</span></th>' : ''}</tr></thead>
      <tbody>${rows.map((c) => `<tr>
        <td><b>${h(c.full_name || 'Sin nombre')}</b>${c.active ? '' : ' <span class="tag tag--soon">Suspendida</span>'}<br><small>${h(c.email)}${c.phone ? ` · ${h(c.phone)}` : ''}</small></td>
        <td>${h(c.business_name || '—')}</td>
        <td>${h(c.industry || '—')}</td>
        <td>${h(c.comuna || '—')}</td>
        <td>${h(date(c.created_at))}</td>
        <td>${c.marketing_consent_at ? 'Sí' : 'No'}</td>
        ${canEdit ? `<td><button class="btn btn--text" type="button" data-edit-user="${h(c.id)}">Editar</button></td>` : ''}
      </tr>`).join('')}</tbody></table></div>`;
  }
  search.addEventListener('input', draw);
  draw();

  container.onclick = (event) => {
    const button = event.target.closest('[data-edit-user]');
    if (!button || !canEdit) return;
    openEditAccount(data.find((c) => c.id === button.dataset.editUser), {
      onSessionLost,
      onSaved: () => renderCustomers(container, { canEdit, onSessionLost }),
    });
  };
}

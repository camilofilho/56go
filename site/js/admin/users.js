// Users screen (administrators only): the team's accounts, with their roles.
// Also holds the «Editar cuenta» window, which the Clientes screen reuses.
import { supabase } from '../supabase.js';
import { ROLE_LABELS, STAFF_ROLES } from '../access.js';
import { openModal, closeModal } from '../modal.js';
import { escapeHtml as h } from '../text.js';

export const lostSession = (error) => error && (error.status === 401 || error.code === 'PGRST301' || /jwt/i.test(error.message || ''));

export async function renderUsers(container, { currentUserId, onSessionLost } = {}) {
  container.innerHTML = '<p>Cargando cuentas…</p>';
  const { data, error } = await supabase.from('profiles')
    .select('id, full_name, email, role, active, created_at').in('role', STAFF_ROLES).order('created_at', { ascending: true });
  if (error) {
    if (lostSession(error) && onSessionLost) return onSessionLost();
    container.innerHTML = '<div class="notice notice--error"><p>No pudimos cargar las cuentas. Recarga la página para intentarlo de nuevo.</p></div>';
    return;
  }
  if (!data.length) { container.innerHTML = '<p class="empty">Todavía no hay cuentas de equipo.</p>'; return; }
  container.innerHTML = `<div class="table-scroll"><table class="table">
    <thead><tr><th>Persona</th><th>Rol</th><th>Estado</th><th><span class="sr-only">Acciones</span></th></tr></thead>
    <tbody>${data.map((p) => `<tr>
      <td><b>${h(p.full_name || 'Sin nombre')}</b>${p.id === currentUserId ? ' <span class="tag">Tú</span>' : ''}<br><small>${h(p.email)}</small></td>
      <td>${h(ROLE_LABELS[p.role] || p.role)}</td>
      <td>${p.active ? '<span class="tag tag--available">Activa</span>' : '<span class="tag tag--soon">Suspendida</span>'}</td>
      <td><button class="btn btn--text" type="button" data-edit-user="${h(p.id)}">Editar</button></td>
    </tr>`).join('')}</tbody></table></div>`;

  container.onclick = (event) => {
    const button = event.target.closest('[data-edit-user]');
    if (!button) return;
    openEditAccount(data.find((p) => p.id === button.dataset.editUser), {
      onSessionLost,
      onSaved: () => renderUsers(container, { currentUserId, onSessionLost }),
    });
  };
}

// Floating window where an administrator sets an account's role and suspends or restores it.
export function openEditAccount(person, { onSaved, onSessionLost } = {}) {
  const box = document.createElement('form');
  box.noValidate = true;
  box.innerHTML = `
    <p><b>${h(person.full_name || 'Sin nombre')}</b><br><small>${h(person.email)}</small></p>
    <div class="field"><label for="user-role">Rol</label>
      <select id="user-role">${Object.entries(ROLE_LABELS).map(([value, label]) => `<option value="${value}"${value === person.role ? ' selected' : ''}>${label}</option>`).join('')}</select>
      <span class="field__hint">Cliente: usa las herramientas, sin panel. Ventas: ve clientes y pedidos. Editor: contenido. Administrador: acceso total.</span></div>
    <label class="check"><input id="user-active" type="checkbox"${person.active ? ' checked' : ''}> Cuenta activa (desmarca para suspenderla)</label>
    <div class="notice notice--error" role="alert" hidden><p></p></div>
    <p class="modal__actions"><button class="btn btn--primary" type="submit">Guardar</button></p>`;
  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submit = box.querySelector('button[type="submit"]');
    if (submit.disabled) return;
    submit.disabled = true;
    const { error: rpcError } = await supabase.rpc('admin_update_profile', {
      target: person.id,
      new_role: box.querySelector('#user-role').value,
      new_active: box.querySelector('#user-active').checked,
    });
    if (rpcError) {
      if (lostSession(rpcError) && onSessionLost) return onSessionLost();
      const notice = box.querySelector('.notice');
      notice.querySelector('p').textContent = rpcError.message || 'No pudimos guardar el cambio.';
      notice.hidden = false;
      submit.disabled = false;
      return;
    }
    closeModal();
    if (onSaved) onSaved();
  });
  openModal({ title: 'Editar cuenta', content: box });
}

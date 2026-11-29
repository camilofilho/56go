// Panel shell: checks access, then shows the menu and the current view.
// This guard is a convenience. The real protection is the database's access rules.
import { getSession, getProfile, signOut } from '../auth.js';
import { decideAccess, ROLE_LABELS } from '../access.js';
import { initModalTriggers } from '../modal.js';
import { renderUsers } from './users.js';
import { renderCustomers } from './customers.js';
import { renderProposals } from './proposals.js';

const panel = document.querySelector('[data-panel]');
const loading = document.querySelector('[data-loading]');

export function goToLogin(params = {}) {
  const url = new URL('login.html', location.href);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  location.replace(url.href);
}
export function loginWithReturn() {
  goToLogin({ destino: location.pathname });
}

export async function initShell() {
  let session = null;
  let profile = null;
  try {
    session = await getSession();
    if (session) profile = await getProfile();
  } catch {
    // Expired or rejected session, or no connection: ask to sign in again.
    loginWithReturn();
    return null;
  }
  const decision = decideAccess(session, profile, 'panel');
  if (decision === 'login') { loginWithReturn(); return null; }
  if (decision === 'forbidden') {
    // A customer account: valid, but the panel is for the team. Leave the session alone.
    loading.remove();
    document.querySelector('[data-no-access]').hidden = false;
    return null;
  }
  if (decision === 'inactive') { await signOut(); goToLogin({ motivo: 'inactiva' }); return null; }

  const isAdmin = profile.role === 'admin';
  const name = profile.full_name || profile.email || '';
  document.querySelector('[data-me-name]').textContent = name;
  document.querySelector('[data-me-role]').textContent = ROLE_LABELS[profile.role] || profile.role;
  document.querySelector('[data-hello]').textContent = profile.full_name ? `, ${profile.full_name}` : '';
  // Menu entries and views can be limited to some roles with data-roles="admin,ventas".
  const roleAllows = (el) => !el.dataset.roles || el.dataset.roles.split(',').includes(profile.role);
  document.querySelectorAll('[data-roles]').forEach((el) => { if (!roleAllows(el)) el.remove(); });

  const views = [...document.querySelectorAll('[data-view]')];
  const allowed = (id) => views.some((v) => v.dataset.view === id);
  const loaded = new Set();
  function show() {
    const wanted = location.hash.slice(1);
    const id = allowed(wanted) ? wanted : 'inicio';
    views.forEach((v) => { v.hidden = v.dataset.view !== id; });
    document.querySelectorAll('[data-view-link]').forEach((a) => {
      if (a.dataset.viewLink === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.querySelector('.side').classList.remove('is-open');
    document.querySelector('[data-menu-toggle]').setAttribute('aria-expanded', 'false');
    if (loaded.has(id)) return;
    loaded.add(id);
    if (id === 'usuarios') renderUsers(document.querySelector('[data-users]'), { currentUserId: profile.id, onSessionLost: loginWithReturn });
    if (id === 'propuestas') renderProposals(document.querySelector('[data-proposals]'), { onSessionLost: loginWithReturn });
    if (id === 'clientes') renderCustomers(document.querySelector('[data-customers]'), { canEdit: isAdmin, onSessionLost: loginWithReturn });
  }
  window.addEventListener('hashchange', show);
  show();

  const toggle = document.querySelector('[data-menu-toggle]');
  toggle.addEventListener('click', () => {
    const open = document.querySelector('.side').classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  document.querySelector('[data-sign-out]').addEventListener('click', async () => { await signOut(); goToLogin(); });
  initModalTriggers();

  loading.remove();
  panel.hidden = false;
  return { profile };
}

initShell();

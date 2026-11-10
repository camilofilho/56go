// Privacy notice and policy window.
// - Any link to privacidad.html opens the policy in a floating window (the link still works without JS).
// - First-time visitors get a small notice card. It informs; it does not ask for consent, because the
//   site sets no advertising or tracking cookies. Consent for news is asked separately, in the account.
import { POLICY_VERSION, policyHtml } from './privacy-content.js';
import { openModal } from './modal.js';

const SEEN_KEY = '56go-privacy-seen';

function seen() {
  try {
    const value = localStorage.getItem(SEEN_KEY);
    return value === POLICY_VERSION || value === 'any';
  } catch { return false; }
}
function markSeen() {
  try { localStorage.setItem(SEEN_KEY, POLICY_VERSION); } catch { /* private mode: the notice shows again next visit */ }
}

export function openPolicy() {
  const box = document.createElement('div');
  box.className = 'legal legal--modal';
  box.innerHTML = policyHtml();
  openModal({ title: 'Política de privacidad', content: box });
}

function showNotice(base) {
  const card = document.createElement('section');
  card.className = 'privacy-notice';
  card.dataset.privacyNotice = '';
  card.setAttribute('role', 'region');
  card.setAttribute('aria-label', 'Aviso de privacidad');
  card.innerHTML = `
    <h2>Tus datos en 56GO</h2>
    <p>Solo pedimos datos cuando decides crear tu cuenta, y los usamos para darte acceso a tus herramientas. No usamos cookies de publicidad ni de seguimiento.</p>
    <p class="privacy-notice__actions">
      <button class="btn btn--primary" type="button" data-privacy-ok>Entendido</button>
      <a href="${base}privacidad.html">Ver la política</a>
    </p>`;
  card.querySelector('[data-privacy-ok]').addEventListener('click', () => { markSeen(); card.remove(); });
  document.body.append(card);
}

let wired = false;
export function initPrivacy({ base = '', notice = true } = {}) {
  if (!wired) {
    wired = true;
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[href$="privacidad.html"]');
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      openPolicy();
    });
  }
  if (notice && !seen()) showNotice(base);
}

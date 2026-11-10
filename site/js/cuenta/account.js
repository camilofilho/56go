// «Mi cuenta»: the customer's own page. Also the place email links and Google bring people back to.
import { getSession, getProfile, signOut, updateMyProfile } from '../auth.js';
import { decideAccess, isStaff, safeReturn } from '../access.js';
import { renderLayout } from '../layout.js';
import { openModal, closeModal } from '../modal.js';
import { escapeHtml as h } from '../text.js';

const INDUSTRIES = ['Comercio', 'Gastronomía', 'Servicios', 'Belleza y bienestar', 'Construcción', 'Turismo',
  'Agro y alimentos', 'Manufactura y artesanía', 'Salud', 'Educación', 'Tecnología', 'Otro'];

renderLayout({ base: '../', privacyNotice: false });

const rawDestination = new URLSearchParams(location.search).get('destino');
const destination = rawDestination ? safeReturn(rawDestination, location.href, '') : '';

const loading = document.querySelector('[data-loading]');
const loadError = document.querySelector('[data-load-error]');
const account = document.querySelector('[data-account]');
const form = document.querySelector('#details-form');
const status = document.querySelector('#details-status');
const submit = document.querySelector('#details-submit');
let profile = null;

function goToSignIn(params) {
  const url = new URL('entrar.html', location.href);
  for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
  location.replace(url.href);
}

function industryOptions(selected) {
  const list = selected && !INDUSTRIES.includes(selected) ? [selected, ...INDUSTRIES] : INDUSTRIES;
  return `<option value="">Elige un rubro</option>${list.map((i) => `<option${i === selected ? ' selected' : ''}>${h(i)}</option>`).join('')}`;
}

function fillForm() {
  form.querySelector('#d-name').value = profile.full_name || '';
  form.querySelector('#d-email').value = profile.email || '';
  form.querySelector('#d-business').value = profile.business_name || '';
  form.querySelector('#d-industry').innerHTML = industryOptions(profile.industry);
  form.querySelector('#d-comuna').value = profile.comuna || '';
  form.querySelector('#d-phone').value = profile.phone || '';
  form.querySelector('#d-consent').checked = !!profile.marketing_consent_at;
  document.querySelector('[data-hello]').textContent = profile.full_name ? `Hola, ${profile.full_name}` : 'Hola';
}

function show() {
  fillForm();
  document.querySelector('[data-panel-link]').hidden = !isStaff(profile);
  loading.hidden = true;
  account.hidden = false;
}

// First visit: an optional floating window asks about the business. Saving, «Ahora no» and
// closing it all record that it was seen, so it does not come back.
function welcome() {
  return new Promise((resolve) => {
    const box = document.createElement('div');
    box.innerHTML = `
      <p>Cuéntanos de tu negocio para mostrarte lo que más te sirve. Es opcional y puedes cambiarlo después.</p>
      <form id="welcome-form" novalidate>
        <div class="field"><label for="w-business">Nombre del negocio</label><input id="w-business" type="text" autocomplete="organization" maxlength="120"></div>
        <div class="field"><label for="w-industry">Rubro</label><select id="w-industry">${industryOptions('')}</select></div>
        <div class="field"><label for="w-comuna">Comuna</label><input id="w-comuna" type="text" autocomplete="address-level2" maxlength="80"></div>
        <div class="field"><label for="w-phone">WhatsApp</label><input id="w-phone" type="tel" autocomplete="tel" maxlength="30" placeholder="+56 9 …"></div>
        <label class="check"><input id="w-consent" type="checkbox"><span>Quiero recibir novedades de 56GO por correo o WhatsApp.</span></label>
        <div class="notice notice--error" role="alert" hidden><p>No pudimos guardar. Inténtalo de nuevo.</p></div>
        <p class="modal__actions">
          <button class="btn btn--primary" id="welcome-save" type="submit">Guardar</button>
          <button class="btn btn--text" id="welcome-skip" type="button">Ahora no</button>
        </p>
      </form>`;
    const wform = box.querySelector('form');
    const error = box.querySelector('.notice');
    let settled = false;
    async function finish(fields) {
      if (settled) return;
      settled = true;
      const changes = { ...fields, onboarded_at: new Date().toISOString() };
      const result = await updateMyProfile(changes);
      if (!result.ok && fields.business_name !== undefined) {
        // Typed details failed to save: keep the window open so nothing is lost.
        settled = false;
        error.hidden = false;
        return;
      }
      if (result.ok) profile = { ...profile, ...changes };
      dialog.removeEventListener('close', onClose);
      closeModal();
      resolve();
    }
    const onClose = () => finish({});
    wform.addEventListener('submit', (event) => {
      event.preventDefault();
      error.hidden = true;
      finish({
        business_name: wform.querySelector('#w-business').value.trim(),
        industry: wform.querySelector('#w-industry').value,
        comuna: wform.querySelector('#w-comuna').value.trim(),
        phone: wform.querySelector('#w-phone').value.trim(),
        marketing_consent_at: wform.querySelector('#w-consent').checked ? new Date().toISOString() : null,
      });
    });
    box.querySelector('#welcome-skip').addEventListener('click', () => finish({}));
    const dialog = openModal({ title: `Te damos la bienvenida${profile.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}`, content: box });
    dialog.addEventListener('close', onClose);
  });
}

async function start() {
  loadError.hidden = true;
  loading.hidden = false;
  let session;
  try {
    session = await getSession();
    if (session) profile = await getProfile();
  } catch {
    loading.hidden = true;
    loadError.hidden = false;
    return;
  }
  const decision = decideAccess(session, profile);
  if (decision === 'login') { goToSignIn({ destino: destination }); return; }
  if (decision === 'inactive') { await signOut(); goToSignIn({ motivo: 'suspendida' }); return; }

  // The sign-in data that email links and Google leave in the address is no longer needed.
  if (location.hash.includes('access_token')) history.replaceState(null, '', location.pathname + location.search);

  if (profile.onboarded_at && destination) { location.replace(destination); return; }
  show();
  if (!profile.onboarded_at) {
    await welcome();
    if (destination) { location.replace(destination); return; }
    fillForm();
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  const wantsNews = form.querySelector('#d-consent').checked;
  const changes = {
    full_name: form.querySelector('#d-name').value.trim(),
    business_name: form.querySelector('#d-business').value.trim(),
    industry: form.querySelector('#d-industry').value,
    comuna: form.querySelector('#d-comuna').value.trim(),
    phone: form.querySelector('#d-phone').value.trim(),
    // Keep the original date while consent stays on; clear it when it is withdrawn.
    marketing_consent_at: wantsNews ? (profile.marketing_consent_at || new Date().toISOString()) : null,
  };
  submit.disabled = true;
  status.hidden = true;
  const result = await updateMyProfile(changes);
  submit.disabled = false;
  if (result.reason === 'session') { goToSignIn({}); return; }
  status.classList.toggle('notice--error', !result.ok);
  status.querySelector('p').textContent = result.ok ? 'Guardado.' : 'No pudimos guardar. Tus datos siguen en el formulario: inténtalo de nuevo.';
  status.hidden = false;
  if (result.ok) {
    profile = { ...profile, ...changes };
    document.querySelector('[data-hello]').textContent = profile.full_name ? `Hola, ${profile.full_name}` : 'Hola';
  }
});

document.querySelector('[data-sign-out]').addEventListener('click', async () => { await signOut(); location.assign('../index.html'); });
document.querySelector('[data-retry]').addEventListener('click', start);

start();

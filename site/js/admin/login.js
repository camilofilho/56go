import { signIn, getSession, getProfile } from '../auth.js';
import { safeDestination, decideAccess, isStaff } from '../access.js';
import { openForgotDialog } from '../forgot.js';

const form = document.querySelector('#login-form');
const button = document.querySelector('#login-submit');
const errorBox = document.querySelector('#login-error');
const destination = safeDestination(new URLSearchParams(location.search).get('destino'), location.href);

const MESSAGES = {
  credentials: 'Correo o contraseña incorrectos',
  inactive: 'Tu cuenta está suspendida. Escríbenos a contacto@mi56go.cl si crees que es un error.',
  unconfirmed: 'Confirma tu correo para entrar. Revisa el mensaje que te enviamos al crear la cuenta.',
  rate: 'Demasiados intentos en poco tiempo. Espera unos minutos e inténtalo de nuevo.',
  network: 'No pudimos conectar. Inténtalo de nuevo',
};

function showError(text) {
  errorBox.querySelector('p').textContent = text;
  errorBox.hidden = !text;
}
// A customer account is valid but has nothing to do in the panel: say so and point to their own page.
function showNoPanelAccess() {
  const p = errorBox.querySelector('p');
  p.textContent = 'Esta cuenta no tiene acceso al panel. ';
  const link = document.createElement('a');
  link.href = '../cuenta/'; link.textContent = 'Ir a mi cuenta';
  p.append(link);
  errorBox.hidden = false;
}

if (new URLSearchParams(location.search).get('motivo') === 'inactiva') showError(MESSAGES.inactive);

// Already signed in with an active account: go straight in.
(async () => {
  try {
    const session = await getSession();
    if (session && decideAccess(session, await getProfile(), 'panel') === 'allow') location.replace(destination);
  } catch { /* stay on the form */ }
})();

let busy = false;
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  const email = form.email.value.trim();
  const password = form.password.value;
  if (!email || !password) { showError('Escribe tu correo y tu contraseña'); return; }
  busy = true;
  button.disabled = true;
  button.textContent = 'Entrando…';
  showError('');
  const result = await signIn(email, password);
  if (result.ok && isStaff(result.profile)) { location.assign(destination); return; }
  if (result.ok) showNoPanelAccess();
  else showError(MESSAGES[result.reason] || MESSAGES.network);
  busy = false;
  button.disabled = false;
  button.textContent = 'Entrar';
});

document.querySelector('#forgot').addEventListener('click', () => openForgotDialog(form.email.value.trim()));

import { signIn, resendConfirmation, getSession, getProfile } from '../auth.js';
import { decideAccess } from '../access.js';
import { openForgotDialog } from '../forgot.js';
import { NETWORK, RATE, returnTo, afterSignIn, keepDestinationOnLinks, wireGoogle } from './shared.js';

const form = document.querySelector('#login-form');
const button = document.querySelector('#login-submit');
const errorBox = document.querySelector('#login-error');
const resend = document.querySelector('#resend');

const MESSAGES = {
  credentials: 'Correo o contraseña incorrectos',
  inactive: 'Tu cuenta está suspendida. Escríbenos a contacto@mi56go.cl si crees que es un error.',
  unconfirmed: 'Confirma tu correo para entrar. Revisa el mensaje que te enviamos al crear la cuenta.',
  rate: 'Demasiados intentos en poco tiempo. Espera unos minutos e inténtalo de nuevo.',
  network: NETWORK,
};

function showError(text, { offerResend = false, isError = true } = {}) {
  errorBox.querySelector('p').textContent = text;
  errorBox.classList.toggle('notice--error', isError);
  errorBox.hidden = !text;
  resend.hidden = !offerResend;
}

keepDestinationOnLinks();
wireGoogle((text) => showError(text));
if (new URLSearchParams(location.search).get('motivo') === 'suspendida') showError(MESSAGES.inactive);

// Already signed in: continue.
(async () => {
  try {
    const session = await getSession();
    if (session && decideAccess(session, await getProfile()) === 'allow') location.replace(afterSignIn);
  } catch { /* stay on the form */ }
})();

let busy = false;
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  const email = form.email.value.trim();
  const password = form.password.value;
  if (!email || !password) { showError('Escribe tu correo y tu contraseña'); return; }
  busy = true; button.disabled = true; button.textContent = 'Entrando…';
  showError('');
  const result = await signIn(email, password);
  if (result.ok) { location.assign(afterSignIn); return; }
  showError(MESSAGES[result.reason] || NETWORK, { offerResend: result.reason === 'unconfirmed' });
  busy = false; button.disabled = false; button.textContent = 'Entrar';
});

resend.addEventListener('click', async () => {
  resend.disabled = true;
  const result = await resendConfirmation(form.email.value.trim(), returnTo);
  resend.disabled = false;
  if (result.ok) showError('Te enviamos el correo otra vez. Revisa también la carpeta de spam.', { isError: false });
  else showError(result.reason === 'rate' ? RATE : NETWORK, { offerResend: true });
});

document.querySelector('#forgot').addEventListener('click', () => openForgotDialog(form.email.value.trim()));

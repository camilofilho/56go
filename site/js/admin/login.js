import { signIn, requestPasswordReset, getSession, getProfile } from '../auth.js';
import { safeDestination, decideAccess } from '../access.js';
import { openModal } from '../modal.js';

const form = document.querySelector('#login-form');
const button = document.querySelector('#login-submit');
const errorBox = document.querySelector('#login-error');
const destination = safeDestination(new URLSearchParams(location.search).get('destino'), location.href);

const MESSAGES = {
  credentials: 'Correo o contraseña incorrectos',
  inactive: 'Tu cuenta está desactivada o aún no ha sido activada. Pide acceso a un administrador.',
  network: 'No pudimos conectar. Inténtalo de nuevo',
};

function showError(text) {
  errorBox.querySelector('p').textContent = text;
  errorBox.hidden = !text;
}

if (new URLSearchParams(location.search).get('motivo') === 'inactiva') showError(MESSAGES.inactive);

// Already signed in with an active account: go straight in.
(async () => {
  try {
    const session = await getSession();
    if (session && decideAccess(session, await getProfile()) === 'allow') location.replace(destination);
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
  if (result.ok) { location.assign(destination); return; }
  showError(MESSAGES[result.reason] || MESSAGES.network);
  busy = false;
  button.disabled = false;
  button.textContent = 'Entrar';
});

document.querySelector('#forgot').addEventListener('click', () => {
  const box = document.createElement('div');
  box.innerHTML = `
    <p>Escribe tu correo y te enviaremos un enlace para definir una nueva contraseña.</p>
    <form novalidate>
      <div class="field"><label for="recover-email">Correo</label><input id="recover-email" type="email" autocomplete="username" required></div>
      <div class="notice" role="status" hidden><p></p></div>
      <p class="modal__actions"><button class="btn btn--primary" type="submit">Enviar enlace</button></p>
    </form>`;
  const recoverForm = box.querySelector('form');
  const status = box.querySelector('.notice');
  const input = box.querySelector('#recover-email');
  input.value = form.email.value.trim();
  recoverForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = recoverForm.querySelector('button');
    if (submit.disabled || !input.value.trim()) return;
    submit.disabled = true;
    const result = await requestPasswordReset(input.value.trim());
    status.classList.toggle('notice--error', !result.ok);
    status.querySelector('p').textContent = result.ok
      ? 'Si el correo está registrado, te enviamos un enlace. Revisa tu bandeja de entrada.'
      : MESSAGES.network;
    status.hidden = false;
    submit.disabled = result.ok;
  });
  openModal({ title: 'Recuperar contraseña', content: box });
  input.focus();
});

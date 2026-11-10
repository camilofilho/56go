// «Olvidé mi contraseña» floating window, shared by the customer and team sign-in pages.
import { requestPasswordReset } from './auth.js';
import { openModal } from './modal.js';

const NETWORK = 'No pudimos conectar. Inténtalo de nuevo';

export function openForgotDialog(prefillEmail = '') {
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
  input.value = prefillEmail;
  recoverForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = recoverForm.querySelector('button');
    if (submit.disabled || !input.value.trim()) return;
    submit.disabled = true;
    const result = await requestPasswordReset(input.value.trim());
    status.classList.toggle('notice--error', !result.ok);
    status.querySelector('p').textContent = result.ok
      ? 'Si el correo está registrado, te enviamos un enlace. Revisa tu bandeja de entrada.'
      : NETWORK;
    status.hidden = false;
    submit.disabled = result.ok;
  });
  openModal({ title: 'Recuperar contraseña', content: box });
  input.focus();
}

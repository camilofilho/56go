import { signUp, signInWithGoogle } from '../auth.js';
import { NETWORK, RATE, returnTo, keepDestinationOnLinks, wireGoogle } from './shared.js';

const form = document.querySelector('#signup-form');
const button = document.querySelector('#signup-submit');
const status = document.querySelector('#signup-status');
const passwordField = document.querySelector('#field-password');

function say(text, isError = false) {
  status.querySelector('p').textContent = text;
  status.classList.toggle('notice--error', isError);
  status.hidden = !text;
}

keepDestinationOnLinks();
wireGoogle((text) => say(text, true));

// Arriving from «Continuar con Google» elsewhere on the site: go straight to Google.
if (new URLSearchParams(location.search).get('google') === '1') {
  signInWithGoogle(returnTo).then((result) => { if (!result.ok) say(NETWORK, true); });
}

let busy = false;
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  const name = form.name.value.trim();
  const email = form.email.value.trim();
  const password = form.password.value;
  const short = password.length < 8;
  passwordField.classList.toggle('field--error', short);
  if (!name || !email) { say('Escribe tu nombre y tu correo', true); return; }
  if (short) return;
  busy = true; button.disabled = true; button.textContent = 'Creando tu cuenta…';
  say('');
  const result = await signUp(name, email, password, returnTo);
  if (result.ok) {
    document.querySelector('#signup-area').hidden = true;
    say(`Te enviamos un correo para confirmar tu cuenta. Ábrelo desde ${email} y sigue el enlace para entrar.`);
    return;
  }
  busy = false; button.disabled = false; button.textContent = 'Crear mi cuenta';
  if (result.reason === 'rate') say(RATE, true);
  else if (result.reason === 'weak') say('Esa contraseña no fue aceptada. Prueba una más larga o menos común.', true);
  else say(NETWORK, true);
});

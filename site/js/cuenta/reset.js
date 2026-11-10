import { getSession, updatePassword } from '../auth.js';
import { supabase } from '../supabase.js';

const form = document.querySelector('#reset-form');
const status = document.querySelector('#reset-status');
const button = document.querySelector('#reset-submit');
const repeatField = document.querySelector('#field-repeat');

function say(text, isError = false) {
  status.querySelector('p').textContent = text;
  status.classList.toggle('notice--error', isError);
  status.hidden = false;
}
function expired() {
  form.hidden = true;
  say('El enlace venció o ya fue usado. Vuelve a la entrada y pide uno nuevo con «Olvidé mi contraseña».', true);
}

// The recovery link signs the person in; give the client a moment to read it from the URL.
async function waitForSession() {
  const existing = await getSession();
  if (existing) return existing;
  if (!/access_token|code=|type=recovery/.test(location.hash + location.search)) return null;
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 4000);
    supabase.auth.onAuthStateChange((_event, session) => { if (session) { clearTimeout(timer); resolve(session); } });
  });
}

const session = await waitForSession();
if (session) form.hidden = false; else expired();

let busy = false;
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  const first = form.querySelector('#new-password').value;
  const second = form.querySelector('#repeat-password').value;
  repeatField.classList.toggle('field--error', first !== second);
  if (first !== second) return;
  if (first.length < 8) { say('La contraseña debe tener al menos 8 caracteres.', true); return; }
  busy = true; button.disabled = true;
  const result = await updatePassword(first);
  if (result.ok) {
    form.hidden = true;
    status.hidden = true;
    say('Tu contraseña fue actualizada.');
    const link = document.createElement('a');
    link.href = './'; link.className = 'btn btn--primary'; link.textContent = 'Ir a mi cuenta';
    link.style.marginTop = 'var(--space-4)';
    status.after(link);
    return;
  }
  busy = false; button.disabled = false;
  if (result.reason === 'expired') expired();
  else if (result.reason === 'weak') say('Esa contraseña no fue aceptada. Prueba una más larga o menos común.', true);
  else say('No pudimos conectar. Inténtalo de nuevo', true);
});

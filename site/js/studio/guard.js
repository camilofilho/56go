// The studio belongs to a signed-in account, and so does its data.
// Until the account check passes and the saved data has loaded, the page shows only the sign-in
// invitation (see [data-locked] in studio.css). The app is never opened on empty data when loading
// failed, because the next save would replace what is stored in the account.
import { getSession, getProfile, signOut } from '../auth.js';
import { decideAccess } from '../access.js';
import { supabase } from '../supabase.js';

const gateInvite = document.querySelector('[data-gate-invite]');
const gateLinks = document.querySelector('[data-gate-links]');
const gateError = document.querySelector('[data-gate-error]');
const saveState = document.querySelector('#saveState');

function goToSignIn(params) {
  const url = new URL('cuenta/entrar.html', location.href);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  location.replace(url.href);
}

function showLoadError(show) {
  gateError.hidden = !show;
  gateInvite.hidden = show;
  gateLinks.hidden = show;
}

/* Saving: every change is handed over by the app; quick changes go out as one save. */
function startSync(userId) {
  let pending = null;
  let timer = null;
  let saving = false;
  let unsaved = false;

  function say(text, retry = false) {
    saveState.textContent = text;
    if (retry) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Reintentar';
      button.addEventListener('click', flush);
      saveState.append(' ', button);
    }
  }

  async function flush() {
    if (saving || pending === null) return;
    saving = true;
    const snapshot = pending;
    pending = null;
    say('Guardando…');
    let error;
    try {
      ({ error } = await supabase.from('studio_data').upsert({ user_id: userId, data: snapshot }, { onConflict: 'user_id' }));
    } catch (thrown) {
      error = thrown;
    }
    saving = false;
    if (error) {
      if (pending === null) pending = snapshot; // keep it for the retry, unless something newer is waiting
      if (error.status === 401 || error.code === 'PGRST301') { goToSignIn({ destino: location.pathname + location.hash }); return; }
      if (error.code === '23514') say('No queda espacio para guardar. Quita la imagen de alguna campaña.', true);
      else say('No se pudo guardar. Tu trabajo sigue en pantalla.', true);
      return;
    }
    if (pending !== null) { flush(); return; }
    unsaved = false;
    say('Guardado en tu cuenta');
  }

  window.StudioSync = {
    changed(data) {
      pending = structuredClone(data);
      unsaved = true;
      say('Guardando…');
      clearTimeout(timer);
      timer = setTimeout(flush, 600);
    },
  };
  window.addEventListener('beforeunload', (event) => { if (unsaved) event.preventDefault(); });
  say('Guardado en tu cuenta');
}

async function open() {
  showLoadError(false);
  let session = null;
  let profile = null;
  let rows;
  try {
    session = await getSession();
    if (session) profile = await getProfile();
    const decision = decideAccess(session, profile);
    if (decision === 'login') { goToSignIn({ destino: location.pathname + location.search + location.hash }); return; }
    if (decision === 'inactive') { await signOut(); goToSignIn({ motivo: 'suspendida' }); return; }
    const result = await supabase.from('studio_data').select('data').eq('user_id', session.user.id).limit(1);
    if (result.error) throw result.error;
    rows = result.data;
  } catch {
    if (session) showLoadError(true); // signed in, but the data did not arrive
    return;
  }
  window.studioLoad(rows[0] ? rows[0].data : null);
  startSync(session.user.id);
  document.body.removeAttribute('data-locked');
}

gateError.querySelector('[data-gate-retry]').addEventListener('click', open);
open();

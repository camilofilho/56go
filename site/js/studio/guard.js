// The studio is for signed-in accounts. Until this check passes the page shows only the sign-in
// invitation (see [data-locked] in studio.css), so nothing appears if this script cannot run.
import { getSession, getProfile, signOut } from '../auth.js';
import { decideAccess } from '../access.js';

function goToSignIn(params) {
  const url = new URL('cuenta/entrar.html', location.href);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  location.replace(url.href);
}

(async () => {
  let session = null;
  let profile = null;
  try {
    session = await getSession();
    if (session) profile = await getProfile();
  } catch {
    return; // No connection: leave the invitation on screen.
  }
  const decision = decideAccess(session, profile);
  if (decision === 'login') { goToSignIn({ destino: location.pathname + location.search + location.hash }); return; }
  if (decision === 'inactive') { await signOut(); goToSignIn({ motivo: 'suspendida' }); return; }
  document.body.removeAttribute('data-locked');
})();

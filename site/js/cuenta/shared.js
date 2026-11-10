// Bits shared by the customer sign-in and sign-up pages.
import { signInWithGoogle } from '../auth.js';
import { safeReturn } from '../access.js';
import { initPrivacy } from '../privacy.js';

// The forms carry their own notice next to the fields; the policy link opens in a floating window.
initPrivacy({ base: '../', notice: false });

export const NETWORK = 'No pudimos conectar. Inténtalo de nuevo';
export const RATE = 'Enviamos demasiados correos en poco tiempo. Inténtalo en unos minutos.';

// The page the person was heading to before being asked to sign in (already checked), or '' for none.
const raw = new URLSearchParams(location.search).get('destino');
export const returnTo = raw ? safeReturn(raw, location.href, '') : '';
export const afterSignIn = returnTo || new URL('./', location.href).pathname;

// Links between sign-in and sign-up keep the destination.
export function keepDestinationOnLinks() {
  if (!returnTo) return;
  document.querySelectorAll('[data-keep-destination]').forEach((a) => {
    const url = new URL(a.getAttribute('href'), location.href);
    url.searchParams.set('destino', returnTo);
    a.setAttribute('href', url.pathname.split('/').pop() + url.search);
  });
}

export function wireGoogle(onError) {
  document.querySelectorAll('[data-google]').forEach((button) => {
    button.addEventListener('click', async () => {
      button.disabled = true;
      const result = await signInWithGoogle(returnTo);
      if (!result.ok) { button.disabled = false; onError(NETWORK); }
    });
  });
}

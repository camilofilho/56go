// Pure access decisions, shared by the login page and the panel. No browser or network here.

export const STAFF_ROLES = ['admin', 'editor', 'ventas'];

// Team member with a working account. Customers ('cliente') are never staff.
export function isStaff(profile) {
  return !!profile && profile.active === true && STAFF_ROLES.includes(profile.role);
}

// What to do with someone who opens a protected page.
// area 'cuenta' (default): any working account. area 'panel': team only, optionally limited to some roles.
export function decideAccess(session, profile, area = 'cuenta', requiredRoles) {
  if (!session) return 'login';
  if (!profile || !profile.active) return 'inactive';
  if (area === 'panel' && !isStaff(profile)) return 'forbidden';
  if (requiredRoles && !requiredRoles.includes(profile.role)) return 'forbidden';
  return 'allow';
}

// Where to send a customer after signing in or registering: any page of this site
// except the sign-in, sign-up and password pages. Anything else gets the fallback.
export function safeReturn(destination, baseHref, fallback) {
  if (!destination || /[\\\u0000-\u001f]/.test(destination)) return fallback;
  const base = new URL(baseHref);
  let target;
  try { target = new URL(destination, base); } catch { return fallback; }
  if (target.origin !== base.origin) return fallback;
  if (/\/(entrar|registro|restablecer|login)\.html$/.test(target.pathname)) return fallback;
  return target.pathname + target.search + target.hash;
}

// True when this browser holds a session for the project. Lets public pages show "Mi cuenta"
// without loading the Supabase client; the real check happens on the protected page.
export function hasStoredSession(storage, projectRef) {
  try {
    const stored = JSON.parse(storage.getItem(`sb-${projectRef}-auth-token`));
    if (!stored || !stored.access_token) return false;
    return !!stored.refresh_token || stored.expires_at * 1000 > Date.now();
  } catch {
    return false;
  }
}

// Where to send someone after signing in. Only same-site paths inside the admin folder
// are accepted; anything else falls back to the panel home.
export function safeDestination(destination, baseHref) {
  const base = new URL(baseHref);
  const adminDir = new URL('.', base).pathname;
  if (!destination) return adminDir;
  let target;
  try { target = new URL(destination, base); } catch { return adminDir; }
  if (target.origin !== base.origin) return adminDir;
  if (!target.pathname.startsWith(adminDir)) return adminDir;
  if (/\/(login|restablecer)\.html$/.test(target.pathname)) return adminDir;
  return target.pathname + target.search + target.hash;
}

export const ROLE_LABELS = { admin: 'Administrador', editor: 'Editor', ventas: 'Ventas', cliente: 'Cliente' };

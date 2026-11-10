// Pure access decisions, shared by the login page and the panel. No browser or network here.

// What to do with someone who opens a panel page.
export function decideAccess(session, profile, requiredRole) {
  if (!session) return 'login';
  if (!profile || !profile.active) return 'inactive';
  if (requiredRole && profile.role !== requiredRole) return 'forbidden';
  return 'allow';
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

export const ROLE_LABELS = { admin: 'Administrador', editor: 'Editor', ventas: 'Ventas' };

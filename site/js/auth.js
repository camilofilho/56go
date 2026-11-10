// Everything that talks to Supabase Auth lives here. Pages ask for a session and a profile, nothing else.
import { supabase } from './supabase.js';

function isNetworkError(error) {
  return !!error && (error.name === 'AuthRetryableFetchError' || error.status === 0 || /failed to fetch|network/i.test(error.message || ''));
}

export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return data?.session ?? null;
}

// The signed-in person's profile, or null when there is none or the account is inactive
// (the database does not return inactive profiles to their owners).
export async function getProfile() {
  const session = await getSession();
  if (!session) return null;
  const { data, error } = await supabase.from('profiles').select('id, full_name, email, role, active').eq('id', session.user.id).limit(1);
  if (error) throw Object.assign(new Error(error.message), { status: error.status ?? (error.code === 'PGRST301' ? 401 : undefined), cause: error });
  return data?.[0] ?? null;
}

export async function signIn(email, password) {
  let result;
  try {
    result = await supabase.auth.signInWithPassword({ email, password });
  } catch {
    return { ok: false, reason: 'network' };
  }
  if (result.error) return { ok: false, reason: isNetworkError(result.error) ? 'network' : 'credentials' };
  let profile;
  try {
    profile = await getProfile();
  } catch {
    // Could not check the account (connection dropped): close the half-open session and ask to retry.
    await signOut();
    return { ok: false, reason: 'network' };
  }
  if (!profile || !profile.active) {
    await signOut();
    return { ok: false, reason: 'inactive' };
  }
  return { ok: true };
}

export async function signOut() {
  try { await supabase.auth.signOut(); } catch { /* the local session is cleared either way */ }
}

export async function requestPasswordReset(email) {
  const redirectTo = new URL('restablecer.html', window.location.href).href;
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (isNetworkError(error)) return { ok: false, reason: 'network' };
  } catch {
    return { ok: false, reason: 'network' };
  }
  // Any other outcome looks the same on purpose: we never reveal whether an email is registered.
  return { ok: true };
}

export async function updatePassword(password) {
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (!error) return { ok: true };
    if (isNetworkError(error)) return { ok: false, reason: 'network' };
    if (error.name === 'AuthSessionMissingError' || error.status === 401 || error.status === 403) return { ok: false, reason: 'expired' };
    return { ok: false, reason: 'weak' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

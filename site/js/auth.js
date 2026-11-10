// Everything that talks to Supabase Auth lives here. Pages ask for a session and a profile, nothing else.
import { supabase } from './supabase.js';

// Absolute address of a page of this site, whatever folder the current page is in.
export function siteUrl(path) {
  return new URL(`../${path}`, import.meta.url).href;
}
// Where email links and Google bring the person back: the account page, which then continues to `returnTo`.
function accountReturnUrl(returnTo) {
  const url = new URL(siteUrl('cuenta/index.html'));
  if (returnTo) url.searchParams.set('destino', returnTo);
  return url.href;
}
function isRateLimit(error) {
  return !!error && (error.status === 429 || /rate_limit/.test(error.code || ''));
}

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
  const { data, error } = await supabase.from('profiles').select('id, full_name, email, role, active, business_name, industry, comuna, phone, marketing_consent_at, onboarded_at').eq('id', session.user.id).limit(1);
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
  if (result.error) {
    const error = result.error;
    if (isNetworkError(error)) return { ok: false, reason: 'network' };
    if (error.code === 'email_not_confirmed' || /not confirmed/i.test(error.message || '')) return { ok: false, reason: 'unconfirmed' };
    if (isRateLimit(error)) return { ok: false, reason: 'rate' };
    return { ok: false, reason: 'credentials' };
  }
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
  return { ok: true, profile };
}

// Creates a customer account. The answer is the same whether or not the address was already
// registered, so the form never reveals who has an account.
export async function signUp(name, email, password, returnTo) {
  try {
    const { error } = await supabase.auth.signUp({
      email, password,
      options: { data: { full_name: name }, emailRedirectTo: accountReturnUrl(returnTo) },
    });
    if (!error) return { ok: true };
    if (isNetworkError(error)) return { ok: false, reason: 'network' };
    if (isRateLimit(error)) return { ok: false, reason: 'rate' };
    if (error.code === 'weak_password') return { ok: false, reason: 'weak' };
    if (error.code === 'user_already_exists' || /already registered/i.test(error.message || '')) return { ok: true };
    return { ok: false, reason: 'network' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

// Leaves the page for Google; the person comes back to the account page already signed in.
export async function signInWithGoogle(returnTo) {
  try {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: accountReturnUrl(returnTo) } });
    return error ? { ok: false, reason: 'network' } : { ok: true };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

export async function resendConfirmation(email, returnTo) {
  try {
    const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: accountReturnUrl(returnTo) } });
    if (!error) return { ok: true };
    return { ok: false, reason: isRateLimit(error) ? 'rate' : 'network' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

// Saves the signed-in person's own details. The database only lets them change their own row,
// and only these fields.
const OWN_FIELDS = ['full_name', 'business_name', 'industry', 'comuna', 'phone', 'marketing_consent_at', 'onboarded_at'];
export async function updateMyProfile(fields) {
  const session = await getSession();
  if (!session) return { ok: false, reason: 'session' };
  const changes = {};
  for (const key of OWN_FIELDS) if (key in fields) changes[key] = fields[key];
  try {
    const { error } = await supabase.from('profiles').update(changes).eq('id', session.user.id);
    if (!error) return { ok: true };
    return { ok: false, reason: error.status === 401 || error.code === 'PGRST301' ? 'session' : 'network' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

export async function signOut() {
  try { await supabase.auth.signOut(); } catch { /* the local session is cleared either way */ }
}

export async function requestPasswordReset(email) {
  const redirectTo = siteUrl('cuenta/restablecer.html');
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

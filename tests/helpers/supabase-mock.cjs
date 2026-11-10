// Fakes the Supabase HTTP API inside Playwright so UI tests need no network.
const REF = 'abxqyyividhkgbjzfsrf';
const STORAGE_KEY = `sb-${REF}-auth-token`;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

function makeSession(userId = '11111111-1111-4111-8111-111111111111', email = 'persona@test.invalid') {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const access_token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: userId, email, role: 'authenticated', aud: 'authenticated', exp })}.sig`;
  return {
    access_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'refresh-token',
    user: { id: userId, aud: 'authenticated', role: 'authenticated', email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
  };
}

const json = (body, status = 200) => ({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });

// opts: { login: 'ok'|'bad'|'abort', loginDelay, profiles: [...], profilesStatus }
async function mockSupabase(page, opts = {}) {
  const calls = { token: 0, logout: 0, recover: 0, userUpdate: 0, rpc: [] };
  const session = makeSession();
  await page.route(`https://${REF}.supabase.co/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    }
    if (url.pathname === '/auth/v1/token') {
      calls.token += 1;
      if (opts.loginDelay) await new Promise((r) => setTimeout(r, opts.loginDelay));
      if (opts.login === 'abort') return route.abort();
      if (opts.login === 'bad') return route.fulfill(json({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400));
      return route.fulfill(json(session));
    }
    if (url.pathname === '/auth/v1/logout') { calls.logout += 1; return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }); }
    if (url.pathname === '/auth/v1/recover') { calls.recover += 1; return route.fulfill(json({})); }
    if (url.pathname === '/auth/v1/user') { calls.userUpdate += 1; return route.fulfill(json(session.user)); }
    if (url.pathname === '/rest/v1/profiles') {
      if (opts.profilesAbort) return route.abort();
      if (opts.profilesStatus) return route.fulfill(json({ message: 'JWT expired' }, opts.profilesStatus));
      const all = opts.profiles || [];
      const idFilter = url.searchParams.get('id');
      const rows = idFilter ? all.filter((p) => `eq.${p.id}` === idFilter) : all;
      return route.fulfill(json(rows));
    }
    if (url.pathname.startsWith('/rest/v1/rpc/')) {
      calls.rpc.push({ name: url.pathname.split('/').pop(), body: req.postDataJSON() });
      if (opts.rpcStatus) return route.fulfill(json({ message: opts.rpcMessage || 'error' }, opts.rpcStatus));
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }
    return route.fulfill(json({ message: 'unmocked' }, 404));
  });
  return { calls, session };
}

async function seedSession(page, session) {
  await page.addInitScript(([key, value]) => { localStorage.setItem(key, value); }, [STORAGE_KEY, JSON.stringify(session)]);
}

module.exports = { mockSupabase, seedSession, makeSession, STORAGE_KEY };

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
  const calls = { token: 0, logout: 0, recover: 0, userUpdate: 0, rpc: [], signup: [], resend: 0, authorize: [], patches: [], studioSaves: [], studioLoads: 0 };
  // What the account's studio row holds; saves replace it, so a reload reads back what was saved.
  const state = { studio: opts.studio || null };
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
      if (opts.login === 'unconfirmed') return route.fulfill(json({ code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' }, 400));
      if (opts.login === 'bad') return route.fulfill(json({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400));
      return route.fulfill(json(session));
    }
    if (url.pathname === '/auth/v1/signup') {
      calls.signup.push(req.postDataJSON());
      if (opts.signup === 'rate') return route.fulfill(json({ code: 429, error_code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' }, 429));
      if (opts.signup === 'abort') return route.abort();
      // With email confirmation on, Supabase answers the same way for new and existing addresses: a user and no session.
      return route.fulfill(json({ id: '22222222-2222-4222-8222-222222222222', aud: 'authenticated', role: 'authenticated', email: req.postDataJSON().email, identities: opts.signup === 'existing' ? [] : [{}], user_metadata: {} }));
    }
    if (url.pathname === '/auth/v1/resend') { calls.resend += 1; return route.fulfill(json({})); }
    if (url.pathname === '/auth/v1/authorize') {
      calls.authorize.push(url);
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>google</title><p id="google">Google</p>' });
    }
    if (url.pathname === '/auth/v1/logout') { calls.logout += 1; return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }); }
    if (url.pathname === '/auth/v1/recover') { calls.recover += 1; return route.fulfill(json({})); }
    if (url.pathname === '/auth/v1/user') { calls.userUpdate += 1; return route.fulfill(json(session.user)); }
    if (url.pathname === '/rest/v1/studio_data') {
      if (req.method() === 'GET') {
        calls.studioLoads += 1;
        if (opts.studioFail === 'load') return route.abort();
        return route.fulfill(json(state.studio ? [{ data: state.studio }] : []));
      }
      const body = req.postDataJSON();
      const row = Array.isArray(body) ? body[0] : body;
      calls.studioSaves.push(row);
      if (opts.studioFail === 'save' && calls.studioSaves.length <= (opts.studioFailTimes || 99)) return route.fulfill(json({ message: 'error' }, 500));
      if (opts.studioFail === 'size') return route.fulfill(json({ code: '23514', message: 'violates check constraint "studio_data_size"' }, 400));
      state.studio = row.data;
      return route.fulfill({ status: 201, headers: { 'access-control-allow-origin': '*' }, body: '' });
    }
    if (url.pathname === '/rest/v1/profiles' && req.method() === 'PATCH') {
      calls.patches.push(req.postDataJSON());
      if (opts.patch === 'abort') return route.abort();
      if (opts.patchStatus) return route.fulfill(json({ message: 'error' }, opts.patchStatus));
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }
    if (url.pathname === '/rest/v1/profiles') {
      if (opts.profilesAbort) return route.abort();
      if (opts.profilesStatus) return route.fulfill(json({ message: 'JWT expired' }, opts.profilesStatus));
      const all = opts.profiles || [];
      const idFilter = url.searchParams.get('id');
      let rows = idFilter ? all.filter((p) => `eq.${p.id}` === idFilter) : all;
      const roleFilter = url.searchParams.get('role');
      if (roleFilter && roleFilter.startsWith('eq.')) rows = rows.filter((p) => p.role === roleFilter.slice(3));
      if (roleFilter && roleFilter.startsWith('in.')) {
        const wanted = roleFilter.slice(4, -1).split(',').map((v) => v.replace(/"/g, ''));
        rows = rows.filter((p) => wanted.includes(p.role));
      }
      return route.fulfill(json(rows));
    }
    if (url.pathname === '/rest/v1/proposals') return route.fulfill(json(opts.proposals || []));
    if (url.pathname === '/rest/v1/proposal_codes') {
      if (req.method() === 'PATCH') {
        calls.patches.push({ table: 'proposal_codes', filter: url.searchParams.get('code'), body: req.postDataJSON() });
        return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
      }
      return route.fulfill(json(opts.proposalCodes || []));
    }
    if (url.pathname.startsWith('/rest/v1/rpc/')) {
      calls.rpc.push({ name: url.pathname.split('/').pop(), body: req.postDataJSON() });
      if (opts.rpcStatus) return route.fulfill(json({ message: opts.rpcMessage || 'error' }, opts.rpcStatus));
      if (opts.rpcResult !== undefined) return route.fulfill(json(opts.rpcResult));
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }
    return route.fulfill(json({ message: 'unmocked' }, 404));
  });
  return { calls, session, state };
}

async function seedSession(page, session) {
  await page.addInitScript(([key, value]) => { localStorage.setItem(key, value); }, [STORAGE_KEY, JSON.stringify(session)]);
}

module.exports = { mockSupabase, seedSession, makeSession, STORAGE_KEY };

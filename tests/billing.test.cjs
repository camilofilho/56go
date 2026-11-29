const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const load = () => import('../supabase/functions/billing/handler.js');

const USER = { id: '11111111-1111-4111-8111-111111111111', email: 'ana@test.invalid' };
const MP = 'https://api.mercadopago.com';

function setup({ user = USER, profile = { active: true, role: 'cliente' }, sub = null, env = {}, mp = {} } = {}) {
  const calls = [];
  const state = { sub };
  const deps = {
    env: { MP_ACCESS_TOKEN: 'TEST-token', SITE_URL: 'https://mi56go.cl', ...env },
    getUser: async (auth) => (auth === 'Bearer good' ? user : null),
    db: {
      getProfile: async () => profile,
      getSetting: async (key) => ({ studio_price_clp: 3840 }[key]),
      getSubscription: async (id) => (state.sub && state.sub.user_id === id ? state.sub : null),
      saveSubscription: async (row) => { state.sub = { ...(state.sub && state.sub.user_id === row.user_id ? state.sub : {}), ...row }; },
    },
    fetch: async (url, init = {}) => {
      const call = { url, method: init.method || 'GET', headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : null };
      calls.push(call);
      const path = url.replace(MP, '');
      const reply = mp[`${call.method} ${path}`] ?? mp[call.method];
      if (!reply) return { ok: false, status: 404, json: async () => ({ message: 'not found' }) };
      return { ok: (reply.status || 200) < 300, status: reply.status || 200, json: async () => reply.body };
    },
  };
  return { deps, calls, state };
}
const post = (body, { auth = 'Bearer good', origin = 'https://mi56go.cl', query = '', headers = {} } = {}) => ({
  method: 'POST', url: `https://x.supabase.co/functions/v1/billing${query}`,
  headers: { get: (k) => ({ authorization: auth, origin, ...headers }[k.toLowerCase()] ?? null) },
  json: async () => body,
});
const created = { status: 201, body: { id: 'pre-1', init_point: 'https://www.mercadopago.cl/subscriptions/checkout?preapproval_id=pre-1', status: 'pending' } };

test('subscribing needs a signed-in, active account', async () => {
  const { handle } = await load();
  let s = setup();
  assert.equal((await handle(post({ action: 'subscribe' }, { auth: 'Bearer bad' }), s.deps)).status, 401);
  s = setup({ profile: { active: false, role: 'cliente' } });
  assert.equal((await handle(post({ action: 'subscribe' }), s.deps)).status, 403);
  assert.equal(s.calls.length, 0);
});

test('without the Mercado Pago token the function says payments are not set up', async () => {
  const { handle } = await load();
  const s = setup({ env: { MP_ACCESS_TOKEN: '' } });
  const res = await handle(post({ action: 'subscribe' }), s.deps);
  assert.equal(res.status, 503);
  assert.equal(res.body.error, 'not_configured');
});

test('subscribing creates a monthly subscription at the price the server holds', async () => {
  const { handle } = await load();
  const s = setup({ mp: { 'POST /preapproval': created } });
  const res = await handle(post({ action: 'subscribe', amount: 1, payer_email: 'Ana.MP@test.invalid ' }), s.deps);
  assert.equal(res.status, 200);
  assert.equal(res.body.url, created.body.init_point);
  const sent = s.calls[0];
  assert.equal(sent.url, `${MP}/preapproval`);
  assert.equal(sent.headers.Authorization, 'Bearer TEST-token');
  assert.deepEqual(sent.body.auto_recurring, { frequency: 1, frequency_type: 'months', transaction_amount: 3840, currency_id: 'CLP' });
  assert.equal(sent.body.external_reference, USER.id);
  assert.equal(sent.body.payer_email, 'ana.mp@test.invalid');
  assert.equal(sent.body.status, 'pending');
  assert.equal(sent.body.back_url, 'https://mi56go.cl/cuenta/index.html?pago=1');
  assert.ok(sent.body.reason.includes('56GO'));
  assert.deepEqual({ ...s.state.sub }, { user_id: USER.id, mp_preapproval_id: 'pre-1', status: 'pending', amount: 3840, currency: 'CLP', payer_email: 'ana.mp@test.invalid' });
});

test('the return address is only ever this site', async () => {
  const { handle } = await load();
  for (const [origin, expected] of [['https://evil.test', 'https://mi56go.cl'], ['http://localhost:3000', 'https://mi56go.cl'], ['https://www.mi56go.cl', 'https://www.mi56go.cl'], [null, 'https://mi56go.cl']]) {
    const s = setup({ mp: { 'POST /preapproval': created } });
    await handle(post({ action: 'subscribe' }, { origin }), s.deps);
    assert.equal(s.calls[0].body.back_url, `${expected}/cuenta/index.html?pago=1`, String(origin));
  }
});

test('an account that already pays cannot subscribe twice; a bad email is refused', async () => {
  const { handle } = await load();
  let s = setup({ sub: { user_id: USER.id, mp_preapproval_id: 'pre-0', status: 'authorized' } });
  assert.equal((await handle(post({ action: 'subscribe' }), s.deps)).status, 409);
  s = setup();
  const res = await handle(post({ action: 'subscribe', payer_email: 'no-es-correo' }), s.deps);
  assert.equal(res.status, 400);
  assert.equal(s.calls.length, 0);
});

test('if Mercado Pago refuses, nothing is stored and the error is reported', async () => {
  const { handle } = await load();
  const s = setup({ mp: { 'POST /preapproval': { status: 400, body: { message: 'Invalid users' } } } });
  const res = await handle(post({ action: 'subscribe' }), s.deps);
  assert.equal(res.status, 502);
  assert.equal(res.body.error, 'mp_error');
  assert.equal(s.state.sub, null);
});

test('checking the status reads it from Mercado Pago, never from the browser', async () => {
  const { handle } = await load();
  const s = setup({ sub: { user_id: USER.id, mp_preapproval_id: 'pre-1', status: 'pending', amount: 3840 },
    mp: { 'GET /preapproval/pre-1': { body: { id: 'pre-1', status: 'authorized', external_reference: USER.id, next_payment_date: '2026-12-15T10:00:00.000-04:00' } } } });
  const res = await handle(post({ action: 'status', status: 'authorized' }), s.deps);
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'authorized');
  assert.equal(s.state.sub.status, 'authorized');
  assert.equal(new Date(s.state.sub.paid_until).toISOString(), '2026-12-15T14:00:00.000Z');
  const none = setup();
  assert.deepEqual((await handle(post({ action: 'status' }), none.deps)).body, { status: null });
});

test('cancelling tells Mercado Pago and keeps the paid period', async () => {
  const { handle } = await load();
  const s = setup({ sub: { user_id: USER.id, mp_preapproval_id: 'pre-1', status: 'authorized', paid_until: '2026-12-15T14:00:00.000Z' },
    mp: { 'PUT /preapproval/pre-1': { body: { id: 'pre-1', status: 'cancelled', external_reference: USER.id } } } });
  const res = await handle(post({ action: 'cancel' }), s.deps);
  assert.equal(res.status, 200);
  assert.deepEqual(s.calls[0].body, { status: 'cancelled' });
  assert.equal(s.state.sub.status, 'cancelled');
  assert.equal(s.state.sub.paid_until, '2026-12-15T14:00:00.000Z');
  const failing = setup({ sub: { user_id: USER.id, mp_preapproval_id: 'pre-1', status: 'authorized' } });
  assert.equal((await handle(post({ action: 'cancel' }), failing.deps)).status, 502);
  assert.equal(failing.state.sub.status, 'authorized', 'not marked cancelled unless Mercado Pago confirmed');
});

const sign = (secret, id, requestId, ts = '1700000000') => `ts=${ts},v1=${crypto.createHmac('sha256', secret).update(`id:${id};request-id:${requestId};ts:${ts};`).digest('hex')}`;
const hook = (body, { query = '?data.id=pre-1&type=subscription_preapproval', headers = {} } = {}) => post(body, { auth: null, origin: null, query, headers });

test('a Mercado Pago notice updates the subscription from Mercado Pago itself', async () => {
  const { handle } = await load();
  const s = setup({ sub: { user_id: USER.id, mp_preapproval_id: 'pre-1', status: 'pending', amount: 3840 },
    mp: { 'GET /preapproval/pre-1': { body: { id: 'pre-1', status: 'authorized', external_reference: USER.id, next_payment_date: '2026-12-15T14:00:00.000Z' } } } });
  const res = await handle(hook({ type: 'subscription_preapproval', data: { id: 'pre-1' }, status: 'cancelled' }), s.deps);
  assert.equal(res.status, 200);
  assert.equal(s.state.sub.status, 'authorized', 'the notice body is not trusted');
});

test('a payment notice finds its subscription', async () => {
  const { handle } = await load();
  const s = setup({ sub: { user_id: USER.id, mp_preapproval_id: 'pre-1', status: 'authorized', amount: 3840 },
    mp: { 'GET /authorized_payments/77': { body: { id: 77, preapproval_id: 'pre-1' } },
      'GET /preapproval/pre-1': { body: { id: 'pre-1', status: 'authorized', external_reference: USER.id, next_payment_date: '2027-01-15T14:00:00.000Z' } } } });
  const res = await handle(hook({ type: 'subscription_authorized_payment', data: { id: '77' } }, { query: '?data.id=77&type=subscription_authorized_payment' }), s.deps);
  assert.equal(res.status, 200);
  assert.equal(new Date(s.state.sub.paid_until).toISOString(), '2027-01-15T14:00:00.000Z');
});

test('with a signing secret set, notices with a wrong or missing signature are refused', async () => {
  const { handle } = await load();
  const mp = { 'GET /preapproval/pre-1': { body: { id: 'pre-1', status: 'authorized', external_reference: USER.id } } };
  const base = { sub: { user_id: USER.id, mp_preapproval_id: 'pre-1', status: 'pending' }, env: { MP_WEBHOOK_SECRET: 'shh' }, mp };
  let s = setup(base);
  assert.equal((await handle(hook({ type: 'subscription_preapproval', data: { id: 'pre-1' } }), s.deps)).status, 401);
  assert.equal(s.calls.length, 0);
  s = setup(base);
  assert.equal((await handle(hook({ type: 'subscription_preapproval', data: { id: 'pre-1' } }, { headers: { 'x-signature': sign('wrong', 'pre-1', 'r1'), 'x-request-id': 'r1' } }), s.deps)).status, 401);
  s = setup(base);
  assert.equal((await handle(hook({ type: 'subscription_preapproval', data: { id: 'pre-1' } }, { headers: { 'x-signature': sign('shh', 'pre-1', 'r1'), 'x-request-id': 'r1' } }), s.deps)).status, 200);
  assert.equal(s.state.sub.status, 'authorized');
});

test('notices about unknown things are acknowledged and change nothing', async () => {
  const { handle } = await load();
  let s = setup({ mp: { 'GET /preapproval/pre-9': { body: { id: 'pre-9', status: 'authorized', external_reference: 'not-a-user-id' } } } });
  assert.equal((await handle(hook({ type: 'subscription_preapproval', data: { id: 'pre-9' } }, { query: '?data.id=pre-9&type=subscription_preapproval' }), s.deps)).status, 200);
  assert.equal(s.state.sub, null);
  s = setup();
  assert.equal((await handle(hook({ type: 'payment', data: { id: '5' } }, { query: '?data.id=5&type=payment' }), s.deps)).status, 200);
  assert.equal(s.calls.length, 0);
  // an older, abandoned checkout being cancelled must not cancel the one that is paying
  s = setup({ sub: { user_id: USER.id, mp_preapproval_id: 'pre-2', status: 'authorized' },
    mp: { 'GET /preapproval/pre-1': { body: { id: 'pre-1', status: 'cancelled', external_reference: USER.id } } } });
  await handle(hook({ type: 'subscription_preapproval', data: { id: 'pre-1' } }), s.deps);
  assert.equal(s.state.sub.status, 'authorized');
  assert.equal(s.state.sub.mp_preapproval_id, 'pre-2');
});

test('browsers get permission headers, and unknown requests are refused', async () => {
  const { handle } = await load();
  const s = setup();
  const pre = await handle({ method: 'OPTIONS', url: 'https://x/functions/v1/billing', headers: { get: () => null }, json: async () => ({}) }, s.deps);
  assert.equal(pre.status, 204);
  assert.equal((await handle(post({ action: 'nope' }), s.deps)).status, 400);
});

test('a notice for a paying subscription we have no record of creates the record, with its amount', async () => {
  const { handle } = await load();
  const s = setup({ mp: { 'GET /preapproval/pre-1': { body: { id: 'pre-1', status: 'authorized', external_reference: USER.id, payer_email: 'ana@test.invalid', auto_recurring: { transaction_amount: 3840 }, next_payment_date: '2026-12-15T14:00:00.000Z' } } } });
  await handle(hook({ type: 'subscription_preapproval', data: { id: 'pre-1' } }), s.deps);
  assert.equal(s.state.sub.status, 'authorized');
  assert.equal(s.state.sub.amount, 3840);
  assert.equal(s.state.sub.currency, 'CLP');
});

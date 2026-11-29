// Payment logic for the campaign studio, independent of where it runs so it can be tested.
// The browser never decides whether someone paid: every status comes from Mercado Pago's API,
// asked with the secret token that only this function holds.
//
// Requests from the site (signed-in account, JSON body with `action`):
//   subscribe → creates the monthly subscription and returns Mercado Pago's payment page address
//   status    → re-reads the account's subscription from Mercado Pago
//   cancel    → stops future charges
// Requests from Mercado Pago (notices, no account): recognised by `data.id` in the address.

const MP = 'https://api.mercadopago.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STATUSES = ['pending', 'authorized', 'paused', 'cancelled'];

const reply = (status, body = null) => ({ status, body });

// Where Mercado Pago sends the person back: this site only. Other origins get the main address.
function returnBase(origin, siteUrl) {
  const site = new URL(siteUrl);
  try {
    const from = new URL(origin);
    const sameSite = from.hostname === site.hostname || from.hostname === `www.${site.hostname}`;
    if (from.protocol === 'https:' && sameSite) return from.origin;
  } catch { /* no usable origin */ }
  return site.origin;
}

async function mp(deps, method, path, body) {
  let res;
  try {
    res = await deps.fetch(`${MP}${path}`, {
      method,
      headers: { Authorization: `Bearer ${deps.env.MP_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    return { ok: false, data: { message: 'network' } };
  }
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  return { ok: res.ok, data: data || {} };
}

// What we keep from a Mercado Pago subscription.
function fromPreapproval(pre) {
  const row = { mp_preapproval_id: String(pre.id), status: STATUSES.includes(pre.status) ? pre.status : 'pending' };
  // While it is paying, the paid period runs to the next charge. A cancelled one keeps the date it had.
  if (pre.status === 'authorized' && pre.next_payment_date) row.paid_until = new Date(pre.next_payment_date).toISOString();
  return row;
}

async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Mercado Pago signs notices as "ts=<time>,v1=<hmac>" over "id:<data.id>;request-id:<x-request-id>;ts:<time>;".
async function signedByMercadoPago(req, dataId, secret) {
  const header = req.headers.get('x-signature') || '';
  const parts = Object.fromEntries(header.split(',').map((p) => p.trim().split('=')));
  if (!parts.ts || !parts.v1) return false;
  const expected = await hmacHex(secret, `id:${dataId};request-id:${req.headers.get('x-request-id') || ''};ts:${parts.ts};`);
  if (expected.length !== parts.v1.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ parts.v1.charCodeAt(i);
  return diff === 0;
}

async function notice(req, url, deps) {
  const dataId = url.searchParams.get('data.id') || url.searchParams.get('id') || '';
  let body = {};
  try { body = await req.json(); } catch { /* some notices have no body */ }
  const type = url.searchParams.get('type') || url.searchParams.get('topic') || body.type || '';
  const id = dataId || (body.data && body.data.id) || '';

  if (deps.env.MP_WEBHOOK_SECRET && !(await signedByMercadoPago(req, id, deps.env.MP_WEBHOOK_SECRET))) return reply(401, { error: 'bad_signature' });
  if (!id || !deps.env.MP_ACCESS_TOKEN) return reply(200, { ignored: true });

  let preapprovalId = null;
  if (type === 'subscription_preapproval') preapprovalId = id;
  if (type === 'subscription_authorized_payment') {
    const payment = await mp(deps, 'GET', `/authorized_payments/${encodeURIComponent(id)}`);
    if (payment.ok) preapprovalId = payment.data.preapproval_id;
  }
  if (!preapprovalId) return reply(200, { ignored: true });

  const pre = await mp(deps, 'GET', `/preapproval/${encodeURIComponent(preapprovalId)}`);
  if (!pre.ok) return reply(200, { ignored: true });
  const userId = pre.data.external_reference;
  if (!UUID.test(String(userId))) return reply(200, { ignored: true });

  const current = await deps.db.getSubscription(userId);
  const row = fromPreapproval(pre.data);
  // News about a different checkout of the same person only counts if that one is the one paying.
  const sameCheckout = current && current.mp_preapproval_id === row.mp_preapproval_id;
  if (!sameCheckout && row.status !== 'authorized') return reply(200, { ignored: true });
  if (!current && !(await deps.db.getProfile(userId))) return reply(200, { ignored: true });
  const firstRecord = current ? {} : {
    amount: Math.round(Number(pre.data.auto_recurring && pre.data.auto_recurring.transaction_amount)) || Number(await deps.db.getSetting('studio_price_clp')),
    currency: 'CLP',
    payer_email: String(pre.data.payer_email || ''),
  };
  await deps.db.saveSubscription({ user_id: userId, ...firstRecord, ...row });
  return reply(200, { ok: true });
}

export async function handle(req, deps) {
  if (req.method === 'OPTIONS') return reply(204);
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  const url = new URL(req.url);
  if (url.searchParams.has('data.id') || url.searchParams.has('topic') || url.searchParams.has('type')) return notice(req, url, deps);

  let body = {};
  try { body = await req.json(); } catch { /* handled below */ }
  if (!['subscribe', 'status', 'cancel'].includes(body.action)) return reply(400, { error: 'unknown_action' });

  const user = await deps.getUser(req.headers.get('authorization'));
  if (!user) return reply(401, { error: 'sign_in' });
  const profile = await deps.db.getProfile(user.id);
  if (!profile || !profile.active) return reply(403, { error: 'suspended' });
  if (!deps.env.MP_ACCESS_TOKEN) return reply(503, { error: 'not_configured' });

  const current = await deps.db.getSubscription(user.id);

  if (body.action === 'subscribe') {
    if (current && current.status === 'authorized') return reply(409, { error: 'already_subscribed' });
    const payerEmail = String(body.payer_email || user.email || '').trim().toLowerCase();
    if (!EMAIL.test(payerEmail)) return reply(400, { error: 'email' });
    const price = Number(await deps.db.getSetting('studio_price_clp'));
    if (!Number.isInteger(price) || price <= 0) return reply(503, { error: 'not_configured' });
    const created = await mp(deps, 'POST', '/preapproval', {
      reason: 'Estudio de campañas 56GO',
      external_reference: user.id,
      payer_email: payerEmail,
      back_url: `${returnBase(req.headers.get('origin'), deps.env.SITE_URL)}/cuenta/index.html?pago=1`,
      status: 'pending',
      auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: price, currency_id: 'CLP' },
    });
    if (!created.ok || !created.data.init_point) return reply(502, { error: 'mp_error', detail: String(created.data.message || '').slice(0, 200) });
    await deps.db.saveSubscription({ user_id: user.id, mp_preapproval_id: String(created.data.id), status: 'pending', amount: price, currency: 'CLP', payer_email: payerEmail });
    return reply(200, { url: created.data.init_point });
  }

  if (!current) return reply(200, { status: null });

  if (body.action === 'status') {
    const pre = await mp(deps, 'GET', `/preapproval/${encodeURIComponent(current.mp_preapproval_id)}`);
    if (!pre.ok) return reply(502, { error: 'mp_error' });
    const row = fromPreapproval(pre.data);
    await deps.db.saveSubscription({ user_id: user.id, ...row });
    return reply(200, { status: row.status, paid_until: row.paid_until || current.paid_until || null });
  }

  // cancel
  if (current.status === 'cancelled') return reply(200, { status: 'cancelled', paid_until: current.paid_until || null });
  const cancelled = await mp(deps, 'PUT', `/preapproval/${encodeURIComponent(current.mp_preapproval_id)}`, { status: 'cancelled' });
  if (!cancelled.ok) return reply(502, { error: 'mp_error' });
  await deps.db.saveSubscription({ user_id: user.id, mp_preapproval_id: current.mp_preapproval_id, status: 'cancelled' });
  return reply(200, { status: 'cancelled', paid_until: current.paid_until || null });
}

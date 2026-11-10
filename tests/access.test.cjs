const test = require('node:test');
const assert = require('node:assert/strict');
const load = () => import('../site/js/access.js');

test('decideAccess', async () => {
  const { decideAccess } = await import('../site/js/access.js');
  const S = { user: { id: 'u' } };
  assert.equal(decideAccess(null, null), 'login');
  assert.equal(decideAccess(S, null), 'inactive');
  assert.equal(decideAccess(S, { role: 'editor', active: false }), 'inactive');
  assert.equal(decideAccess(S, { role: 'editor', active: true }), 'allow');
  assert.equal(decideAccess(S, { role: 'editor', active: true }, 'panel', ['admin']), 'forbidden');
  assert.equal(decideAccess(S, { role: 'admin', active: true }, 'panel', ['admin']), 'allow');
});

test('safeDestination only accepts paths inside the admin folder', async () => {
  const { safeDestination } = await import('../site/js/access.js');
  const base = 'https://mi56go.cl/admin/login.html';
  assert.equal(safeDestination('/admin/index.html', base), '/admin/index.html');
  assert.equal(safeDestination('/admin/', base), '/admin/');
  assert.equal(safeDestination('https://evil.example/admin/', base), '/admin/');
  assert.equal(safeDestination('//evil.example/admin/', base), '/admin/');
  assert.equal(safeDestination('/index.html', base), '/admin/');
  assert.equal(safeDestination('javascript:alert(1)', base), '/admin/');
  assert.equal(safeDestination(null, base), '/admin/');
  assert.equal(safeDestination('/admin/login.html', base), '/admin/');
});

test('panel area requires a team role; the account area accepts customers', async () => {
  const { decideAccess, isStaff } = await load();
  const S = { user: { id: 'u' } };
  const cliente = { role: 'cliente', active: true };
  assert.equal(decideAccess(S, cliente), 'allow');
  assert.equal(decideAccess(S, cliente, 'cuenta'), 'allow');
  assert.equal(decideAccess(S, cliente, 'panel'), 'forbidden');
  assert.equal(decideAccess(S, { role: 'ventas', active: true }, 'panel'), 'allow');
  assert.equal(decideAccess(S, { role: 'ventas', active: true }, 'panel', ['admin']), 'forbidden');
  assert.equal(decideAccess(S, { role: 'admin', active: true }, 'panel', ['admin', 'ventas']), 'allow');
  assert.equal(decideAccess(S, { role: 'cliente', active: false }), 'inactive');
  assert.equal(decideAccess(null, null, 'panel'), 'login');
  assert.equal(isStaff(cliente), false);
  assert.equal(isStaff({ role: 'editor', active: true }), true);
  assert.equal(isStaff({ role: 'admin', active: false }), false);
  assert.equal(isStaff(null), false);
});

test('safeReturn accepts only same-site pages that are not sign-in pages', async () => {
  const { safeReturn } = await load();
  const base = 'https://mi56go.cl/cuenta/entrar.html';
  const fb = '/cuenta/';
  assert.equal(safeReturn('/studio.html#contactos', base, fb), '/studio.html#contactos');
  assert.equal(safeReturn('https://mi56go.cl/studio.html?x=1', base, fb), '/studio.html?x=1');
  assert.equal(safeReturn('https://evil.test/x', base, fb), fb);
  assert.equal(safeReturn('//evil.test/x', base, fb), fb);
  assert.equal(safeReturn('/\\evil.test', base, fb), fb);
  assert.equal(safeReturn('javascript:alert(1)', base, fb), fb);
  assert.equal(safeReturn('/cuenta/entrar.html', base, fb), fb);
  assert.equal(safeReturn('/cuenta/registro.html?destino=/x', base, fb), fb);
  assert.equal(safeReturn('/cuenta/restablecer.html', base, fb), fb);
  assert.equal(safeReturn('/admin/login.html', base, fb), fb);
  assert.equal(safeReturn('', base, fb), fb);
  assert.equal(safeReturn(null, base, fb), fb);
});

test('hasStoredSession reads the browser storage without the Supabase client', async () => {
  const { hasStoredSession } = await load();
  const store = (v) => ({ getItem: (k) => (k === 'sb-abc-auth-token' ? v : null) });
  assert.equal(hasStoredSession(store(JSON.stringify({ access_token: 'x', expires_at: Math.floor(Date.now() / 1000) + 60 })), 'abc'), true);
  assert.equal(hasStoredSession(store(JSON.stringify({ access_token: 'x', refresh_token: 'r', expires_at: 1 })), 'abc'), true);
  assert.equal(hasStoredSession(store(JSON.stringify({ access_token: 'x', expires_at: 1 })), 'abc'), false);
  assert.equal(hasStoredSession(store('not json'), 'abc'), false);
  assert.equal(hasStoredSession(store(null), 'abc'), false);
  assert.equal(hasStoredSession({ getItem() { throw new Error('blocked'); } }, 'abc'), false);
});

test('customers have a label', async () => {
  const { ROLE_LABELS } = await load();
  assert.equal(ROLE_LABELS.cliente, 'Cliente');
});

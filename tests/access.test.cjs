const test = require('node:test');
const assert = require('node:assert/strict');

test('decideAccess', async () => {
  const { decideAccess } = await import('../site/js/access.js');
  const S = { user: { id: 'u' } };
  assert.equal(decideAccess(null, null), 'login');
  assert.equal(decideAccess(S, null), 'inactive');
  assert.equal(decideAccess(S, { role: 'editor', active: false }), 'inactive');
  assert.equal(decideAccess(S, { role: 'editor', active: true }), 'allow');
  assert.equal(decideAccess(S, { role: 'editor', active: true }, 'admin'), 'forbidden');
  assert.equal(decideAccess(S, { role: 'admin', active: true }, 'admin'), 'allow');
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

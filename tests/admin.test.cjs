const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');
const { mockSupabase, seedSession, makeSession } = require('./helpers/supabase-mock.cjs');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

const ME = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const me = (role, active = true) => ({ id: ME, full_name: 'Camilo', email: 'yo@test.invalid', role, active });
const other = { id: OTHER, full_name: '', email: 'nueva@test.invalid', role: 'editor', active: false };

async function openPanel({ signedIn = true, viewport = { width: 1280, height: 800 }, hash = '', ...opts } = {}) {
  const page = await browser.newPage({ viewport });
  const mock = await mockSupabase(page, opts);
  if (signedIn) await seedSession(page, makeSession(ME));
  await page.goto(`${server.url}/admin/index.html${hash}`);
  return { page, mock };
}

test('without a session the panel redirects to login and never shows', async () => {
  const { page } = await openPanel({ signedIn: false });
  await page.waitForURL(/\/admin\/login\.html\?destino=%2Fadmin%2Findex\.html$/);
  await page.close();
});

test('panel markup is hidden until access is confirmed', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(`${server.url}/admin/index.html`);
  assert.equal(await page.locator('[data-panel]').count(), 1);
  assert.equal(await page.locator('[data-panel]').isVisible(), false);
  await page.close();
});

test('editor sees the menu with upcoming sections and no Usuarios', async () => {
  const { page } = await openPanel({ profiles: [me('editor')] });
  await page.locator('[data-panel]').waitFor();
  const menu = page.locator('.side nav');
  for (const label of ['Inicio', 'Productos', 'Pedidos', 'CRM', 'Blog', 'Campañas']) {
    assert.ok(await menu.getByText(label, { exact: true }).count() >= 1, label);
  }
  assert.equal(await menu.locator('.side__soon').count(), 5);
  assert.equal(await menu.locator('.side__soon a, a.side__soon').count(), 0);
  assert.equal(await menu.locator('.side__soon .tag').first().innerText(), 'Próximamente');
  assert.equal(await menu.getByText('Usuarios', { exact: true }).count(), 0);
  assert.match(await page.locator('[data-panel]').innerText(), /Camilo/);
  await page.close();
});

test('editor opening the users address is sent back to the start', async () => {
  const { page } = await openPanel({ profiles: [me('editor')], hash: '#usuarios' });
  await page.locator('[data-panel]').waitFor();
  assert.equal(await page.locator('#view-usuarios').isVisible(), false);
  assert.equal(await page.locator('#view-inicio').isVisible(), true);
  await page.close();
});

test('admin sees Usuarios and the list of accounts', async () => {
  const { page } = await openPanel({ profiles: [me('admin'), other] });
  await page.locator('[data-panel]').waitFor();
  await page.locator('.side nav').getByText('Usuarios', { exact: true }).click();
  const table = page.locator('#view-usuarios table');
  await table.waitFor();
  const text = await table.innerText();
  assert.match(text, /Camilo/);
  assert.match(text, /nueva@test\.invalid/);
  assert.match(text, /Administrador/);
  assert.match(text, /Suspendida/);
  await page.close();
});

test('admin activates an account and sets its role from a floating window', async () => {
  const { page, mock } = await openPanel({ profiles: [me('admin'), other], hash: '#usuarios' });
  await page.locator(`[data-edit-user="${OTHER}"]`).click();
  const dialog = page.locator('dialog[open]');
  await dialog.locator('#user-role').selectOption('ventas');
  await dialog.locator('#user-active').check();
  await dialog.locator('button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  assert.deepEqual(mock.calls.rpc, [{ name: 'admin_update_profile', body: { target: OTHER, new_role: 'ventas', new_active: true } }]);
  await page.close();
});

test('a refused change is explained and the window stays open', async () => {
  const { page } = await openPanel({ profiles: [me('admin'), other], hash: '#usuarios', rpcStatus: 400, rpcMessage: 'Debe quedar al menos un administrador activo' });
  await page.locator(`[data-edit-user="${ME}"]`).click();
  const dialog = page.locator('dialog[open]');
  await dialog.locator('#user-role').selectOption('editor');
  await dialog.locator('button[type="submit"]').click();
  await dialog.getByText('Debe quedar al menos un administrador activo').waitFor();
  await page.close();
});

test('expired session inside the panel goes to login with the destination', async () => {
  const { page } = await openPanel({ profilesStatus: 401 });
  await page.waitForURL(/\/admin\/login\.html\?destino=%2Fadmin%2Findex\.html$/);
  await page.close();
});

test('signed-in but inactive account is signed out and told why', async () => {
  const { page, mock } = await openPanel({ profiles: [] });
  await page.waitForURL(/\/admin\/login\.html\?motivo=inactiva/);
  await page.getByText(/Tu cuenta está suspendida/).waitFor();
  assert.ok(mock.calls.logout >= 1);
  await page.close();
});

test('Cerrar sesión signs out and lands on login', async () => {
  const { page, mock } = await openPanel({ profiles: [me('editor')] });
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await page.waitForURL(/\/admin\/login\.html$/);
  assert.ok(mock.calls.logout >= 1);
  await page.close();
});

test('on a phone the menu collapses behind a Menú button', async () => {
  const { page } = await openPanel({ profiles: [me('editor')], viewport: { width: 390, height: 800 } });
  await page.locator('[data-panel]').waitFor();
  assert.equal(await page.locator('.side nav').isVisible(), false);
  await page.getByRole('button', { name: 'Menú' }).click();
  assert.equal(await page.locator('.side nav').isVisible(), true);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390);
  await page.close();
});

const ana = { id: '33333333-3333-4333-8333-333333333333', full_name: 'Ana Pérez', email: 'ana@test.invalid', role: 'cliente', active: true,
  business_name: 'Almacén Ñandú', industry: 'Comercio', comuna: 'Los Ángeles', phone: '+56911111111', marketing_consent_at: '2026-02-02T00:00:00Z', created_at: '2026-03-01T12:00:00Z' };
const beto = { id: '44444444-4444-4444-8444-444444444444', full_name: 'Beto Soto', email: 'beto@test.invalid', role: 'cliente', active: true,
  business_name: 'Taller Soto', industry: 'Servicios', comuna: 'Mulchén', phone: '', marketing_consent_at: null, created_at: '2026-03-02T12:00:00Z' };

test('a customer who opens the panel is told there is no access, stays signed in, and sees no panel', async () => {
  const { page, mock } = await openPanel({ profiles: [me('cliente')] });
  await page.getByText('Esta cuenta no tiene acceso al panel').waitFor();
  assert.equal(await page.locator('[data-no-access] a[href="../cuenta/"]').count(), 1);
  assert.equal(await page.locator('[data-panel]').isVisible(), false);
  assert.equal(mock.calls.logout, 0);
  assert.match(page.url(), /\/admin\/index\.html/);
  await page.close();
});

test('Clientes is offered to administrators and sales, not to editors', async () => {
  for (const [role, expected] of [['admin', 1], ['ventas', 1], ['editor', 0]]) {
    const { page } = await openPanel({ profiles: [me(role), ana] });
    await page.locator('[data-panel]').waitFor();
    assert.equal(await page.locator('.side nav').getByText('Clientes', { exact: true }).count(), expected, role);
    await page.close();
  }
  const { page } = await openPanel({ profiles: [me('editor'), ana], hash: '#clientes' });
  await page.locator('[data-panel]').waitFor();
  assert.equal(await page.locator('#view-clientes').isVisible(), false);
  await page.close();
});

test('Clientes lists only customers, with their business details and consent', async () => {
  const { page } = await openPanel({ profiles: [me('ventas'), other, ana, beto], hash: '#clientes' });
  const table = page.locator('#view-clientes table');
  await table.waitFor();
  const text = await table.innerText();
  for (const expected of ['Ana Pérez', 'ana@test.invalid', 'Almacén Ñandú', 'Comercio', 'Los Ángeles', 'Beto Soto', 'Mulchén']) assert.ok(text.includes(expected), expected);
  assert.equal(text.includes('nueva@test.invalid'), false, 'team accounts are not customers');
  assert.equal(text.includes('Camilo'), false);
  const rows = table.locator('tbody tr');
  assert.match(await rows.filter({ hasText: 'Ana Pérez' }).innerText(), /Sí/);
  assert.match(await rows.filter({ hasText: 'Beto Soto' }).innerText(), /No/);
  assert.equal(await page.locator('#view-clientes [data-edit-user]').count(), 0, 'sales cannot change roles');
  await page.close();
});

test('Clientes search ignores accents and case, and shows an empty state', async () => {
  const { page } = await openPanel({ profiles: [me('ventas'), ana, beto], hash: '#clientes' });
  await page.locator('#view-clientes table').waitFor();
  await page.fill('#customer-search', 'nandu');
  assert.equal(await page.locator('#view-clientes tbody tr').count(), 1);
  await page.fill('#customer-search', 'BETO@TEST');
  assert.match(await page.locator('#view-clientes tbody tr').innerText(), /Beto Soto/);
  await page.fill('#customer-search', 'zzzz');
  await page.getByText('Ningún cliente coincide con esa búsqueda').waitFor();
  await page.close();
});

test('Clientes with nobody registered yet says so', async () => {
  const { page } = await openPanel({ profiles: [me('ventas')], hash: '#clientes' });
  await page.getByText('Todavía no hay clientes registrados').waitFor();
  await page.close();
});

test('an administrator adds a customer to the team from Clientes', async () => {
  const { page, mock } = await openPanel({ profiles: [me('admin'), ana], hash: '#clientes' });
  await page.locator(`#view-clientes [data-edit-user="${ana.id}"]`).click();
  const dialog = page.locator('dialog[open]');
  await dialog.locator('#user-role').selectOption('ventas');
  await dialog.locator('button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  assert.deepEqual(mock.calls.rpc, [{ name: 'admin_update_profile', body: { target: ana.id, new_role: 'ventas', new_active: true } }]);
  await page.close();
});

test('Usuarios lists only the team', async () => {
  const { page } = await openPanel({ profiles: [me('admin'), other, ana], hash: '#usuarios' });
  const table = page.locator('#view-usuarios table');
  await table.waitFor();
  const text = await table.innerText();
  assert.ok(text.includes('Camilo')); assert.ok(text.includes('nueva@test.invalid'));
  assert.equal(text.includes('Ana Pérez'), false);
  await page.close();
});

const PROPOSAL = { id: 'p1', slug: 'ecosistema-la', title: 'Propuesta de alianza', client: 'Ecosistema LA', updated_at: new Date().toISOString() };
const future = new Date(Date.now() + 5 * 864e5).toISOString();
const past = new Date(Date.now() - 864e5).toISOString();

test('admin creates a 10-day proposal code and sees each code with its status', async () => {
  const { page, mock } = await openPanel({
    profiles: [me('admin')], hash: '#propuestas', proposals: [PROPOSAL],
    proposalCodes: [
      { code: 'AAAAABBBBB', proposal_id: 'p1', label: 'Directiva', expires_at: future, revoked: false, opens: 3, last_opened_at: past, created_at: past },
      { code: 'CCCCCDDDDD', proposal_id: 'p1', label: null, expires_at: past, revoked: false, opens: 0, last_opened_at: null, created_at: past },
      { code: 'EEEEEFFFFF', proposal_id: 'p1', label: null, expires_at: future, revoked: true, opens: 1, last_opened_at: past, created_at: past },
    ],
    rpcResult: [{ code: 'XYZ23XYZ23', expires_at: future }],
  });
  await page.locator('#view-propuestas [data-proposal]').waitFor();
  const text = await page.locator('#view-propuestas').innerText();
  for (const t of ['AAAAA-BBBBB', 'Vigente', 'Vencido', 'Anulado', 'Directiva']) assert.match(text, new RegExp(t));
  assert.equal(await page.locator('[data-revoke]').count(), 1);
  await page.fill('#view-propuestas input[name="label"]', 'Presidenta');
  await page.click('#view-propuestas [data-new-code] button');
  await page.locator('[data-new-code-value]').waitFor();
  assert.equal(await page.textContent('[data-new-code-value]'), 'XYZ23-XYZ23');
  assert.deepEqual(mock.calls.rpc, [{ name: 'admin_create_proposal_code', body: { p_slug: 'ecosistema-la', p_label: 'Presidenta', p_days: 10 } }]);
  assert.match(await page.locator('.new-code').innerText(), /propuesta\.html\?codigo=XYZ23XYZ23/);
  assert.match(await page.getAttribute('.new-code a[href^="https://wa.me/"]', 'href'), /XYZ23-XYZ23/);
  page.once('dialog', (d) => d.accept());
  await page.click('[data-revoke]');
  await page.waitForTimeout(300);
  assert.deepEqual(mock.calls.patches.at(-1), { table: 'proposal_codes', filter: 'eq.AAAAABBBBB', body: { revoked: true } });
  await page.close();
});

test('only administrators see Propuestas', async () => {
  const { page } = await openPanel({ profiles: [me('ventas')], hash: '#propuestas' });
  await page.locator('[data-panel]').waitFor();
  assert.equal(await page.locator('.side nav').getByText('Propuestas', { exact: true }).count(), 0);
  assert.equal(await page.locator('#view-propuestas').count(), 0);
  await page.close();
});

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
  assert.match(text, /Sin acceso/);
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
  await page.getByText(/Tu cuenta está desactivada/).waitFor();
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

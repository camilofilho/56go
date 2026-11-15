const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');
const { mockSupabase, seedSession, makeSession } = require('./helpers/supabase-mock.cjs');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

const ME = '11111111-1111-4111-8111-111111111111';
const base = { id: ME, full_name: 'Ana Pérez', email: 'ana@test.invalid', role: 'cliente', active: true,
  business_name: '', industry: '', comuna: '', phone: '', marketing_consent_at: null, onboarded_at: null };
const done = { ...base, business_name: 'Almacén Ana', industry: 'Comercio', comuna: 'Los Ángeles', phone: '+56911111111', onboarded_at: '2026-01-01T00:00:00Z' };

async function open(profile, { query = '', signedIn = true, opts = {} } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const mock = await mockSupabase(page, { profiles: profile ? [profile] : [], ...opts });
  if (signedIn) await seedSession(page, makeSession(ME, 'ana@test.invalid'));
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.goto(`${server.url}/cuenta/index.html${query}`);
  return { page, mock };
}

test('without a session the account page sends the person to sign in, keeping the destination', async () => {
  const { page } = await open(null, { signedIn: false, query: '?destino=%2Fstudio.html' });
  await page.waitForURL(/\/cuenta\/entrar\.html\?destino=%2Fstudio\.html$/);
  await page.close();
});

test('a suspended account is signed out and sent to sign-in with the reason', async () => {
  const { page, mock } = await open(null);
  await page.waitForURL(/\/cuenta\/entrar\.html\?motivo=suspendida$/);
  await page.getByText('Tu cuenta está suspendida').waitFor();
  assert.ok(mock.calls.logout >= 1);
  await page.close();
});

test('first visit opens the welcome window with consent unchecked', async () => {
  const { page } = await open(base);
  await page.locator('dialog[open] #welcome-form').waitFor();
  assert.equal(await page.locator('#w-consent').isChecked(), false);
  await page.close();
});

test('«Ahora no» only records that the welcome was seen', async () => {
  const { page, mock } = await open(base);
  await page.click('#welcome-skip');
  await page.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  assert.equal(mock.calls.patches.length, 1);
  assert.deepEqual(Object.keys(mock.calls.patches[0]), ['onboarded_at']);
  assert.ok(mock.calls.patches[0].onboarded_at);
  await page.close();
});

test('closing the welcome with Escape counts as «Ahora no»', async () => {
  const { page, mock } = await open(base);
  await page.locator('dialog[open] #welcome-form').waitFor();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  await page.waitForTimeout(200);
  assert.equal(mock.calls.patches.length, 1);
  assert.deepEqual(Object.keys(mock.calls.patches[0]), ['onboarded_at']);
  await page.close();
});

test('«Guardar» stores the business details, and consent only when ticked', async () => {
  let { page, mock } = await open(base);
  await page.fill('#w-business', 'Almacén Ana'); await page.selectOption('#w-industry', 'Comercio');
  await page.fill('#w-comuna', 'Los Ángeles'); await page.fill('#w-phone', '+56911111111');
  await page.click('#welcome-save');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  let sent = mock.calls.patches[0];
  assert.equal(sent.business_name, 'Almacén Ana'); assert.equal(sent.industry, 'Comercio');
  assert.equal(sent.comuna, 'Los Ángeles'); assert.equal(sent.phone, '+56911111111');
  assert.ok(sent.onboarded_at); assert.equal(sent.marketing_consent_at, null);
  assert.equal(await page.inputValue('#d-business'), 'Almacén Ana');
  await page.close();
  ({ page, mock } = await open(base));
  await page.check('#w-consent'); await page.click('#welcome-save');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  assert.ok(mock.calls.patches[0].marketing_consent_at);
  await page.close();
});

test('a returning customer sees no welcome window, their tools and their details', async () => {
  const { page } = await open(done);
  await page.locator('#details-form').waitFor();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('dialog[open]').count(), 0);
  assert.ok(await page.getByText('Hola, Ana Pérez').isVisible());
  const tool = page.locator('[data-tools] a[href="../studio.html"]');
  assert.equal(await tool.count(), 1);
  assert.ok(await page.locator('[data-tools]').getByText('Activo', { exact: true }).isVisible());
  assert.equal(await page.locator('[data-tools]').getByText('Demostración').count(), 0);
  assert.equal(await page.inputValue('#d-name'), 'Ana Pérez');
  assert.equal(await page.inputValue('#d-comuna'), 'Los Ángeles');
  assert.equal(await page.locator('#d-consent').isChecked(), false);
  assert.equal(await page.locator('[data-panel-link]').isVisible(), false);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('with a destination the account page continues there once the welcome is done', async () => {
  let { page } = await open(done, { query: '?destino=%2Fstudio.html' });
  await page.waitForURL(/\/studio\.html$/);
  await page.close();
  ({ page } = await open(base, { query: '?destino=%2Fstudio.html' }));
  await page.click('#welcome-skip');
  await page.waitForURL(/\/studio\.html$/);
  await page.close();
  ({ page } = await open(done, { query: '?destino=https%3A%2F%2Fevil.test%2F' }));
  await page.locator('#details-form').waitFor();
  await page.waitForTimeout(300);
  assert.match(page.url(), /\/cuenta\/index\.html/);
  await page.close();
});

test('editing details saves them and confirms', async () => {
  const { page, mock } = await open(done);
  await page.fill('#d-business', 'Almacén Nuevo'); await page.check('#d-consent');
  await page.click('#details-submit');
  await page.getByText('Guardado').waitFor();
  const sent = mock.calls.patches[0];
  assert.equal(sent.business_name, 'Almacén Nuevo'); assert.equal(sent.full_name, 'Ana Pérez');
  assert.ok(sent.marketing_consent_at);
  assert.equal('onboarded_at' in sent, false);
  await page.close();
});

test('unticking consent clears it', async () => {
  const { page, mock } = await open({ ...done, marketing_consent_at: '2026-02-02T00:00:00Z' });
  await page.locator('#details-form').waitFor();
  assert.equal(await page.locator('#d-consent').isChecked(), true);
  await page.uncheck('#d-consent'); await page.click('#details-submit');
  await page.getByText('Guardado').waitFor();
  assert.equal(mock.calls.patches[0].marketing_consent_at, null);
  await page.close();
});

test('keeping consent ticked does not change the date it was given', async () => {
  const { page, mock } = await open({ ...done, marketing_consent_at: '2026-02-02T00:00:00Z' });
  await page.fill('#d-business', 'Otro nombre'); await page.click('#details-submit');
  await page.getByText('Guardado').waitFor();
  assert.equal(mock.calls.patches[0].marketing_consent_at, '2026-02-02T00:00:00Z');
  await page.close();
});

test('a failed save keeps what was typed and asks to retry', async () => {
  const { page } = await open(done, { opts: { patchStatus: 500 } });
  await page.fill('#d-business', 'No se pierde'); await page.click('#details-submit');
  await page.getByText('No pudimos guardar').waitFor();
  assert.equal(await page.inputValue('#d-business'), 'No se pierde');
  assert.equal(await page.locator('#details-submit').isDisabled(), false);
  await page.close();
});

test('a team account sees a way into the panel', async () => {
  const { page } = await open({ ...done, role: 'ventas' });
  await page.locator('[data-panel-link]').waitFor();
  assert.equal(await page.locator('[data-panel-link]').getAttribute('href'), '../admin/');
  await page.close();
});

test('sign-out returns to the home page', async () => {
  const { page, mock } = await open(done);
  await page.click('[data-sign-out]');
  await page.waitForURL(`${server.url}/index.html`);
  assert.ok(mock.calls.logout >= 1);
  await page.close();
});

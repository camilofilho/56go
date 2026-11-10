const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');
const { mockSupabase, seedSession, makeSession } = require('./helpers/supabase-mock.cjs');

const ME = '11111111-1111-4111-8111-111111111111';
const customer = { id: ME, full_name: 'Ana', email: 'ana@test.invalid', role: 'cliente', active: true, onboarded_at: '2026-01-01T00:00:00Z' };
// The studio needs a signed-in account: open pages with one unless a test says otherwise.
async function newStudioPage(options = {}, { signedIn = true, profiles = [customer] } = {}) {
  const page = await browser.newPage(options);
  page.mock = await mockSupabase(page, { profiles });
  if (signedIn) await seedSession(page, makeSession(ME, 'ana@test.invalid'));
  return page;
}

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

function isPurple(rgb) {
  const m = rgb.match(/\d+(\.\d+)?/g);
  if (!m) return false;
  const [r, g, b] = m.slice(0, 3).map(Number).map((v) => v / 255);
  const a = m[3] === undefined ? 1 : Number(m[3]);
  if (a === 0) return false;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < 0.08) return false;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return h > 245 && h < 325;
}

test('studio loads without errors, without network fonts, and is labelled as a demo', async () => {
  const page = await newStudioPage({ viewport: { width: 1280, height: 800 } });
  const errors = []; const external = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(server.url) && !/\.supabase\.co\//.test(r.url()) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
  await page.goto(`${server.url}/studio.html`);
  await page.locator('#view h1, #view h2').first().waitFor();
  assert.match(await page.locator('body').innerText(), /Demostración: los datos se guardan solo en este navegador/);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  assert.equal(await page.locator('aside img[src$="assets/icon.svg"]').count(), 1);
  await page.close();
});

test('no purple in any studio view and no blog links', async () => {
  const page = await newStudioPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(`${server.url}/studio.html`);
  for (const view of ['inicio', 'campanas', 'tendencias', 'contenido', 'calendario', 'contactos', 'tradicional', 'conexiones']) {
    await page.goto(`${server.url}/studio.html#${view}`);
    await page.waitForTimeout(150);
    assert.equal(await page.locator('#view').count(), 1, `view ${view} rendered`);
    const colors = await page.evaluate(() => [...document.querySelectorAll('*')].flatMap((el) => {
      const s = getComputedStyle(el);
      return [s.color, s.backgroundColor, s.borderTopColor, s.backgroundImage];
    }));
    const { strict: a } = assert;
    const bad = [...new Set(colors.flatMap((c) => c.match(/rgba?\([^)]+\)/g) || []))].filter(isPurple);
    a.deepEqual(bad, [], `purple in view ${view}`);
    const hrefs = await page.locator('a').evaluateAll((els) => els.map((e) => e.getAttribute('href') || ''));
    a.ok(!hrefs.some((h) => /blog/i.test(h)), `blog link in ${view}`);
  }
  await page.close();
});

test('a new contact is saved and survives a reload', async () => {
  const page = await newStudioPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${server.url}/studio.html#contactos`);
  await page.getByRole('button', { name: /Nuevo contacto/ }).click();
  await page.fill('#contactForm input[name="name"]', 'Prueba Persistencia');
  await page.locator('#contactForm .modalfoot button:not([type="button"])').click();
  await page.getByText('Prueba Persistencia').first().waitFor();
  await page.reload();
  await page.getByText('Prueba Persistencia').first().waitFor();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('56go-demo-v1')).contacts.some((c) => c.name === 'Prueba Persistencia'));
  assert.equal(stored, true);
  await page.close();
});

test('old bookmarks to studio sections still open the right view', async () => {
  const page = await newStudioPage();
  await page.goto(`${server.url}/studio.html#calendario`);
  await page.waitForFunction(() => /Calendario/.test(document.querySelector('#crumb').textContent));
  await page.close();
});

test('without a session the studio sends the person to sign in and never shows the app', async () => {
  const page = await newStudioPage({}, { signedIn: false });
  let appShown = false;
  await page.exposeFunction('reportShown', () => { appShown = true; });
  await page.addInitScript(() => {
    new MutationObserver(() => { if (document.body && !document.body.hasAttribute('data-locked')) window.reportShown(); })
      .observe(document.documentElement, { attributes: true, subtree: true, childList: true });
  });
  await page.goto(`${server.url}/studio.html#contactos`);
  await page.waitForURL(/\/cuenta\/entrar\.html\?destino=/);
  assert.equal(new URL(page.url()).searchParams.get('destino'), '/studio.html#contactos');
  assert.equal(appShown, false);
  await page.close();
});

test('a suspended account cannot open the studio', async () => {
  const page = await newStudioPage({}, { profiles: [] });
  await page.goto(`${server.url}/studio.html`);
  await page.waitForURL(/\/cuenta\/entrar\.html\?motivo=suspendida/);
  await page.close();
});

test('with a session the studio opens and links back to the account', async () => {
  const page = await newStudioPage();
  await page.goto(`${server.url}/studio.html`);
  await page.locator('#view h1, #view h2').first().waitFor();
  assert.ok(await page.locator('#view').isVisible());
  assert.equal(await page.locator('a[href="cuenta/"]').count() >= 1, true);
  await page.close();
});

test('the studio stays hidden while the account check is pending and if scripts fail', async () => {
  const page = await browser.newPage();
  await page.route('**/js/studio/guard.js', (r) => r.abort());
  await page.goto(`${server.url}/studio.html`);
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#view').isVisible(), false);
  assert.ok(await page.getByText('Entra a tu cuenta para usar el estudio').isVisible());
  await page.close();
});

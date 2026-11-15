const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');
const { mockSupabase, seedSession, makeSession } = require('./helpers/supabase-mock.cjs');

const ME = '11111111-1111-4111-8111-111111111111';
const customer = { id: ME, full_name: 'Ana', email: 'ana@test.invalid', role: 'cliente', active: true, onboarded_at: '2026-01-01T00:00:00Z' };
// The studio needs a signed-in account: open pages with one unless a test says otherwise.
async function newStudioPage(options = {}, { signedIn = true, profiles = [customer], ...mockOpts } = {}) {
  const page = await browser.newPage(options);
  page.mock = await mockSupabase(page, { profiles, ...mockOpts });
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

test('studio loads without errors or network fonts, and no longer calls itself a demo', async () => {
  const page = await newStudioPage({ viewport: { width: 1280, height: 800 } });
  const errors = []; const external = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(server.url) && !/\.supabase\.co\//.test(r.url()) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
  await page.goto(`${server.url}/studio.html`);
  await page.locator('#view h1, #view h2').first().waitFor();
  const text = await page.locator('body').innerText();
  assert.equal(/demostraci[oó]n|demo interactiva|espacio de prueba|datos ficticios|solo en este navegador/i.test(text), false, 'no demo wording');
  assert.ok(text.includes('Guardado en tu cuenta'));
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

const SAVED = { campaigns: [{ id: 'k1', name: 'Campaña de invierno', industry: 'Gastronomía', country: 'CL', goal: 'Vender más', budget: 100000, date: '', channels: ['Instagram'], title: 'Sopa del día', copy: 'Ven a probarla.', cta: 'Reserva', status: 'Borrador' }],
  contacts: [{ id: 'p1', name: 'Luis Vera', email: 'luis@test.invalid', phone: '', company: 'Vera Ltda.', stage: 'Nuevo', source: 'Evento', consent: false }] };
const VIEWS = ['inicio', 'campanas', 'tendencias', 'contenido', 'calendario', 'contactos', 'tradicional', 'conexiones'];

async function addContact(page, name) {
  await page.goto(`${server.url}/studio.html#contactos`);
  await page.getByRole('button', { name: /Nuevo contacto/ }).click();
  await page.fill('#contactForm input[name="name"]', name);
  await page.locator('#contactForm .modalfoot button:not([type="button"])').click();
  await page.getByText(name).first().waitFor();
}

test('a new account starts empty, with no sample data, and every view works', async () => {
  const page = await newStudioPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let text = '';
  for (const view of VIEWS) {
    await page.goto(`${server.url}/studio.html#${view}`);
    await page.locator('#view h1').first().waitFor();
    text += await page.locator('body').innerText();
  }
  for (const sample of ['Sabores que conectan', 'Ana Torres', 'ejemplo']) assert.equal(text.includes(sample), false, sample);
  assert.deepEqual(errors, []);
  assert.equal(page.mock.calls.studioSaves.length, 0, 'opening the studio saves nothing');
  await page.close();
});

test('the studio shows what is saved in the account', async () => {
  const page = await newStudioPage({ viewport: { width: 1280, height: 800 } }, { studio: SAVED });
  await page.goto(`${server.url}/studio.html#campanas`);
  await page.getByText('Campaña de invierno').first().waitFor();
  await page.goto(`${server.url}/studio.html#contactos`);
  await page.getByText('Luis Vera').first().waitFor();
  await page.close();
});

test('a new contact is saved to the account and survives a reload', async () => {
  const page = await newStudioPage({ viewport: { width: 1280, height: 800 } }, { studio: SAVED });
  await addContact(page, 'Prueba Persistencia');
  await page.locator('#saveState').getByText('Guardado en tu cuenta').waitFor();
  const saved = page.mock.calls.studioSaves.at(-1);
  assert.equal(saved.user_id, ME);
  assert.deepEqual(saved.data.contacts.map((c) => c.name).sort(), ['Luis Vera', 'Prueba Persistencia']);
  assert.equal(saved.data.campaigns.length, 1);
  await page.reload();
  await page.getByText('Prueba Persistencia').first().waitFor();
  assert.equal(await page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('56go-demo'))), false, 'nothing is kept only in the browser');
  await page.close();
});

test('several quick changes are sent as one save', async () => {
  const page = await newStudioPage({ viewport: { width: 1280, height: 800 } });
  await addContact(page, 'Uno');
  await page.getByRole('button', { name: /Nuevo contacto/ }).click();
  await page.fill('#contactForm input[name="name"]', 'Dos');
  await page.locator('#contactForm .modalfoot button:not([type="button"])').click();
  await page.locator('#saveState').getByText('Guardado en tu cuenta').waitFor();
  assert.deepEqual(page.mock.calls.studioSaves.at(-1).data.contacts.map((c) => c.name).sort(), ['Dos', 'Uno']);
  assert.ok(page.mock.calls.studioSaves.length <= 2);
  await page.close();
});

test('a failed save says so, keeps the work on screen, and saves on retry', async () => {
  const page = await newStudioPage({ viewport: { width: 1280, height: 800 } }, { studioFail: 'save', studioFailTimes: 1 });
  await addContact(page, 'No se pierde');
  await page.locator('#saveState').getByText('No se pudo guardar').waitFor();
  assert.ok(await page.getByText('No se pierde').first().isVisible());
  await page.locator('#saveState button').click();
  await page.locator('#saveState').getByText('Guardado en tu cuenta').waitFor();
  assert.equal(page.mock.state.studio.contacts[0].name, 'No se pierde');
  await page.close();
});

test('running out of space explains what to do', async () => {
  const page = await newStudioPage({ viewport: { width: 1280, height: 800 } }, { studioFail: 'size' });
  await addContact(page, 'Grande');
  await page.locator('#saveState').getByText('No queda espacio').waitFor();
  await page.close();
});

test('if the saved data cannot be loaded, the studio stays closed and never overwrites it', async () => {
  const page = await newStudioPage({ viewport: { width: 1280, height: 800 } }, { studio: SAVED, studioFail: 'load' });
  await page.goto(`${server.url}/studio.html`);
  // The Supabase client retries a dropped request for about 7 s before giving up.
  await page.getByText('No pudimos cargar tus datos').waitFor({ timeout: 12000 });
  assert.equal(await page.locator('#view').isVisible(), false);
  assert.ok(await page.getByRole('button', { name: 'Reintentar' }).isVisible());
  await page.waitForTimeout(900);
  assert.equal(page.mock.calls.studioSaves.length, 0);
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

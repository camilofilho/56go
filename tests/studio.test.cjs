const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');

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
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = []; const external = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(server.url) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
  await page.goto(`${server.url}/studio.html`);
  await page.locator('#view h1, #view h2').first().waitFor();
  assert.match(await page.locator('body').innerText(), /Demostración: los datos se guardan solo en este navegador/);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  assert.equal(await page.locator('aside img[src$="assets/icon.svg"]').count(), 1);
  await page.close();
});

test('no purple in any studio view and no blog links', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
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
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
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
  const page = await browser.newPage();
  await page.goto(`${server.url}/studio.html#calendario`);
  await page.waitForFunction(() => /Calendario/.test(document.querySelector('#crumb').textContent));
  await page.close();
});

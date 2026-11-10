const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

async function open(viewport = { width: 1280, height: 800 }) {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${server.url}/index.html`);
  await page.locator('[data-tool]').first().waitFor();
  page.errors = errors;
  return page;
}

test('normalize lowercases and strips accents', async () => {
  const { normalize } = await import('../site/js/text.js');
  assert.equal(normalize('Gestión'), 'gestion');
  assert.equal(normalize('  VENTAS '), 'ventas');
});

test('lists nine tools and filters by category', async () => {
  const page = await open();
  assert.equal(await page.locator('[data-tool]').count(), 9);
  await page.click('[data-filter="Ventas"]');
  const cats = await page.locator('[data-tool]').evaluateAll((els) => els.map((e) => e.dataset.category));
  assert.ok(cats.length >= 1);
  assert.ok(cats.every((c) => c === 'Ventas'));
  assert.equal(await page.locator('[data-filter="Ventas"]').getAttribute('aria-pressed'), 'true');
  await page.close();
});

test('search ignores accents and case, and shows an empty state', async () => {
  const page = await open();
  await page.fill('#tool-search', 'gestion');
  assert.ok(await page.locator('[data-tool]').count() >= 1);
  await page.fill('#tool-search', 'VENTAS');
  assert.ok(await page.locator('[data-tool]').count() >= 1);
  await page.fill('#tool-search', 'zzzz');
  assert.equal(await page.locator('[data-tool]').count(), 0);
  assert.match(await page.locator('#tool-grid').innerText(), /No encontramos herramientas con esa búsqueda/);
  await page.close();
});

test('tool card opens its detail in a floating window', async () => {
  const page = await open();
  await page.click('[data-tool="cotizador"]');
  const text = await page.locator('dialog[open]').innerText();
  assert.match(text, /Cotizador en PDF/);
  assert.match(text, /Exportación de una cotización en PDF/);
  assert.match(text, /Todavía no se puede activar ni comprar/);
  await page.close();
});

test('route opens its syllabus in a floating window', async () => {
  const page = await open();
  await page.locator('[data-route]').first().click();
  const text = await page.locator('dialog[open]').innerText();
  assert.match(text, /Correo, nube y contraseñas seguras/);
  assert.match(text, /Aún no hay videos, matrícula ni certificados/);
  await page.close();
});

test('access tiers explain themselves in a floating window', async () => {
  const page = await open();
  await page.locator('[data-modal="#info-acceso"]').first().click();
  assert.match(await page.locator('dialog[open]').innerText(), /registro/i);
  await page.close();
});

test('blog is hidden and the footer links to the admin panel', async () => {
  const page = await open();
  const hrefs = await page.locator('a').evaluateAll((els) => els.map((e) => e.getAttribute('href') || ''));
  assert.ok(!hrefs.some((h) => /blog/i.test(h)), 'no blog links');
  assert.doesNotMatch(await page.locator('body').innerText(), /Administrar blog/);
  assert.equal(await page.locator('footer a[href="admin/"]').count(), 1);
  await page.close();
});

test('has all seven sections and the real logo', async () => {
  const page = await open();
  for (const id of ['inicio', 'caminos', 'herramientas', 'educacion', 'informacion', 'acceso', 'cierre']) {
    assert.equal(await page.locator(`#${id}`).count(), 1, id);
  }
  assert.equal(await page.locator('header img[src$="assets/icon.svg"]').count(), 1);
  for (const host of ['bcentral.cl', 'sii.cl', 'sercotec.cl', 'corfo.cl', 'chileatiende.gob.cl']) {
    assert.ok(await page.locator(`#informacion a[href*="${host}"]`).count() >= 1, host);
  }
  await page.close();
});

test('no purple from the old site and no page errors', async () => {
  const page = await open();
  const purple = await page.evaluate(() => [...document.querySelectorAll('*')].filter((el) => {
    const s = getComputedStyle(el);
    return [s.color, s.backgroundColor, s.borderTopColor].includes('rgb(103, 80, 217)');
  }).length);
  assert.equal(purple, 0);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('no horizontal overflow on a phone', async () => {
  const page = await open({ width: 390, height: 800 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390);
  await page.click('[data-nav-toggle]');
  assert.ok(await page.locator('header nav a').first().isVisible());
  await page.close();
});

test('an invitation or recovery link that lands on the home page is sent to the password page', async () => {
  for (const hash of ['#access_token=abc&refresh_token=def&type=invite', '#error=access_denied&error_code=otp_expired']) {
    const page = await browser.newPage();
    await page.route('https://*.supabase.co/**', (r) => r.abort());
    await page.goto(`${server.url}/index.html${hash}`);
    await page.waitForURL(/\/cuenta\/restablecer\.html/);
    assert.equal(new URL(page.url()).hash, hash);
    await page.close();
  }
});

test('an ordinary section link on the home page is not redirected', async () => {
  const page = await open();
  await page.goto(`${server.url}/index.html#herramientas`);
  await page.waitForTimeout(300);
  assert.match(page.url(), /index\.html#herramientas$/);
  await page.close();
});

test('with JavaScript off, navigation, tools, routes and sources are still on the page', async () => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${server.url}/index.html`);
  assert.equal(await page.locator('#tool-grid [data-tool]').count(), 9);
  assert.equal(await page.locator('#route-grid [data-route]').count(), 3);
  assert.ok(await page.locator('#source-grid a[href^="https://"]').count() >= 5);
  assert.equal(await page.locator('header[data-site-header] nav a[href*="#"]').count(), 4);
  assert.equal(await page.locator('footer[data-site-footer] a[href="admin/"]').count(), 1);
  assert.ok(await page.getByText('Cotizador en PDF').isVisible());
  await ctx.close();
});

test('the static copy inside index.html matches the catalog data', async () => {
  const { prerender } = await import('../scripts/prerender.mjs');
  const fs = require('node:fs');
  const current = fs.readFileSync(require('node:path').join(__dirname, '../site/index.html'), 'utf8');
  assert.equal(await prerender(current), current, 'run `npm run prerender` after changing catalog-data.js or layout.js');
});

test('a confirmation or Google return that lands on the home page goes to the account page', async () => {
  const page = await browser.newPage();
  await page.route('https://*.supabase.co/**', (r) => r.abort());
  const hash = '#access_token=abc&refresh_token=def&type=signup';
  await page.goto(`${server.url}/index.html${hash}`);
  await page.waitForURL(/\/cuenta\/index\.html/);
  assert.equal(new URL(page.url()).hash, hash);
  await page.close();
});

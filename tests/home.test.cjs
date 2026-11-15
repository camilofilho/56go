const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');
const { seedSession, makeSession } = require('./helpers/supabase-mock.cjs');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

async function open(viewport = { width: 1280, height: 800 }) {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${server.url}/index.html`);
  await page.locator('[data-course]').first().waitFor();
  page.errors = errors;
  return page;
}

test('normalize lowercases and strips accents', async () => {
  const { normalize } = await import('../site/js/text.js');
  assert.equal(normalize('Gestión'), 'gestion');
  assert.equal(normalize('  VENTAS '), 'ventas');
});

test('blog is hidden and the footer links to the admin panel', async () => {
  const page = await open();
  const hrefs = await page.locator('a').evaluateAll((els) => els.map((e) => e.getAttribute('href') || ''));
  assert.ok(!hrefs.some((h) => /blog/i.test(h)), 'no blog links');
  assert.doesNotMatch(await page.locator('body').innerText(), /Administrar blog/);
  assert.equal(await page.locator('footer a[href="admin/"]').count(), 1);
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
  await page.goto(`${server.url}/index.html#cursos`);
  await page.waitForTimeout(300);
  assert.match(page.url(), /index\.html#cursos$/);
  await page.close();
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
  const visited = [];
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) visited.push(f.url()); });
  const hash = '#access_token=abc&refresh_token=def&type=signup';
  await page.goto(`${server.url}/index.html${hash}`);
  await page.waitForFunction(() => location.pathname.startsWith('/cuenta/'));
  assert.ok(visited.includes(`${server.url}/cuenta/index.html${hash}`), visited.join(' | '));
  await page.close();
});

test('the header offers «Entrar» to visitors and «Mi cuenta» to signed-in people', async () => {
  let page = await open();
  let link = page.locator('header [data-account-link]');
  assert.equal((await link.innerText()).trim(), 'Entrar');
  assert.equal(await link.getAttribute('href'), 'cuenta/entrar.html');
  await page.close();
  page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await seedSession(page, makeSession());
  await page.goto(`${server.url}/index.html`);
  link = page.locator('header [data-account-link]');
  await page.waitForFunction(() => document.querySelector('header [data-account-link]')?.textContent.trim() === 'Mi cuenta');
  assert.equal(await link.getAttribute('href'), 'cuenta/');
  await page.close();
});

test('the home page does not load the Supabase client', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const loaded = [];
  page.on('request', (r) => loaded.push(r.url()));
  await page.goto(`${server.url}/index.html`);
  await page.locator('[data-course]').first().waitFor();
  assert.equal(loaded.some((u) => /vendor\/supabase\.js|supabase\.co/.test(u)), false);
  await page.close();
});

test('the privacy policy is a labelled draft, kept out of search engines, and is linked from the footer', async () => {
  const page = await browser.newPage();
  await page.goto(`${server.url}/privacidad.html`);
  assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex');
  assert.ok(await page.getByText('Borrador').first().isVisible());
  const text = await page.locator('main').innerText();
  for (const expected of ['contacto@mi56go.cl', 'Supabase', 'Google', 'eliminar']) assert.ok(text.includes(expected), expected);
  await page.goto(`${server.url}/index.html`);
  assert.equal(await page.locator('footer a[href="privacidad.html"]').count(), 1);
  await page.close();
});

const SECTIONS = ['inicio', 'estudio', 'cursos', 'informacion', 'miembros', 'nosotros'];
const COURSES = [
  'Introducción a la administración de empresas para PyMES', 'Marketing para PyMES', 'Contabilidad para PyMES',
  'Ventas para PyMES', 'Atención al cliente para PyMES', 'Efecto WOW para PyMES', 'Recursos humanos para PyMES', 'IA para PyMES',
];

test('has its six sections, a trail stop for each, and the real logo', async () => {
  const page = await open();
  for (const id of SECTIONS) assert.equal(await page.locator(`main #${id}[data-section]`).count(), 1, id);
  assert.equal(await page.locator('main [data-section]').count(), SECTIONS.length);
  assert.deepEqual(await page.locator('[data-trail]').evaluateAll((els) => els.map((e) => e.dataset.trail)), SECTIONS);
  assert.equal(await page.locator('header img[src$="assets/icon.svg"]').count(), 1);
  assert.deepEqual(await page.locator('header nav a[href^="index.html#"]').evaluateAll((els) => els.map((e) => e.getAttribute('href'))),
    ['index.html#estudio', 'index.html#cursos', 'index.html#informacion', 'index.html#miembros', 'index.html#nosotros']);
  await page.close();
});

test('sections Camilo asked to remove are gone, and nothing points to them', async () => {
  const page = await open();
  for (const id of ['caminos', 'educacion', 'herramientas', 'acceso', 'cierre', 'tool-grid', 'route-grid']) assert.equal(await page.locator(`#${id}`).count(), 0, id);
  const text = await page.locator('main').innerText();
  for (const gone of ['¿Qué quieres hacer hoy?', 'Aprende a tu ritmo', 'Cotizador en PDF', 'Tu próxima idea merece empezar']) assert.equal(text.includes(gone), false, gone);
  const dead = await page.locator('a[href^="#"], a[href^="index.html#"]').evaluateAll((els) => els
    .map((e) => e.getAttribute('href').split('#')[1]).filter((id) => id && !document.getElementById(id)));
  assert.deepEqual(dead, []);
  await page.close();
});

test('the courses section lists the eight online courses, each marked as coming soon', async () => {
  const page = await open();
  const cards = page.locator('#course-grid [data-course]');
  assert.deepEqual(await cards.locator('h3').allInnerTexts(), COURSES);
  assert.equal(await cards.locator('.tag--soon').count(), 8);
  await page.close();
});

test('a course opens its detail in a floating window, without offering to buy or enrol', async () => {
  const page = await open();
  await page.locator('#course-grid [data-course]').nth(1).click();
  const dialog = page.locator('dialog[open]');
  await dialog.getByRole('heading', { name: 'Marketing para PyMES' }).waitFor();
  assert.ok(await dialog.locator('ul li').count() >= 3);
  assert.ok((await dialog.innerText()).includes('en preparación'));
  assert.equal(await dialog.locator('a[href*="registro"], a[href*="pago"], button:has-text("Comprar")').count(), 0);
  assert.equal(await dialog.locator('a[href="#miembros"]').count(), 1);
  await page.close();
});

test('the studio shows its offer: free for 7 days, then $2.480, and says charging is not active yet', async () => {
  const page = await open();
  const text = await page.locator('#estudio').innerText();
  assert.ok(text.includes('7 días'), '7 días');
  assert.ok(text.includes('$2.480'), '$2.480');
  assert.ok(text.includes('El cobro aún no está activo'));
  assert.ok(text.includes('se guardan en tu cuenta'));
  const whole = await page.locator('body').innerText();
  assert.equal(/demostraci[oó]n|solo en tu navegador|ficticios/i.test(whole), false, 'the site no longer calls the studio a demo');
  await page.close();
});

test('a visitor who starts the studio trial is invited to create a free account', async () => {
  const page = await open();
  await page.locator('#estudio [data-studio-cta]').click();
  const dialog = page.locator('dialog[open]');
  assert.equal(await dialog.getByRole('link', { name: 'Continuar con Google' }).getAttribute('href'), 'cuenta/registro.html?google=1&destino=%2Fstudio.html');
  assert.equal(await dialog.getByRole('link', { name: 'Registrarme con mi correo' }).getAttribute('href'), 'cuenta/registro.html?destino=%2Fstudio.html');
  assert.equal(await dialog.getByRole('link', { name: 'Ya tengo cuenta' }).getAttribute('href'), 'cuenta/entrar.html?destino=%2Fstudio.html');
  assert.match(page.url(), /index\.html$/);
  await page.close();
});

test('a signed-in person goes straight to the studio', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await seedSession(page, makeSession());
  await page.goto(`${server.url}/index.html`);
  const cta = page.locator('#estudio [data-studio-cta]');
  await page.waitForFunction(() => document.querySelector('#estudio [data-studio-cta]')?.textContent.trim() === 'Abrir el estudio');
  assert.equal(await cta.getAttribute('href'), 'studio.html');
  await cta.click();
  await page.waitForURL(/studio\.html/);
  await page.close();
});

test('official information stands out and includes customs for importing and exporting', async () => {
  const page = await open();
  const cards = page.locator('#source-grid .source');
  assert.ok(await cards.count() >= 5);
  const customs = cards.filter({ hasText: 'aduanas' });
  assert.equal(await customs.count(), 1);
  for (const host of ['aduana.cl', 'prochile.gob.cl']) assert.ok(await customs.locator(`a[href*="${host}"]`).count() >= 1, host);
  for (const host of ['bcentral.cl', 'sii.cl', 'sercotec.cl', 'corfo.cl', 'chileatiende.gob.cl']) assert.ok(await page.locator(`#informacion a[href*="${host}"]`).count() >= 1, host);
  assert.equal(await page.locator('#source-grid a:not(.btn)').count(), 0, 'every source link is a button');
  const size = await cards.first().locator('h3').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  assert.ok(size >= 22, `source titles are ${size}px`);
  await page.close();
});

test('the members area offers a free start and the courses plan at $9.870 a month, which cannot be bought yet', async () => {
  const page = await open();
  const plans = page.locator('#miembros .plan');
  assert.equal(await plans.count(), 2);
  const free = plans.nth(0); const paid = plans.nth(1);
  assert.ok((await free.innerText()).includes('Gratis'));
  assert.equal(await free.locator('a[href="cuenta/registro.html"]').count(), 1);
  const paidText = await paid.innerText();
  for (const expected of ['$9.870', 'al mes', 'Cancelas cuando quieras', 'Próximamente']) assert.ok(paidText.includes(expected), expected);
  assert.equal(await paid.locator('a, button').count(), 0, 'no way to pay is offered before payments exist');
  await page.close();
});

test('a signed-in person sees «Ir a mi cuenta» on the free plan', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await seedSession(page, makeSession());
  await page.goto(`${server.url}/index.html`);
  await page.waitForFunction(() => document.querySelector('#miembros .plan a')?.textContent.trim() === 'Ir a mi cuenta');
  assert.equal(await page.locator('#miembros .plan a').first().getAttribute('href'), 'cuenta/');
  await page.close();
});

test('the last section says who 56GO is and its vision of growing with entrepreneurs', async () => {
  const page = await open();
  const text = await page.locator('#nosotros').innerText();
  for (const expected of ['QUIÉNES SOMOS', 'visión', 'crece']) assert.ok(text.toLowerCase().includes(expected.toLowerCase()), expected);
  assert.equal(await page.locator('#nosotros a[href="cuenta/registro.html"]').count(), 1);
  await page.close();
});

test('with JavaScript off, navigation, courses, sources and plans are still on the page', async () => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${server.url}/index.html`);
  assert.equal(await page.locator('#course-grid [data-course]').count(), 8);
  assert.ok(await page.locator('#source-grid a[href^="https://"]').count() >= 7);
  assert.equal(await page.locator('header[data-site-header] nav a[href*="#"]').count(), 5);
  assert.equal(await page.locator('footer[data-site-footer] a[href="admin/"]').count(), 1);
  assert.ok(await page.getByText('Contabilidad para PyMES').isVisible());
  assert.equal(await page.locator('#estudio [data-studio-cta]').getAttribute('href'), 'cuenta/registro.html?destino=%2Fstudio.html');
  assert.equal(await page.locator('#miembros .plan').count(), 2);
  await ctx.close();
});


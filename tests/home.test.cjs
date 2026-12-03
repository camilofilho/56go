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
  for (const expected of ['mi56go@gmail.com', 'Supabase', 'Google', 'eliminar']) assert.ok(text.includes(expected), expected);
  await page.goto(`${server.url}/index.html`);
  assert.equal(await page.locator('footer a[href="privacidad.html"]').count(), 1);
  await page.close();
});

const SECTIONS = ['inicio', 'servicios', 'pantallas', 'herramientas', 'cursos', 'portafolio', 'nosotros'];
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
  assert.deepEqual(await page.locator('header nav a[href^="index.html#"]:not(.btn)').evaluateAll((els) => els.map((e) => e.getAttribute('href'))),
    ['index.html#servicios', 'index.html#pantallas', 'index.html#herramientas', 'index.html#cursos', 'index.html#nosotros']);
  assert.equal(await page.locator('header .site-header__cta').getAttribute('href'), 'index.html#contacto');
  await page.close();
});

test('the three paths from the sketch sit side by side, not in a carousel', async () => {
  const page = await open();
  const paths = page.locator('#pilares .pillar');
  assert.deepEqual(await paths.locator('h3').allInnerTexts(), ['Tu empresa digital', 'Herramientas para vender más', 'Aprende a manejar tu negocio']);
  assert.deepEqual(await paths.evaluateAll((els) => els.map((e) => e.getAttribute('href'))), ['#servicios', '#herramientas', '#cursos']);
  const tops = await paths.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  assert.equal(new Set(tops).size, 1, 'all three on one row on a wide screen');
  await page.close();
});

test('sections that moved or were removed are gone from the home page, and nothing points to them', async () => {
  const page = await open();
  for (const id of ['caminos', 'educacion', 'acceso', 'cierre', 'tool-grid', 'route-grid', 'miembros', 'informacion', 'source-grid']) assert.equal(await page.locator(`#${id}`).count(), 0, id);
  const text = await page.locator('main').innerText();
  for (const gone of ['¿Qué quieres hacer hoy?', 'Aprende a tu ritmo', 'Cotizador en PDF', 'lucrar']) assert.equal(text.includes(gone), false, gone);
  const dead = await page.locator('a[href^="#"], a[href^="index.html#"]').evaluateAll((els) => els
    .map((e) => e.getAttribute('href').split('#')[1]).filter((id) => id && !document.getElementById(id)));
  assert.deepEqual(dead, []);
  await page.close();
});

test('the web plans are shown side by side with their prices and the renewal promise', async () => {
  const page = await open();
  const offers = page.locator('#servicios .offer');
  assert.equal(await offers.count(), 2);
  assert.ok((await offers.nth(0).innerText()).includes('$97.000'));
  assert.ok((await offers.nth(1).innerText()).includes('$197.000'));
  for (const item of ['Dominio propio por 1 año', 'Hosting por 1 año']) assert.ok((await offers.nth(0).innerText()).includes(item), item);
  for (const [i, expected] of [[0, '+ IVA'], [0, 'Total con IVA: $115.430'], [0, '$49.000 + IVA al año'], [0, '$58.310'],
    [1, 'Total con IVA: $234.430'], [1, '$89.000 + IVA al año'], [1, '$105.910']]) assert.ok((await offers.nth(i).innerText()).includes(expected), expected);
  assert.ok((await page.locator('#pantallas').innerText()).includes('IVA incluido'), '128 Pixeles shows tax included');
  assert.ok((await page.locator('#estudio').innerText()).includes('IVA incluido'), 'studio shows tax included');
  assert.ok((await page.locator('#plan-cursos').innerText()).includes('IVA incluido'), 'courses plan shows tax included');
  assert.ok((await page.locator('#servicios').innerText()).includes('2 cambios pequeños al año'));
  const tops = await offers.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  assert.equal(tops[0], tops[1], 'side by side on a wide screen');
  await page.close();
});

test('128 Pixeles is presented as a 56GO product, with its price and the before and after', async () => {
  const page = await open();
  const text = await page.locator('#pantallas').innerText();
  for (const expected of ['128 Pixeles', 'un producto de 56GO', 'Transforma tu tele en un punto de publicidad', '$3.590', 'pendrive', 'proveedores']) {
    assert.ok(text.toLowerCase().includes(expected.toLowerCase()), expected);
  }
  assert.equal(await page.locator('#pantallas [data-hotspot]').count(), 3);
  assert.ok(await page.locator('#pantallas [data-tv-slide].is-on').isVisible());
  await page.close();
});

test('contact buttons write to 56GO with the topic already filled in', async () => {
  const page = await open();
  const links = page.locator('[data-contact]');
  assert.ok(await links.count() >= 5);
  const hrefs = await links.evaluateAll((els) => els.map((e) => e.getAttribute('href')));
  for (const href of hrefs) assert.match(href, /^(mailto:mi56go@gmail\.com\?|https:\/\/wa\.me\/)/, href);
  const plan = await page.locator('#servicios .offer--accent [data-contact]').getAttribute('href');
  assert.ok(decodeURIComponent(plan).includes('$197.000'), plan);
  await page.close();
});

test('the courses section lists the eight online courses, each marked as coming soon, and the plan price', async () => {
  const page = await open();
  const cards = page.locator('#course-grid [data-course]');
  assert.deepEqual(await cards.locator('h3').allInnerTexts(), COURSES);
  assert.equal(await cards.locator('.tag--soon').count(), 8);
  const plan = await page.locator('#plan-cursos').innerText();
  for (const expected of ['$11.790', 'al mes', 'Cancelas cuando quieras']) assert.ok(plan.includes(expected), expected);
  assert.equal(await page.locator('#plan-cursos a, #plan-cursos button').count(), 0, 'no way to pay before payments exist');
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
  assert.equal(await dialog.locator('a[href="#plan-cursos"]').count(), 1);
  await page.close();
});

test('the studio shows its offer: free for 7 days without a card, then $4.590 a month, and says charging is not active yet', async () => {
  const page = await open();
  const text = await page.locator('#estudio').innerText();
  for (const expected of ['7 días', '$4.590', 'al mes', 'No pedimos tarjeta', 'El cobro aún no está activo']) assert.ok(text.includes(expected), expected);
  const whole = await page.locator('body').innerText();
  assert.equal(whole.includes('$2.480'), false, 'the old price is gone');
  assert.equal(/demostraci[oó]n|solo en tu navegador/i.test(whole), false, 'the site no longer calls the studio a demo');
  await page.close();
});

test('the CRM is offered as a freemium tool that is not available yet', async () => {
  const page = await open();
  const crm = page.locator('#herramientas .toolcard').filter({ hasText: 'CRM 56GO' });
  const text = await crm.innerText();
  for (const expected of ['Próximamente', 'Gratis', 'Pro']) assert.ok(text.includes(expected), expected);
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

test('a signed-in person goes straight to the studio and to their account', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await seedSession(page, makeSession());
  await page.goto(`${server.url}/index.html`);
  await page.waitForFunction(() => document.querySelector('[data-free-plan-cta]')?.textContent.trim() === 'Ir a mi cuenta');
  assert.equal(await page.locator('[data-free-plan-cta]').getAttribute('href'), 'cuenta/');
  const cta = page.locator('#estudio [data-studio-cta]');
  assert.equal((await cta.innerText()).trim(), 'Abrir el estudio');
  await cta.click();
  await page.waitForURL(/studio\.html/);
  await page.close();
});

test('official information lives on its own page, linked from the footer, and includes customs', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(`${server.url}/index.html`);
  assert.equal(await page.locator('footer a[href="recursos.html"]').count(), 1);
  await page.goto(`${server.url}/recursos.html`);
  const cards = page.locator('#source-grid .source');
  assert.ok(await cards.count() >= 5);
  const customs = cards.filter({ hasText: 'aduanas' });
  for (const host of ['aduana.cl', 'prochile.gob.cl']) assert.ok(await customs.locator(`a[href*="${host}"]`).count() >= 1, host);
  for (const host of ['bcentral.cl', 'sii.cl', 'sercotec.cl', 'corfo.cl', 'chileatiende.gob.cl']) assert.ok(await page.locator(`#informacion a[href*="${host}"]`).count() >= 1, host);
  assert.equal(await page.locator('#source-grid a:not(.btn)').count(), 0, 'every source link is a button');
  await page.close();
});

test('the static copy inside recursos.html matches the catalog data', async () => {
  const { prerenderResources } = await import('../scripts/prerender.mjs');
  const fs = require('node:fs');
  const current = fs.readFileSync(require('node:path').join(__dirname, '../site/recursos.html'), 'utf8');
  assert.equal(await prerenderResources(current), current, 'run `npm run prerender`');
});

test('who we are speaks of Los Ángeles and growing with the people who start businesses', async () => {
  const page = await open();
  const text = await page.locator('#nosotros').innerText();
  for (const expected of ['QUIÉNES SOMOS', 'Los Ángeles', 'crecer']) assert.ok(text.toLowerCase().includes(expected.toLowerCase()), expected);
  await page.close();
});

test('a missing stock photo leaves a clean frame instead of a broken image', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.route('**/assets/img/**', (r) => r.fulfill({ status: 404, body: '' }));
  await page.goto(`${server.url}/index.html`);
  await page.locator('#pilares').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelectorAll('.photo--empty').length >= 3);
  await page.close();
});

test('with reduced motion the TV shows its first ad and every hotspot, without moving', async () => {
  const page = await open();
  await page.locator('#pantallas').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('[data-tv]')?.dataset.tvState === 'ready');
  for (const spot of await page.locator('[data-hotspot]').all()) assert.ok(await spot.isVisible());
  await page.waitForTimeout(400);
  assert.equal(await page.locator('[data-tv]').getAttribute('data-tv-slide'), null, 'the ads do not rotate');
  await page.close();
});

test('with motion on, the TV rotates its ads and prices count up to their real value', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${server.url}/index.html`);
  await page.locator('#pantallas [data-tv]').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('[data-tv]')?.dataset.tvSlide === '1', null, { timeout: 8000 });
  await page.locator('#servicios .offer').first().scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('[data-count="97000"]')?.textContent === '$97.000', null, { timeout: 5000 });
  assert.equal(await page.locator('#servicios .pin').count(), 2);
  await page.close();
});

test('with JavaScript off, navigation, paths, plans, courses and contact are still on the page', async () => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${server.url}/index.html`);
  assert.equal(await page.locator('#course-grid [data-course]').count(), 8);
  assert.equal(await page.locator('header[data-site-header] nav a[href*="#"]:not(.btn)').count(), 5);
  assert.equal(await page.locator('footer[data-site-footer] a[href="admin/"]').count(), 1);
  assert.ok(await page.getByText('Contabilidad para PyMES').isVisible());
  assert.ok(await page.getByText('$97.000').first().isVisible());
  assert.equal(await page.locator('#estudio [data-studio-cta]').getAttribute('href'), 'cuenta/registro.html?destino=%2Fstudio.html');
  assert.equal(await page.locator('#contacto a[href^="mailto:mi56go@gmail.com"]').count() >= 1, true);
  await ctx.close();
  const ctx2 = await browser.newContext({ javaScriptEnabled: false });
  const res = await ctx2.newPage();
  await res.goto(`${server.url}/recursos.html`);
  assert.ok(await res.locator('#source-grid a[href^="https://"]').count() >= 7);
  await ctx2.close();
});

test('every public page has a floating WhatsApp button', async () => {
  for (const path of ['/index.html', '/privacidad.html', '/recursos.html', '/propuesta.html']) {
    const page = await browser.newPage();
    await page.route('https://*.supabase.co/**', (r) => r.abort());
    await page.goto(`${server.url}${path}`);
    const wa = page.locator('[data-wa-float]');
    await wa.waitFor();
    assert.match(await wa.getAttribute('href'), /^https:\/\/wa\.me\/56933339154\?text=/, path);
    assert.equal(await wa.getAttribute('aria-label'), 'Escríbenos por WhatsApp');
    await page.close();
  }
});

test('home shows portfolio highlights linking to the full portfolio page', async () => {
  const page = await open();
  assert.equal(await page.locator('#portafolio .work').count(), 4);
  assert.equal(await page.locator('#portafolio a[href="portafolio.html"]').count(), 1);
  assert.equal(await page.locator('header nav a[href="portafolio.html"]').count(), 1);
  assert.doesNotMatch(await page.locator('#contacto').innerText(), /@gmail/);
  assert.equal(await page.locator('#redes').isVisible(), true);
  assert.equal(await page.locator('#redes a[href="https://www.instagram.com/56go_chile/"]').count(), 1);
  assert.equal(await page.locator('#redes a[href="https://www.youtube.com/@mi56go"]').count(), 1);
  await page.close();
});

test('portfolio page lists every web and product, with a link or a demo request', async () => {
  const page = await browser.newPage();
  await page.route('https://*.supabase.co/**', (r) => r.abort());
  await page.goto(`${server.url}/portafolio.html`);
  const webs = await page.locator('#portfolio-webs .work h3').allInnerTexts();
  assert.deepEqual(webs, ['128 Pixeles', 'LEDIA', 'Publicidad en Pantallas LED', 'Awura', 'Páginas para servicios puntuales']);
  const products = await page.locator('#portfolio-products .work h3').allInnerTexts();
  assert.deepEqual(products, ['128 Pixeles Signage', 'Marcador para canchas', 'CRM administrable', 'Estudio de campañas 56GO', 'Buscador de Mercado Público', 'Juego de amor: Mi Plan Contigo']);
  for (const card of await page.locator('.work').all()) {
    const links = await card.locator('a').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
    assert.ok(links.length >= 1);
    for (const href of links) assert.ok(/^https:\/\/|^index\.html#/.test(href), href);
  }
  assert.equal(await page.locator('.work__sites a').count(), 2);
  assert.match(await page.locator('.work--score a.btn').getAttribute('href'), /^https:\/\/wa\.me\//);
  await page.close();
});

test('social band renders only the networks that have a link', async () => {
  const { socialCards } = await import('../site/js/portfolio-cards.js');
  assert.equal(socialCards({ instagram: { handle: '', url: '' }, youtube: { url: '' } }), '');
  const html = socialCards({ instagram: { handle: 'mi56go', url: 'https://instagram.com/mi56go' }, youtube: { name: '56GO', url: 'https://youtube.com/@56go' } });
  assert.match(html, /@mi56go/);
  assert.match(html, /youtube\.com\/@56go/);
});

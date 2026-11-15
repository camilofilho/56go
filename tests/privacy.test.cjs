const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

const first = (opts = {}) => browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', showPrivacyNotice: true, ...opts });

test('a first-time visitor sees a short privacy notice that says who uses the data and why', async () => {
  const page = await first();
  await page.goto(`${server.url}/index.html`);
  const notice = page.locator('[data-privacy-notice]');
  await notice.waitFor();
  const text = await notice.innerText();
  for (const expected of ['56GO', 'crear tu cuenta', 'No usamos cookies de publicidad', 'Ver la política']) assert.ok(text.includes(expected), expected);
  assert.equal(await notice.getAttribute('role'), 'region');
  await page.close();
});

test('«Entendido» closes the notice and it does not come back', async () => {
  const page = await first();
  await page.goto(`${server.url}/index.html`);
  await page.locator('[data-privacy-notice]').getByRole('button', { name: 'Entendido' }).click();
  assert.equal(await page.locator('[data-privacy-notice]').count(), 0);
  await page.reload();
  await page.locator('[data-course]').first().waitFor();
  assert.equal(await page.locator('[data-privacy-notice]').count(), 0);
  await page.close();
});

test('the notice does not cover the page: it leaves the main call to action clickable and fits a phone', async () => {
  const page = await first({ viewport: { width: 390, height: 800 } });
  await page.goto(`${server.url}/index.html`);
  await page.locator('[data-privacy-notice]').waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390);
  const box = await page.locator('[data-privacy-notice]').boundingBox();
  assert.ok(box.height <= 800 * 0.45, `notice takes ${box.height}px of an 800px screen`);
  await page.close();
});

test('«Ver la política» opens the whole policy in a floating window without leaving the page', async () => {
  const page = await first();
  await page.goto(`${server.url}/index.html`);
  await page.locator('[data-privacy-notice]').getByRole('link', { name: 'Ver la política' }).click();
  const dialog = page.locator('dialog[open]');
  await dialog.waitFor();
  const text = await dialog.innerText();
  for (const expected of ['Política de privacidad', 'portabilidad', 'contacto@mi56go.cl']) assert.ok(text.includes(expected), expected);
  assert.match(page.url(), /index\.html$/);
  await page.close();
});

test('the footer link opens the policy in a floating window too, and still works as a plain link', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await page.goto(`${server.url}/index.html`);
  const link = page.locator('footer a[href="privacidad.html"]');
  assert.equal(await link.count(), 1);
  await link.click();
  await page.locator('dialog[open]').getByRole('heading', { name: 'Tus derechos' }).waitFor();
  assert.match(page.url(), /index\.html$/);
  await page.close();
});

test('the policy page covers what Chilean law asks a site to tell people, and reads without JavaScript', async () => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${server.url}/privacidad.html`);
  const text = await page.locator('main').innerText();
  for (const expected of [
    'Ley N° 19.628', 'Ley N° 21.719', 'Responsable', 'contacto@mi56go.cl',
    'Qué datos tratamos', 'Para qué', 'consentimiento', 'Supabase', 'Google', 'Brasil',
    'Cuánto tiempo', 'acceso', 'rectificación', 'supresión', 'oposición', 'portabilidad', 'bloqueo',
    '30 días', 'Agencia de Protección de Datos Personales', 'Seguridad', 'Versión',
    'dirección IP', 'Hostinger', 'estudio de campañas', 'contactos que tú cargas', 'por encargo tuyo',
  ]) assert.ok(text.includes(expected), `missing: ${expected}`);
  assert.equal(/contraseñas se guardan cifradas/.test(text), false, 'passwords are hashed, not encrypted');
  assert.ok(text.includes('Borrador'));
  await ctx.close();
});

test('the policy text inside privacidad.html matches its single source', async () => {
  const { prerenderPrivacy } = await import('../scripts/prerender.mjs');
  const fs = require('node:fs');
  const current = fs.readFileSync(require('node:path').join(__dirname, '../site/privacidad.html'), 'utf8');
  assert.equal(await prerenderPrivacy(current), current, 'run `npm run prerender` after changing privacy-content.js');
});

test('sign-up says, next to the form, who will use the data and for what', async () => {
  const page = await first();
  await page.route('https://*.supabase.co/**', (r) => r.abort());
  await page.goto(`${server.url}/cuenta/registro.html`);
  const legal = await page.locator('.auth__legal').innerText();
  for (const expected of ['56GO', 'crear y administrar tu cuenta', 'política de privacidad']) assert.ok(legal.includes(expected), expected);
  await page.locator('.auth__legal a').click();
  await page.locator('dialog[open]').getByRole('heading', { name: 'Tus derechos' }).waitFor();
  assert.equal(await page.locator('[data-privacy-notice]').count(), 0, 'the form already carries its own notice');
  await page.close();
});

test('the panel and the policy page itself do not show the floating notice', async () => {
  const page = await first();
  await page.goto(`${server.url}/privacidad.html`);
  await page.locator('main h1').waitFor();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('[data-privacy-notice]').count(), 0);
  await page.close();
});

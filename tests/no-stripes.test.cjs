const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');
const { mockSupabase, seedSession, makeSession } = require('./helpers/supabase-mock.cjs');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

const ME = '11111111-1111-4111-8111-111111111111';
const admin = { id: ME, full_name: 'Camilo', email: 'c@test.invalid', role: 'admin', active: true, onboarded_at: '2026-01-01T00:00:00Z' };

// Slanted shapes are drawn with a polygon clip. None may remain, in elements or their ::before/::after.
const slanted = () => [...document.querySelectorAll('*')].flatMap((el) => [null, '::before', '::after']
  .filter((pseudo) => /polygon/.test(getComputedStyle(el, pseudo).clipPath))
  .map((pseudo) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}${pseudo || ''}`));

for (const [name, path, signedIn] of [
  ['home page', '/index.html', false], ['privacy policy', '/privacidad.html', false],
  ['customer sign-in', '/cuenta/entrar.html', false], ['sign-up', '/cuenta/registro.html', false], ['password page', '/cuenta/restablecer.html', false],
  ['team sign-in', '/admin/login.html', false], ['account page', '/cuenta/index.html', true], ['panel', '/admin/index.html', true], ['studio', '/studio.html', true],
]) {
  test(`no diagonal stripes or slanted shapes on the ${name}`, async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    await mockSupabase(page, { profiles: [admin] });
    if (signedIn) await seedSession(page, makeSession(ME, 'c@test.invalid'));
    await page.goto(`${server.url}${path}`);
    await page.waitForTimeout(700);
    assert.deepEqual([...new Set(await page.evaluate(slanted))], []);
    await page.close();
  });
}

test('the +56 GO band shows the brand icon instead of a two-colour slash', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(`${server.url}/index.html`);
  assert.equal(await page.locator('.band img[src$="assets/icon.svg"]').count(), 1);
  assert.equal(await page.locator('.band__slash').count(), 0);
  await page.close();
});

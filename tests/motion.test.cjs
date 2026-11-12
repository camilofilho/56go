const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

async function open({ viewport = { width: 1280, height: 800 }, reducedMotion = 'no-preference', blockMotion = false } = {}) {
  const page = await browser.newPage({ viewport, reducedMotion });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (blockMotion) await page.route('**/js/vendor/motion.js', (r) => r.abort());
  await page.goto(`${server.url}/index.html`);
  await page.waitForFunction(() => document.documentElement.dataset.motion !== undefined);
  page.errors = errors;
  return page;
}
const opacities = (page) => page.locator('[data-reveal]').evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));

test('reduced motion: everything visible, particles off, path fully drawn', async () => {
  const page = await open({ reducedMotion: 'reduce' });
  assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'off');
  assert.ok((await opacities(page)).every((o) => o === '1'));
  assert.equal(await page.locator('[data-particles]').getAttribute('data-particles-state'), 'off');
  assert.equal(await page.locator('[data-scroll-path]').getAttribute('data-progress'), '1');
  await page.close();
});

test('Motion fails to load: every section still readable, no page errors', async () => {
  const page = await open({ blockMotion: true });
  assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'off');
  assert.ok((await opacities(page)).every((o) => o === '1'));
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('motion on: elements below the fold start hidden and reveal when scrolled to', async () => {
  const page = await open();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'on');
  const target = page.locator('#miembros [data-reveal]').first();
  assert.equal(await target.evaluate((e) => getComputedStyle(e).opacity), '0');
  await target.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#miembros [data-reveal]')).opacity === '1');
  await page.close();
});

test('scroll path is drawn as the page scrolls', async () => {
  const page = await open();
  const start = Number(await page.locator('[data-scroll-path]').getAttribute('data-progress'));
  assert.ok(start < 0.1, `starts near zero, got ${start}`);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForFunction(() => Number(document.querySelector('[data-scroll-path]').dataset.progress) >= 0.95);
  await page.close();
});

test('particles pause when the hero leaves the screen', async () => {
  const page = await open();
  await page.waitForFunction(() => document.querySelector('[data-particles]').dataset.particlesState === 'on');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForFunction(() => document.querySelector('[data-particles]').dataset.particlesState === 'paused');
  await page.close();
});

test('fewer particles on a phone', async () => {
  const desk = await open();
  const mob = await open({ viewport: { width: 390, height: 800 } });
  const d = Number(await desk.locator('[data-particles]').getAttribute('data-particles-count'));
  const m = Number(await mob.locator('[data-particles]').getAttribute('data-particles-count'));
  assert.ok(d > 0 && m > 0);
  assert.ok(m <= d / 2, `mobile ${m} vs desktop ${d}`);
  await desk.close(); await mob.close();
});

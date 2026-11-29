const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

async function open({ reducedMotion = 'reduce', viewport = { width: 1280, height: 800 }, clock = false } = {}) {
  const page = await browser.newPage({ viewport, reducedMotion });
  if (clock) await page.clock.install();
  await page.goto(`${server.url}/index.html`);
  await page.locator('[data-slider][data-ready]').waitFor();
  return page;
}
const current = (page) => page.locator('[data-slider] [data-slide][aria-current="true"]').getAttribute('data-slide');

test('the hero no longer has the diagonal colour stripes', async () => {
  const page = await open();
  assert.equal(await page.locator('#inicio .hero__stripe').count(), 0);
  const slanted = await page.locator('#inicio .hero__art, #inicio .hero__art *').evaluateAll((els) => els
    .filter((el) => [null, '::before', '::after'].some((pseudo) => /polygon/.test(getComputedStyle(el, pseudo).clipPath))).length);
  assert.equal(slanted, 0, 'no slanted shapes in the hero artwork');
  await page.close();
});

test('the hero shows a labelled slider with three slides, each one a link', async () => {
  const page = await open();
  const slider = page.locator('#inicio [data-slider]');
  assert.equal(await slider.getAttribute('role'), 'region');
  assert.equal(await slider.getAttribute('aria-roledescription'), 'carrusel');
  assert.ok(await slider.getAttribute('aria-label'));
  const slides = slider.locator('[data-slide]');
  assert.equal(await slides.count(), 3);
  assert.deepEqual(await slides.locator('a').evaluateAll((els) => els.map((e) => e.getAttribute('href'))), ['#servicios', '#pantallas', '#herramientas']);
  assert.equal(await current(page), '0');
  await page.close();
});

test('next, previous and the dots move between slides', async () => {
  const page = await open();
  const slider = page.locator('[data-slider]');
  await slider.getByRole('button', { name: 'Siguiente' }).click();
  await page.waitForFunction(() => document.querySelector('[data-slide][aria-current="true"]')?.dataset.slide === '1');
  assert.equal(await slider.locator('[data-dot]').nth(1).getAttribute('aria-current'), 'true');
  await slider.getByRole('button', { name: 'Anterior' }).click();
  await page.waitForFunction(() => document.querySelector('[data-slide][aria-current="true"]')?.dataset.slide === '0');
  await slider.locator('[data-dot]').nth(2).click();
  await page.waitForFunction(() => document.querySelector('[data-slide][aria-current="true"]')?.dataset.slide === '2');
  await slider.getByRole('button', { name: 'Siguiente' }).click();
  await page.waitForFunction(() => document.querySelector('[data-slide][aria-current="true"]')?.dataset.slide === '0');
  await page.close();
});

test('only the slide on screen can be reached with the keyboard', async () => {
  const page = await open();
  const reachable = await page.locator('[data-slide] a').evaluateAll((els) => els.map((e) => e.tabIndex));
  assert.deepEqual(reachable, [0, -1, -1]);
  await page.close();
});

test('the slider advances by itself, and waits while the pointer or focus is on it', async () => {
  const page = await open({ reducedMotion: 'no-preference', clock: true });
  assert.equal(await current(page), '0');
  await page.clock.fastForward(6500);
  await page.waitForFunction(() => document.querySelector('[data-slide][aria-current="true"]')?.dataset.slide === '1');
  await page.locator('[data-slider]').hover();
  await page.clock.fastForward(20000);
  assert.equal(await current(page), '1');
  await page.close();
});

test('with reduced motion the slider never moves by itself', async () => {
  const page = await open({ reducedMotion: 'reduce', clock: true });
  await page.clock.fastForward(30000);
  assert.equal(await current(page), '0');
  await page.close();
});

test('without JavaScript every slide is still on the page', async () => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${server.url}/index.html`);
  assert.equal(await page.locator('#inicio [data-slide] a').count(), 3);
  assert.ok(await page.locator('#inicio [data-slide]').first().isVisible());
  await ctx.close();
});

test('the slider fits a phone without sideways scrolling of the page', async () => {
  const page = await open({ viewport: { width: 390, height: 800 } });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390);
  const box = await page.locator('[data-slider]').boundingBox();
  assert.ok(box.width <= 390);
  await page.close();
});

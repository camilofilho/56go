const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

async function open(viewport = { width: 1280, height: 800 }) {
  const page = await browser.newPage({ viewport });
  await page.goto(`${server.url}/_styleguide.html`);
  return page;
}

test('trigger opens a dialog with the template content and title', async () => {
  const page = await open();
  await page.click('#open-demo');
  const dialog = page.locator('dialog[open]');
  await dialog.waitFor();
  assert.match(await dialog.innerText(), /Contenido de ejemplo de la ventana flotante/);
  assert.match(await dialog.locator('h2').innerText(), /Cotizador/);
  await page.close();
});

test('Escape closes the dialog and returns focus to the trigger', async () => {
  const page = await open();
  await page.click('#open-demo');
  await page.locator('dialog[open]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});
  assert.equal(await page.locator('dialog[open]').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'open-demo');
  await page.close();
});

test('clicking the backdrop closes it, clicking inside does not', async () => {
  const page = await open();
  await page.click('#open-demo');
  await page.locator('dialog[open]').waitFor();
  await page.click('dialog[open] p');
  assert.equal(await page.locator('dialog[open]').count(), 1);
  await page.mouse.click(5, 5);
  assert.equal(await page.locator('dialog[open]').count(), 0);
  await page.close();
});

test('close button is labelled Cerrar and closes', async () => {
  const page = await open();
  await page.click('#open-demo');
  await page.getByRole('button', { name: 'Cerrar' }).click();
  assert.equal(await page.locator('dialog[open]').count(), 0);
  await page.close();
});

test('layout: centered on desktop, bottom sheet on mobile', async () => {
  const desk = await open();
  await desk.click('#open-demo');
  await desk.waitForTimeout(400);
  const d = await desk.locator('dialog[open]').boundingBox();
  assert.ok(Math.abs((d.y + d.height / 2) - 400) <= 2, `centered, got ${d.y + d.height / 2}`);
  await desk.close();
  const mob = await open({ width: 390, height: 800 });
  await mob.click('#open-demo');
  await mob.waitForTimeout(400);
  const m = await mob.locator('dialog[open]').boundingBox();
  assert.ok(Math.abs(m.y + m.height - 800) <= 1, `sheet bottom, got ${m.y + m.height}`);
  assert.ok(Math.abs(m.width - 390) <= 1);
  await mob.close();
});

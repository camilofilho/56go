const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

const OK = { status: 'ok', title: 'Propuesta de prueba', client: 'Cliente X', body_html: '<h2>Lo que entrega 56GO</h2><p>Texto secreto</p>', expires_at: new Date(Date.now() + 9 * 864e5).toISOString() };

async function openPage(answer, query = '') {
  const page = await browser.newPage();
  const calls = [];
  await page.route('https://*.supabase.co/**', (route) => {
    const req = route.request();
    if (req.url().includes('/rest/v1/rpc/open_proposal')) {
      calls.push(req.postDataJSON());
      const body = typeof answer === 'function' ? answer(req.postDataJSON()) : answer;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([body]) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await page.goto(`${server.url}/propuesta.html${query}`);
  return { page, calls };
}

test('the page ships no proposal text and is kept out of search engines', async () => {
  const fs = require('node:fs');
  const html = fs.readFileSync(require('node:path').join(__dirname, '..', 'site', 'propuesta.html'), 'utf8');
  assert.match(html, /noindex/);
  assert.doesNotMatch(html, /3\.110\.000|Ecosistema LA/);
});

test('a valid code opens the proposal with a watermark', async () => {
  const { page, calls } = await openPage(OK);
  assert.equal(await page.locator('[data-doc]').isHidden(), true);
  await page.fill('#code', '7t3p8-feypb');
  await page.click('[data-gate-submit]');
  await page.locator('[data-doc]:not([hidden])').waitFor();
  assert.deepEqual(calls, [{ p_code: '7t3p8-feypb' }]);
  assert.equal(await page.textContent('[data-title]'), 'Propuesta de prueba');
  assert.match(await page.textContent('[data-body]'), /Texto secreto/);
  assert.equal(await page.getAttribute('[data-mark]', 'data-label'), 'CONFIDENCIAL · CLIENTE X · 7T3P8-FEYPB');
  assert.match(await page.$eval('[data-mark]', (el) => el.style.backgroundImage), /svg/);
  assert.equal(await page.locator('[data-gate]').isHidden(), true);
  assert.equal(await page.$eval('.proposal-doc', (el) => getComputedStyle(el).userSelect), 'none');
  const copyBlocked = await page.$eval('[data-body] p', (el) => {
    const ev = new Event('copy', { bubbles: true, cancelable: true });
    el.dispatchEvent(ev); return ev.defaultPrevented;
  });
  assert.equal(copyBlocked, true);
  // Reload in the same tab keeps it open; Salir closes it.
  await page.reload();
  await page.locator('[data-doc]:not([hidden])').waitFor();
  await page.click('[data-exit]');
  assert.equal(await page.locator('[data-doc]').isHidden(), true);
  assert.equal(await page.textContent('[data-body]'), '');
  await page.close();
});

test('expired and wrong codes show a clear message and no text', async () => {
  for (const [status, text] of [['expired', /venció/], ['invalid', /no es válido/], ['limited', /Demasiados intentos/]]) {
    const { page } = await openPage({ status, title: null, client: null, body_html: null, expires_at: null });
    await page.fill('#code', 'AAAAA-BBBBB');
    await page.click('[data-gate-submit]');
    await page.locator('[data-code-field].field--error').waitFor();
    assert.match(await page.textContent('[data-code-error]'), text);
    assert.equal(await page.locator('[data-doc]').isHidden(), true);
    await page.close();
  }
});

test('a code in the link opens the proposal and is removed from the address bar', async () => {
  const { page, calls } = await openPage(OK, '?codigo=7T3P8FEYPB');
  await page.locator('[data-doc]:not([hidden])').waitFor();
  assert.deepEqual(calls, [{ p_code: '7T3P8FEYPB' }]);
  assert.equal(new URL(page.url()).search, '');
  await page.close();
});

test('printing hides the proposal', async () => {
  const { page } = await openPage(OK);
  await page.fill('#code', 'x1234567');
  await page.click('[data-gate-submit]');
  await page.locator('[data-doc]:not([hidden])').waitFor();
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.$eval('[data-body]', (el) => getComputedStyle(el).visibility), 'hidden');
  assert.equal(await page.$eval('.proposal-print', (el) => getComputedStyle(el).visibility), 'visible');
  await page.close();
});

test('the gate offers WhatsApp, not email, and the mockup pages exist', async () => {
  const fs = require('node:fs'); const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'site', 'propuesta.html'), 'utf8');
  assert.doesNotMatch(html, /mailto:|@gmail/);
  const body = fs.readFileSync(path.join(__dirname, '..', 'content', 'propuesta-ecosistema-la.html'), 'utf8');
  assert.doesNotMatch(body, /@gmail/);
  assert.match(body, /href="maqueta\/ecosistema-la\/"/);
  for (const f of ['index', 'pantallas/inicio', 'pantallas/movil', 'pantallas/cuenta', 'pantallas/credencial', 'pantallas/verificar']) {
    const p = path.join(__dirname, '..', 'site', 'maqueta', 'ecosistema-la', `${f}.html`);
    const t = fs.readFileSync(p, 'utf8');
    assert.match(t, /noindex/, f);
    assert.doesNotMatch(t, /_blob|support\.js/, f);
  }
});

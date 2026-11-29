const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { startServer, launchBrowser } = require('./helpers/server.cjs');

let server, browser, out, version;
test.before(async () => {
  const { buildPackage } = await import('../scripts/package.mjs');
  out = fs.mkdtempSync(path.join(os.tmpdir(), '56go-dist-'));
  version = await buildPackage(out, 'test123');
  server = await startServer(out);
  browser = await launchBrowser();
});
test.after(async () => { await browser.close(); await server.close(); fs.rmSync(out, { recursive: true, force: true }); });

test('the packaged site asks for every own stylesheet and script with the version stamp', async () => {
  assert.equal(version, 'test123');
  for (const pagePath of ['/index.html', '/cuenta/registro.html', '/privacidad.html', '/propuesta.html']) {
    const page = await browser.newPage({ reducedMotion: 'no-preference' });
    await page.route('https://*.supabase.co/**', (r) => r.abort());
    const errors = []; const unstamped = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      const url = new URL(r.url());
      if (url.origin === new URL(server.url).origin && /\.(css|js)$/.test(url.pathname) && url.searchParams.get('v') !== 'test123') unstamped.push(url.pathname);
    });
    await page.goto(`${server.url}${pagePath}`);
    await page.waitForTimeout(900);
    assert.deepEqual(unstamped, [], pagePath);
    assert.deepEqual(errors, [], pagePath);
    await page.close();
  }
});

test('the packaged home page works: slider, courses and floating windows', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(`${server.url}/index.html`);
  await page.locator('[data-slider][data-ready]').waitFor();
  assert.equal(await page.locator('#course-grid [data-course]').count(), 8);
  await page.locator('#course-grid [data-course]').first().click();
  await page.locator('dialog[open]').waitFor();
  await page.close();
});

test('the package leaves the working copy untouched and skips the style guide', async () => {
  assert.equal(fs.existsSync(path.join(out, '_styleguide.html')), false);
  assert.equal(/\?v=/.test(fs.readFileSync(path.join(__dirname, '../site/index.html'), 'utf8')), false);
  assert.ok(fs.readFileSync(path.join(out, '.htaccess'), 'utf8').includes('no-cache'));
  const azure = JSON.parse(fs.readFileSync(path.join(out, 'staticwebapp.config.json'), 'utf8'));
  assert.equal(azure.routes.find((r) => r.route === '/*.html').headers['Cache-Control'], 'no-cache', 'Azure also re-checks pages');
});

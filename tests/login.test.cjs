const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');
const { mockSupabase, seedSession, makeSession } = require('./helpers/supabase-mock.cjs');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

const ME = '11111111-1111-4111-8111-111111111111';
const activeProfile = { id: ME, full_name: 'Persona', role: 'editor', active: true };

async function openLogin(opts, query = '') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const mock = await mockSupabase(page, opts);
  await page.goto(`${server.url}/admin/login.html${query}`);
  await page.locator('#login-form').waitFor();
  return { page, mock };
}
async function submit(page, email = 'persona@test.invalid', password = 'secreta123') {
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('#login-submit');
}

test('wrong password and unknown email show the same message', async () => {
  const { page } = await openLogin({ login: 'bad' });
  await submit(page);
  await page.getByText('Correo o contraseña incorrectos').waitFor();
  await submit(page, 'nadie@test.invalid', 'x');
  await page.getByText('Correo o contraseña incorrectos').waitFor();
  await page.close();
});

test('success with an active profile goes to the requested admin page', async () => {
  const { page } = await openLogin({ profiles: [activeProfile] }, '?destino=%2Fadmin%2F');
  await submit(page);
  await page.waitForURL(`${server.url}/admin/`);
  await page.close();
});

test('a destination outside the admin folder is ignored', async () => {
  const { page } = await openLogin({ profiles: [activeProfile] }, '?destino=https%3A%2F%2Fevil.example%2F');
  await submit(page);
  await page.waitForURL(`${server.url}/admin/`);
  await page.close();
});

test('inactive account is signed out again and told so', async () => {
  const { page, mock } = await openLogin({ profiles: [] });
  await submit(page);
  await page.getByText(/Tu cuenta está suspendida/).waitFor();
  assert.ok(mock.calls.logout >= 1, 'signed out');
  assert.match(page.url(), /login\.html/);
  await page.close();
});

test('network failure shows a retry message and re-enables the button', async () => {
  const { page } = await openLogin({ login: 'abort' });
  await submit(page);
  await page.getByText('No pudimos conectar. Inténtalo de nuevo').waitFor({ timeout: 15000 });
  assert.equal(await page.locator('#login-submit').isDisabled(), false);
  await page.close();
});

test('double submit sends one request and disables the button meanwhile', async () => {
  const { page, mock } = await openLogin({ login: 'bad', loginDelay: 500 });
  await page.fill('#email', 'persona@test.invalid');
  await page.fill('#password', 'secreta123');
  await page.evaluate(() => { const f = document.querySelector('#login-form'); f.requestSubmit(); f.requestSubmit(); });
  assert.equal(await page.locator('#login-submit').isDisabled(), true);
  await page.getByText('Correo o contraseña incorrectos').waitFor();
  assert.equal(mock.calls.token, 1);
  await page.close();
});

test('password recovery always answers the same way', async () => {
  const { page, mock } = await openLogin({});
  await page.click('#forgot');
  await page.locator('dialog[open] #recover-email').fill('quien-sea@test.invalid');
  await page.locator('dialog[open] button[type="submit"]').click();
  await page.getByText('Si el correo está registrado, te enviamos un enlace').waitFor();
  assert.equal(mock.calls.recover, 1);
  await page.close();
});

test('reset page: mismatched passwords send nothing', async () => {
  const page = await browser.newPage();
  const mock = await mockSupabase(page, {});
  await seedSession(page, makeSession());
  await page.goto(`${server.url}/cuenta/restablecer.html`);
  await page.locator('#reset-form').waitFor();
  await page.fill('#new-password', 'nuevaclave123');
  await page.fill('#repeat-password', 'otraclave123');
  await page.click('#reset-submit');
  await page.getByText('Las contraseñas no coinciden').waitFor();
  assert.equal(mock.calls.userUpdate, 0);
  await page.close();
});

test('reset page: matching passwords update and confirm', async () => {
  const page = await browser.newPage();
  const mock = await mockSupabase(page, {});
  await seedSession(page, makeSession());
  await page.goto(`${server.url}/cuenta/restablecer.html`);
  await page.fill('#new-password', 'nuevaclave123');
  await page.fill('#repeat-password', 'nuevaclave123');
  await page.click('#reset-submit');
  await page.getByText('Tu contraseña fue actualizada').waitFor();
  assert.equal(mock.calls.userUpdate, 1);
  await page.close();
});

test('reset page: without a recovery session the link is reported as expired', async () => {
  const page = await browser.newPage();
  await mockSupabase(page, {});
  await page.goto(`${server.url}/cuenta/restablecer.html`);
  await page.getByText('El enlace venció').waitFor();
  assert.equal(await page.locator('#reset-form').isVisible(), false);
  assert.equal(await page.locator('a[href="entrar.html"]').count() >= 1, true);
  await page.close();
});

test('the decorative stripes do not run behind the side headline', async () => {
  const { page } = await openLogin({});
  const gap = await page.evaluate(() => {
    const side = document.querySelector('.auth__side');
    const before = getComputedStyle(side, '::before');
    const stripeLeft = side.clientWidth - parseFloat(before.right) - parseFloat(before.width);
    const range = document.createRange();
    range.selectNodeContents(side.querySelector('h1'));
    const textRight = range.getBoundingClientRect().right - side.getBoundingClientRect().left;
    return stripeLeft - textRight;
  });
  assert.ok(gap >= 0, `stripe starts ${-gap}px inside the headline`);
  await page.close();
});

test('a connection failure right after a correct password asks to retry, not "account disabled"', async () => {
  const { page, mock } = await openLogin({ login: 'ok', profilesAbort: true });
  await submit(page);
  // The Supabase client retries a dropped request three times (about 7 s) before giving up.
  await page.getByText('No pudimos conectar').waitFor({ timeout: 12000 });
  assert.equal(await page.getByText('Tu cuenta está suspendida').count(), 0);
  assert.ok(mock.calls.logout >= 1, 'the half-open session is closed');
  assert.equal(await page.locator('#login-submit').isDisabled(), false);
  await page.close();
});

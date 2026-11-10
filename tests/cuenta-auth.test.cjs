const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launchBrowser } = require('./helpers/server.cjs');
const { mockSupabase, seedSession, makeSession } = require('./helpers/supabase-mock.cjs');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launchBrowser(); });
test.after(async () => { await browser.close(); await server.close(); });

const ME = '11111111-1111-4111-8111-111111111111';
const cliente = { id: ME, full_name: 'Ana', email: 'ana@test.invalid', role: 'cliente', active: true, onboarded_at: '2026-01-01T00:00:00Z' };

async function open(path, opts = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const mock = await mockSupabase(page, opts);
  await page.goto(`${server.url}${path}`);
  return { page, mock };
}
async function fillSignup(page, { name = 'Ana Pérez', email = 'ana@test.invalid', password = 'secreta123' } = {}) {
  await page.fill('#name', name); await page.fill('#email', email); await page.fill('#password', password);
  await page.click('#signup-submit');
}

test('sign-up sends the name and confirms by email', async () => {
  const { page, mock } = await open('/cuenta/registro.html?destino=%2Fstudio.html');
  await fillSignup(page);
  await page.getByText('Te enviamos un correo para confirmar tu cuenta').waitFor();
  assert.equal(mock.calls.signup.length, 1);
  assert.equal(mock.calls.signup[0].email, 'ana@test.invalid');
  assert.equal(mock.calls.signup[0].data.full_name, 'Ana Pérez');
  await page.close();
});

test('sign-up answers the same way for an address that already has an account', async () => {
  const { page } = await open('/cuenta/registro.html', { signup: 'existing' });
  await fillSignup(page);
  await page.getByText('Te enviamos un correo para confirmar tu cuenta').waitFor();
  await page.close();
});

test('sign-up refuses a short password without calling the server', async () => {
  const { page, mock } = await open('/cuenta/registro.html');
  await fillSignup(page, { password: 'corta' });
  await page.getByText('al menos 8 caracteres').first().waitFor();
  assert.equal(mock.calls.signup.length, 0);
  await page.close();
});

test('sign-up explains the email limit and lets the person retry', async () => {
  const { page } = await open('/cuenta/registro.html', { signup: 'rate' });
  await fillSignup(page);
  await page.getByText('Enviamos demasiados correos en poco tiempo').waitFor();
  assert.equal(await page.locator('#signup-submit').isDisabled(), false);
  await page.close();
});

test('sign-up links to the privacy policy and to sign-in', async () => {
  const { page } = await open('/cuenta/registro.html?destino=%2Fstudio.html');
  assert.equal(await page.locator('a[href$="privacidad.html"]').count() >= 1, true);
  assert.match(await page.locator('a[href*="entrar.html"]').first().getAttribute('href'), /destino=%2Fstudio\.html/);
  await page.close();
});

test('Continue with Google starts the Google flow and comes back to the account page', async () => {
  for (const path of ['/cuenta/registro.html?destino=%2Fstudio.html', '/cuenta/entrar.html?destino=%2Fstudio.html']) {
    const { page, mock } = await open(path);
    await page.click('[data-google]');
    await page.locator('#google').waitFor();
    const url = mock.calls.authorize[0];
    assert.equal(url.searchParams.get('provider'), 'google');
    const back = new URL(url.searchParams.get('redirect_to'));
    assert.equal(back.origin, new URL(server.url).origin);
    assert.equal(back.pathname, '/cuenta/index.html');
    assert.equal(back.searchParams.get('destino'), '/studio.html');
    await page.close();
  }
});

test('registro.html?google=1 starts the Google flow by itself', async () => {
  const { page, mock } = await open('/cuenta/registro.html?google=1&destino=%2Fstudio.html');
  await page.locator('#google').waitFor();
  assert.equal(mock.calls.authorize.length, 1);
  await page.close();
});

test('customer sign-in goes to the requested page, or to the account page', async () => {
  let { page } = await open('/cuenta/entrar.html?destino=%2Fstudio.html', { profiles: [cliente] });
  await page.fill('#email', 'ana@test.invalid'); await page.fill('#password', 'secreta123'); await page.click('#login-submit');
  await page.waitForURL(/\/studio\.html$/);
  await page.close();
  ({ page } = await open('/cuenta/entrar.html?destino=https%3A%2F%2Fevil.test%2F', { profiles: [cliente] }));
  await page.fill('#email', 'ana@test.invalid'); await page.fill('#password', 'secreta123'); await page.click('#login-submit');
  await page.waitForURL(/\/cuenta\/(index\.html)?$/);
  await page.close();
});

test('an unconfirmed email is told so and can ask for the message again', async () => {
  const { page, mock } = await open('/cuenta/entrar.html', { login: 'unconfirmed' });
  await page.fill('#email', 'ana@test.invalid'); await page.fill('#password', 'secreta123'); await page.click('#login-submit');
  await page.getByText('Confirma tu correo para entrar').waitFor();
  assert.equal(await page.getByText('Correo o contraseña incorrectos').count(), 0);
  await page.click('#resend');
  await page.getByText('Te enviamos el correo otra vez').waitFor();
  assert.equal(mock.calls.resend, 1);
  await page.close();
});

test('a suspended account is signed out and told so', async () => {
  const { page, mock } = await open('/cuenta/entrar.html', { profiles: [] });
  await page.fill('#email', 'ana@test.invalid'); await page.fill('#password', 'secreta123'); await page.click('#login-submit');
  await page.getByText('Tu cuenta está suspendida').waitFor();
  assert.ok(mock.calls.logout >= 1);
  await page.close();
});

test('the old password page address forwards to the shared one, keeping the link data', async () => {
  const { page } = await open('/admin/restablecer.html#access_token=abc&type=recovery');
  await page.waitForURL(/\/cuenta\/restablecer\.html#access_token=abc&type=recovery$/);
  await page.close();
});

test('password recovery from the customer sign-in asks to return to the shared page', async () => {
  const { page, mock } = await open('/cuenta/entrar.html');
  let redirect = null;
  page.on('request', (r) => { if (r.url().includes('/auth/v1/recover')) redirect = new URL(r.url()).searchParams.get('redirect_to'); });
  await page.click('#forgot');
  await page.fill('#recover-email', 'ana@test.invalid');
  await page.locator('dialog button[type="submit"]').click();
  await page.getByText('Si el correo está registrado').waitFor();
  assert.equal(mock.calls.recover, 1);
  assert.match(redirect, /\/cuenta\/restablecer\.html$/);
  await page.close();
});

test('the team sign-in tells a customer the account has no panel access, without signing out', async () => {
  const { page, mock } = await open('/admin/login.html', { profiles: [cliente] });
  await page.fill('#email', 'ana@test.invalid'); await page.fill('#password', 'secreta123'); await page.click('#login-submit');
  await page.getByText('Esta cuenta no tiene acceso al panel').waitFor();
  assert.equal(await page.locator('#login-error a[href="../cuenta/"]').count(), 1);
  assert.equal(mock.calls.logout, 0);
  await page.close();
});

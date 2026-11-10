// Usage: node tests/helpers/shot.cjs <path> <out.png> [width] [height] [full]
const { startServer, launchBrowser } = require('./server.cjs');
(async () => {
  const [, , p, out, w = '1280', h = '800', full = 'full'] = process.argv;
  const server = await startServer(); const browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, reducedMotion: 'reduce' });
  await page.goto(server.url + p); await page.waitForTimeout(700);
  await page.screenshot({ path: out, fullPage: full === 'full' });
  await browser.close(); await server.close();
})();

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');

const ROOT = path.join(__dirname, '..', '..', 'site');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' };

function startServer(root = ROOT) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(root, p);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }),
  })));
}

async function launchBrowser() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox'] });
  const newPage = browser.newPage.bind(browser);
  // Tests start as a returning visitor who already dismissed the privacy notice, so the floating
  // card never sits over what a test clicks. Pass { showPrivacyNotice: true } to see it.
  browser.newPage = async (opts = {}) => {
    const { showPrivacyNotice, ...rest } = opts;
    const p = await newPage(rest);
    p.setDefaultTimeout(4000);
    if (!showPrivacyNotice) await p.addInitScript(() => { try { localStorage.setItem('56go-privacy-seen', 'any'); } catch {} });
    return p;
  };
  return browser;
}

module.exports = { startServer, launchBrowser, ROOT };

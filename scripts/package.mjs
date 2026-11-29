// Builds the folder to upload: a copy of site/ where every page asks for its own stylesheets and
// scripts with a version stamp (?v=...). A browser that kept old files therefore fetches the new
// ones as soon as the page itself is new, instead of mixing new pages with old styles.
// Run: npm run package   → writes dist/
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const SITE = fileURLToPath(new URL('../site', import.meta.url));

const HTACCESS = `# Pages are always checked for a newer copy; their styles and scripts carry a version stamp.
<IfModule mod_headers.c>
  <FilesMatch "\\.html$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
</IfModule>
DirectoryIndex index.html
`;

// Azure Static Web Apps reads this file instead of .htaccess.
const AZURE_CONFIG = {
  globalHeaders: { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' },
  routes: [
    { route: '/*.html', headers: { 'Cache-Control': 'no-cache' } },
    { route: '/', headers: { 'Cache-Control': 'no-cache' } },
    { route: '/admin', redirect: '/admin/', statusCode: 301 },
    { route: '/cuenta', redirect: '/cuenta/', statusCode: 301 },
  ],
  responseOverrides: { 404: { rewrite: '/index.html' } },
  mimeTypes: { '.woff2': 'font/woff2', '.svg': 'image/svg+xml' },
};

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full); else yield full;
  }
}

export async function buildPackage(outDir, version = new Date().toISOString().replace(/\D/g, '').slice(0, 12)) {
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  await cp(SITE, outDir, { recursive: true, filter: (src) => path.basename(src) !== '_styleguide.html' });
  for await (const file of walk(outDir)) {
    const inVendor = file.includes(`${path.sep}vendor${path.sep}`);
    if (file.endsWith('.html')) {
      const html = await readFile(file, 'utf8');
      // Own files only: relative addresses ending in .css or .js.
      await writeFile(file, html
        .replace(/\b(href|src)="(?![a-z][a-z0-9+.-]*:|\/\/|#)([^"?#]+\.(?:css|js))"/gi, `$1="$2?v=${version}"`)
        .replace(/'(\.{1,2}\/[^'?]+\.js)'/g, `'$1?v=${version}'`)); // imports inside inline scripts
    } else if (file.endsWith('.js') && !inVendor) {
      const js = await readFile(file, 'utf8');
      // Imports of our own modules, written as './x.js' or '../x.js'.
      await writeFile(file, js.replace(/'(\.{1,2}\/[^'?]+\.js)'/g, `'$1?v=${version}'`));
    }
  }
  await writeFile(path.join(outDir, '.htaccess'), HTACCESS);
  await writeFile(path.join(outDir, 'staticwebapp.config.json'), `${JSON.stringify(AZURE_CONFIG, null, 2)}\n`);
  return version;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = fileURLToPath(new URL('../dist', import.meta.url));
  console.log(`dist/ ready, version ${await buildPackage(out)}`);
}

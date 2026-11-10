// Writes the catalog and navigation into site/index.html as plain HTML, so the home page reads
// without JavaScript. home.js redraws the same markup when it runs. Run: npm run prerender
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { TOOLS, ROUTES, SOURCES, CATEGORIES } from '../site/js/catalog-data.js';
import { filterChips, toolCard, routeCard, sourceCard } from '../site/js/cards.js';
import { headerHtml, footerHtml } from '../site/js/layout.js';
import { policyHtml } from '../site/js/privacy-content.js';

const FILE = fileURLToPath(new URL('../site/index.html', import.meta.url));
const PRIVACY_FILE = fileURLToPath(new URL('../site/privacidad.html', import.meta.url));

function fill(html, openTag, closeTag, inner) {
  const start = html.indexOf(openTag);
  if (start === -1) throw new Error(`index.html is missing ${openTag}`);
  const from = start + openTag.length;
  const to = html.indexOf(closeTag, from);
  return html.slice(0, from) + inner + html.slice(to);
}

export async function prerender(html) {
  let out = html;
  out = fill(out, '<header data-site-header class="site-header">', '</header>', headerHtml());
  out = fill(out, '<div class="chips" id="tool-filters" role="group" aria-label="Filtrar por categoría">', '</div>', filterChips(CATEGORIES));
  out = fill(out, '<div class="grid grid--3" id="tool-grid" aria-live="polite">', '\n      </div><!--/tool-grid-->', TOOLS.map(toolCard).join(''));
  out = fill(out, '<div class="grid grid--3" id="route-grid">', '\n      </div><!--/route-grid-->', ROUTES.map(routeCard).join(''));
  out = fill(out, '<div class="grid grid--4" id="source-grid">', '\n      </div><!--/source-grid-->', SOURCES.map(sourceCard).join(''));
  out = fill(out, '<footer data-site-footer class="site-footer">', '</footer>', footerHtml());
  return out;
}

export async function prerenderPrivacy(html) {
  let out = html;
  out = fill(out, '<header data-site-header class="site-header">', '</header>', headerHtml());
  out = fill(out, '<div data-policy>', '\n  </div><!--/policy-->', policyHtml());
  out = fill(out, '<footer data-site-footer class="site-footer">', '</footer>', footerHtml());
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeFile(PRIVACY_FILE, await prerenderPrivacy(await readFile(PRIVACY_FILE, 'utf8')));
  await writeFile(FILE, await prerender(await readFile(FILE, 'utf8')));
  console.log('index.html and privacidad.html updated');
}

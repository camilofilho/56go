// Writes the catalog and navigation into site/index.html as plain HTML, so the home page reads
// without JavaScript. home.js redraws the same markup when it runs. Run: npm run prerender
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { COURSES, SOURCES, PORTFOLIO, SOCIAL } from '../site/js/catalog-data.js';
import { highlights, portfolioGroup, socialCards } from '../site/js/portfolio-cards.js';
import { courseCard, sourceCard } from '../site/js/cards.js';
import { headerHtml, footerHtml } from '../site/js/layout.js';
import { policyHtml } from '../site/js/privacy-content.js';

const FILE = fileURLToPath(new URL('../site/index.html', import.meta.url));
const PRIVACY_FILE = fileURLToPath(new URL('../site/privacidad.html', import.meta.url));
const PORTFOLIO_FILE = fileURLToPath(new URL('../site/portafolio.html', import.meta.url));
const RESOURCES_FILE = fileURLToPath(new URL('../site/recursos.html', import.meta.url));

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
  out = fill(out, '<div class="grid grid--4" id="course-grid">', '\n      </div><!--/course-grid-->', COURSES.map(courseCard).join(''));
  out = fill(out, '<div class="works works--home" id="portfolio-highlights">', '\n      </div><!--/portfolio-highlights-->', highlights(PORTFOLIO));
  const social = socialCards(SOCIAL);
  out = fill(out, '<div class="socials" id="social-links">', '\n      </div><!--/social-links-->', social);
  out = out.replace(/(<section[^>]*data-social-section)( hidden)?>/, social ? '$1>' : '$1 hidden>');
  out = fill(out, '<footer data-site-footer class="site-footer">', '</footer>', footerHtml());
  return out;
}

export async function prerenderPortfolio(html) {
  let out = html;
  out = fill(out, '<header data-site-header class="site-header">', '</header>', headerHtml());
  out = fill(out, '<div class="works" id="portfolio-webs">', '\n      </div><!--/portfolio-webs-->', portfolioGroup(PORTFOLIO.webs, 'webs'));
  out = fill(out, '<div class="works" id="portfolio-products">', '\n      </div><!--/portfolio-products-->', portfolioGroup(PORTFOLIO.products, 'products'));
  out = fill(out, '<footer data-site-footer class="site-footer">', '</footer>', footerHtml());
  return out;
}

export async function prerenderResources(html) {
  let out = html;
  out = fill(out, '<header data-site-header class="site-header">', '</header>', headerHtml());
  out = fill(out, '<div class="grid grid--3 sources" id="source-grid">', '\n      </div><!--/source-grid-->', SOURCES.map(sourceCard).join(''));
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
  await writeFile(PORTFOLIO_FILE, await prerenderPortfolio(await readFile(PORTFOLIO_FILE, 'utf8')));
  await writeFile(RESOURCES_FILE, await prerenderResources(await readFile(RESOURCES_FILE, 'utf8')));
  await writeFile(FILE, await prerender(await readFile(FILE, 'utf8')));
  console.log('index.html, portafolio.html, recursos.html and privacidad.html updated');
}

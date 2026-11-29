// Shared header and footer for public pages.
import { hasStoredSession } from './access.js';
import { SUPABASE_PROJECT_REF } from './config.js';
import { initPrivacy } from './privacy.js';

const NAV = [
  ['Servicios', 'index.html#servicios'],
  ['Pantallas', 'index.html#pantallas'],
  ['Herramientas', 'index.html#herramientas'],
  ['Cursos', 'index.html#cursos'],
  ['Nosotros', 'index.html#nosotros'],
];

function brand(base) {
  return `<a class="brand" href="${base}index.html" aria-label="56GO, inicio">
    <img src="${base}assets/icon.svg" alt="" width="40" height="36"><span>56GO</span></a>`;
}

export function signedIn() {
  try { return hasStoredSession(window.localStorage, SUPABASE_PROJECT_REF); } catch { return false; }
}

// Pure markup, also written into index.html by scripts/prerender.mjs so the page has navigation without JavaScript.
export function headerHtml(base = '') {
  return `<div class="wrap site-header__in">
      ${brand(base)}
      <button class="nav-toggle" type="button" data-nav-toggle aria-expanded="false" aria-controls="site-nav">
        <span class="sr-only">Menú</span>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
      </button>
      <nav id="site-nav" aria-label="Principal">
        ${NAV.map(([label, href]) => `<a href="${base}${href}">${label}</a>`).join('')}
        <a href="${base}cuenta/entrar.html" data-account-link>Entrar</a>
        <a class="btn btn--primary site-header__cta" href="${base}index.html#contacto">Diagnóstico gratis</a>
      </nav>
    </div>`;
}

export function footerHtml(base = '') {
  return `<div class="wrap site-footer__in">
      <div>${brand(base)}<p>Páginas web, pantallas, herramientas y cursos para pymes. Desde Los Ángeles, Biobío.</p></div>
      <nav aria-label="Pie">${NAV.map(([label, href]) => `<a href="${base}${href}">${label}</a>`).join('')}<a href="${base}recursos.html">Recursos oficiales</a></nav>
      <div class="site-footer__meta">
        <p>128 Pixeles es un producto de 56GO. Fotos de Freepik.</p>
        <a href="${base}privacidad.html">Política de privacidad</a>
        <a href="${base}admin/">Acceso del equipo</a>
      </div>
    </div>`;
}

// base: path from the current page to the site root ('' on root pages, '../' one folder down).
export function renderLayout({ base = '', privacyNotice = true, privacyWindow = true } = {}) {
  if (privacyWindow) initPrivacy({ base, notice: privacyNotice });
  const header = document.querySelector('[data-site-header]');
  if (header) {
    header.classList.add('site-header');
    header.innerHTML = headerHtml(base);
    // Signed-in people get a link to their account. This only reads the browser's stored session;
    // the account page itself checks it properly.
    if (signedIn()) {
      const link = header.querySelector('[data-account-link]');
      link.textContent = 'Mi cuenta';
      link.setAttribute('href', `${base}cuenta/`);
    }
    const toggle = header.querySelector('[data-nav-toggle]');
    toggle.addEventListener('click', () => {
      const open = header.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    header.querySelector('nav').addEventListener('click', (e) => {
      if (e.target.closest('a')) { header.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); }
    });
  }
  const footer = document.querySelector('[data-site-footer]');
  if (footer) {
    footer.classList.add('site-footer');
    footer.innerHTML = footerHtml(base);
  }
}

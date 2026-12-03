// Shared header and footer for public pages.
import { hasStoredSession } from './access.js';
import { SUPABASE_PROJECT_REF } from './config.js';
import { initPrivacy } from './privacy.js';
import { contactHref } from './catalog-data.js';

const NAV = [
  ['Servicios', 'index.html#servicios'],
  ['Pantallas', 'index.html#pantallas'],
  ['Herramientas', 'index.html#herramientas'],
  ['Cursos', 'index.html#cursos'],
  ['Portafolio', 'portafolio.html'],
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
// Floating WhatsApp button, on every public page.
export function addWhatsAppButton(topic = 'Quiero hacer una consulta') {
  if (document.querySelector('[data-wa-float]')) return;
  const a = document.createElement('a');
  a.className = 'wa-float';
  a.dataset.waFloat = '';
  a.href = contactHref(topic);
  a.target = '_blank';
  a.rel = 'noopener';
  a.setAttribute('aria-label', 'Escríbenos por WhatsApp');
  a.innerHTML = `<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path fill="currentColor" d="M16.04 3C8.86 3 3.03 8.82 3.03 16c0 2.3.6 4.53 1.74 6.5L3 29l6.68-1.75A13 13 0 0 0 16.04 29C23.2 29 29 23.18 29 16S23.2 3 16.04 3Zm0 23.8c-2 0-3.95-.54-5.65-1.55l-.4-.24-3.97 1.04 1.06-3.86-.26-.4A10.77 10.77 0 0 1 5.2 16c0-5.97 4.86-10.83 10.84-10.83 5.97 0 10.8 4.86 10.8 10.83 0 5.98-4.85 10.8-10.8 10.8Zm5.94-8.1c-.33-.16-1.93-.95-2.23-1.06-.3-.11-.52-.16-.73.16-.22.33-.84 1.06-1.03 1.28-.19.22-.38.24-.7.08-.33-.16-1.38-.51-2.62-1.62-.97-.86-1.62-1.93-1.81-2.26-.19-.32-.02-.5.14-.66.15-.15.33-.38.49-.57.16-.19.22-.33.33-.54.1-.22.05-.41-.03-.57-.08-.16-.73-1.76-1-2.41-.27-.63-.54-.55-.73-.56h-.62c-.22 0-.57.08-.87.41-.3.33-1.14 1.11-1.14 2.71s1.17 3.15 1.33 3.36c.16.22 2.3 3.5 5.56 4.91.78.34 1.39.54 1.86.69.78.25 1.49.21 2.05.13.63-.09 1.93-.79 2.2-1.55.27-.76.27-1.42.19-1.55-.08-.14-.3-.22-.62-.38Z"/></svg><span class="wa-float__label">WhatsApp</span>`;
  document.body.append(a);
}

export function renderLayout({ base = '', privacyNotice = true, privacyWindow = true, whatsapp = true } = {}) {
  if (privacyWindow) initPrivacy({ base, notice: privacyNotice });
  if (whatsapp) addWhatsAppButton();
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

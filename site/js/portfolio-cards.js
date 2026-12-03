// Portfolio cards, shared by portafolio.html and the home page (written as HTML by scripts/prerender.mjs).
import { contactHref } from './catalog-data.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONS = {
  screen: '<rect x="6" y="10" width="36" height="22" rx="3"/><path d="M18 38h12M24 32v6"/>',
  store: '<path d="M8 18l3-8h26l3 8M8 18h32v20H8zM8 18c0 3 2.5 5 5.3 5s5.4-2 5.4-5c0 3 2.6 5 5.3 5s5.3-2 5.3-5c0 3 2.6 5 5.4 5S40 21 40 18"/>',
  market: '<rect x="6" y="8" width="16" height="12" rx="2"/><rect x="26" y="8" width="16" height="12" rx="2"/><rect x="6" y="26" width="16" height="12" rx="2"/><rect x="26" y="26" width="16" height="12" rx="2"/>',
  social: '<circle cx="24" cy="24" r="5"/><circle cx="24" cy="24" r="12"/><circle cx="24" cy="24" r="19" stroke-dasharray="3 4"/>',
  pages: '<path d="M14 8h16l8 8v24H14z"/><path d="M30 8v8h8M10 14v30h22"/>',
  signage: '<rect x="6" y="8" width="36" height="22" rx="3"/><path d="M21 15l7 4-7 4zM14 38h20"/>',
  score: '<rect x="6" y="10" width="36" height="24" rx="3"/><path d="M15 18v8M12 18h6M30 18h6v4h-6v4h6M24 17v1M24 25v1"/>',
  crm: '<circle cx="18" cy="17" r="6"/><path d="M8 38c0-6 4.5-10 10-10s10 4 10 10M30 14h12M30 21h12M32 28h10"/>',
  campaign: '<path d="M8 20v8h6l14 8V12l-14 8zM34 18c2 1.5 2 10.5 0 12M38 14c4 3 4 17 0 20"/>',
  search: '<circle cx="20" cy="20" r="11"/><path d="M28 28l12 12M15 22l3-4 3 3 4-6"/>',
  heart: '<path d="M24 40S7 30 7 18a8.5 8.5 0 0 1 17-2 8.5 8.5 0 0 1 17 2c0 12-17 22-17 22z"/><path d="M21 17l7 4-7 4z"/>',
};

export function portfolioCard(item, { group }) {
  const external = /^https?:/.test(item.url || '');
  const hasSites = (item.sites || []).length > 0;
  const link = hasSites ? '' : item.url
    ? `<a class="btn btn--secondary" href="${esc(item.url)}"${external ? ' target="_blank" rel="noopener"' : ''}>${external ? 'Visitar sitio' : 'Ver más'}${external ? '<span class="sr-only"> (se abre en otra pestaña)</span>' : ''}</a>`
    : `<a class="btn btn--secondary" href="${esc(contactHref(`Quiero ver una demo de ${item.name}`))}" target="_blank" rel="noopener" data-wa>Pide una demo</a>`;
  const sites = (item.sites || []).length
    ? `<ul class="work__sites">${item.sites.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a></li>`).join('')}</ul>` : '';
  return `<article class="work work--${esc(item.kind)}" data-reveal>
      <div class="work__cover" aria-hidden="true"><svg viewBox="0 0 48 48" width="56" height="56" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[item.kind] || ICONS.pages}</svg></div>
      <div class="work__body">
        <p class="work__kind">${group === 'webs' ? 'Página web' : 'Producto'}${item.tag ? ` · <span>${esc(item.tag)}</span>` : ''}</p>
        <h3>${esc(item.name)}</h3>
        <p>${esc(item.summary)}</p>
        ${sites}
        ${link}
      </div>
    </article>`;
}

export function portfolioGroup(items, group) {
  return items.map((item) => portfolioCard(item, { group })).join('');
}

export function highlights(portfolio) {
  return [
    ...portfolio.webs.filter((i) => i.highlight).map((i) => portfolioCard(i, { group: 'webs' })),
    ...portfolio.products.filter((i) => i.highlight).map((i) => portfolioCard(i, { group: 'products' })),
  ].join('');
}

const SOCIAL_ICONS = {
  instagram: '<rect x="4" y="4" width="40" height="40" rx="12"/><circle cx="24" cy="24" r="9"/><circle cx="35" cy="13" r="1.6" fill="currentColor"/>',
  youtube: '<rect x="3" y="9" width="42" height="30" rx="9"/><path d="M20 17l11 7-11 7z" fill="currentColor"/>',
};

export function socialCards(social) {
  const cards = [];
  if (social.instagram?.url) cards.push(`<a class="social social--instagram" href="${esc(social.instagram.url)}" target="_blank" rel="noopener" data-reveal>
      <svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true">${SOCIAL_ICONS.instagram}</svg>
      <span><b>Instagram</b><small>${esc(social.instagram.handle ? `@${social.instagram.handle.replace(/^@/, '')}` : 'Síguenos')}</small></span>
      <em>Ideas, casos y novedades</em></a>`);
  if (social.youtube?.url) cards.push(`<a class="social social--youtube" href="${esc(social.youtube.url)}" target="_blank" rel="noopener" data-reveal>
      <svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true">${SOCIAL_ICONS.youtube}</svg>
      <span><b>YouTube</b><small>${esc(social.youtube.name || 'Nuestro canal')}</small></span>
      <em>Tutoriales y paso a paso</em></a>`);
  return cards.join('');
}

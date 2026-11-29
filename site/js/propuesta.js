// Private proposal page. The proposal text is never in this file or the page: the database sends it
// only for a valid, unexpired access code (see supabase/migrations/0011_proposals.sql).
// Copy protection here only discourages copying: anyone can still photograph the screen.
import { supabase } from './supabase.js';

const KEY = '56go-proposal-code';
const MESSAGES = {
  invalid: 'El código no es válido. Revisa que esté bien escrito.',
  expired: 'Este código venció. Pide uno nuevo a 56GO.',
  limited: 'Demasiados intentos seguidos. Prueba de nuevo en unos minutos.',
  network: 'No pudimos conectarnos. Revisa tu internet y prueba otra vez.',
  empty: 'Escribe el código que te enviamos.',
};

const pretty = (code) => {
  const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length > 5 ? `${c.slice(0, 5)}-${c.slice(5)}` : c;
};

function blockCopying(doc) {
  const stop = (e) => { if (doc.contains(e.target)) e.preventDefault(); };
  for (const type of ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart']) document.addEventListener(type, stop);
  document.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (e.target.closest?.('input')) return;
    if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'a', 'p', 's', 'u'].includes(k)) e.preventDefault();
  });
}

function show(els, data, code) {
  els.title.textContent = data.title;
  els.client.textContent = data.client;
  els.expires.textContent = new Date(data.expires_at).toLocaleString('es-CL', {
    timeZone: 'America/Santiago', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
  });
  // body_html is written by the 56GO team in the database, never by visitors.
  els.body.innerHTML = data.body_html;
  // Tiled watermark with the client and code, so a screenshot shows whose copy it was.
  const label = `CONFIDENCIAL · ${data.client.toUpperCase()} · ${pretty(code)}`.replace(/[<>&"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="260"><text x="60" y="160" transform="rotate(-18 260 130)" font-family="Outfit, sans-serif" font-size="14" font-weight="700" fill="#1E2022" fill-opacity="0.09" letter-spacing="1.5">${label}</text></svg>`;
  els.mark.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  els.mark.dataset.label = label;
  els.gate.hidden = true;
  els.doc.hidden = false;
  document.body.classList.add('is-unlocked');
  // Lock again when the access runs out while the page is open.
  const left = new Date(data.expires_at).getTime() - Date.now();
  if (left > 0 && left < 2 ** 31) setTimeout(() => lock(els, MESSAGES.expired), left);
}

function lock(els, message = '') {
  try { sessionStorage.removeItem(KEY); } catch { /* storage off */ }
  els.body.innerHTML = '';
  els.doc.hidden = true;
  els.gate.hidden = false;
  document.body.classList.remove('is-unlocked');
  setError(els, message);
}

function setError(els, message) {
  els.field.classList.toggle('field--error', Boolean(message));
  els.error.textContent = message;
}

async function open(els, code) {
  els.submit.disabled = true;
  try {
    const { data, error } = await supabase.rpc('open_proposal', { p_code: code });
    if (error) return lock(els, MESSAGES.network);
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || row.status !== 'ok') return lock(els, MESSAGES[row?.status] || MESSAGES.invalid);
    try { sessionStorage.setItem(KEY, code); } catch { /* storage off */ }
    setError(els, '');
    show(els, row, code);
  } catch {
    lock(els, MESSAGES.network);
  } finally {
    els.submit.disabled = false;
  }
}

export function initProposal() {
  const q = (s) => document.querySelector(s);
  const els = {
    gate: q('[data-gate]'), form: q('[data-gate-form]'), input: q('#code'), field: q('[data-code-field]'),
    error: q('[data-code-error]'), submit: q('[data-gate-submit]'), doc: q('[data-doc]'), title: q('[data-title]'),
    client: q('[data-client]'), expires: q('[data-expires]'), body: q('[data-body]'), mark: q('[data-mark]'),
  };
  blockCopying(els.doc);
  els.form.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = els.input.value.trim();
    if (!code) return setError(els, MESSAGES.empty);
    open(els, code);
  });
  q('[data-exit]').addEventListener('click', () => { els.input.value = ''; lock(els); els.input.focus(); });
  // A code in the link (?codigo=...) or one opened earlier in this tab skips the form.
  const fromLink = new URLSearchParams(location.search).get('codigo');
  if (fromLink) history.replaceState(null, '', location.pathname);
  let saved = null;
  try { saved = sessionStorage.getItem(KEY); } catch { /* storage off */ }
  const code = fromLink || saved;
  if (code) { els.input.value = pretty(code); open(els, code); }
}

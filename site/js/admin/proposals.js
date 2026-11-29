// Propuestas screen (administrators): private proposals and their access codes.
// A code opens propuesta.html for 10 days. The database decides who can create or read codes.
import { supabase } from '../supabase.js';
import { escapeHtml as h } from '../text.js';
import { lostSession } from './users.js';

const SITE = 'https://www.mi56go.cl';
const when = (iso) => (iso ? new Date(iso).toLocaleString('es-CL', {
  timeZone: 'America/Santiago', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
}) : '—');
export const prettyCode = (code) => (code.length > 5 ? `${code.slice(0, 5)}-${code.slice(5)}` : code);
export const proposalLink = (code) => `${SITE}/propuesta.html?codigo=${code}`;

export function codeState(row, now = Date.now()) {
  if (row.revoked) return { label: 'Anulado', cls: 'tag--soon' };
  if (new Date(row.expires_at).getTime() <= now) return { label: 'Vencido', cls: 'tag--soon' };
  return { label: 'Vigente', cls: 'tag--available' };
}

function whatsappText(proposal, code, expires) {
  return `Hola. Te comparto la propuesta de 56GO para ${proposal.client}. Ábrela aquí: ${proposalLink(code)}\n`
    + `Código de acceso: ${prettyCode(code)} (vale hasta el ${when(expires)}).`;
}

async function copy(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    const before = button.textContent;
    button.textContent = 'Copiado';
    setTimeout(() => { button.textContent = before; }, 1600);
  } catch {
    window.prompt('Copia el enlace:', text);
  }
}

export async function renderProposals(container, { onSessionLost } = {}) {
  container.innerHTML = '<p>Cargando propuestas…</p>';
  const [props, codes] = await Promise.all([
    supabase.from('proposals').select('id, slug, title, client, updated_at').order('created_at', { ascending: false }),
    supabase.from('proposal_codes').select('code, proposal_id, label, expires_at, revoked, opens, last_opened_at, created_at').order('created_at', { ascending: false }),
  ]);
  const error = props.error || codes.error;
  if (error) {
    if (lostSession(error) && onSessionLost) return onSessionLost();
    container.innerHTML = '<div class="notice notice--error"><p>No pudimos cargar las propuestas. Recarga la página para intentarlo de nuevo.</p></div>';
    return;
  }
  if (!props.data.length) {
    container.innerHTML = '<p class="empty">Todavía no hay propuestas guardadas.</p>';
    return;
  }
  const reload = () => renderProposals(container, { onSessionLost });

  container.innerHTML = props.data.map((p) => {
    const rows = codes.data.filter((c) => c.proposal_id === p.id);
    return `<article class="card proposal-card" data-proposal="${h(p.slug)}">
      <div class="proposal-card__head">
        <div><h2>${h(p.title)}</h2><p><small>Cliente: ${h(p.client)} · <a href="../propuesta.html" target="_blank" rel="noopener">Abrir la página</a></small></p></div>
      </div>
      <form class="proposal-card__new" data-new-code>
        <label class="field"><span>Para quién es el código <small>(opcional, solo lo ves tú)</small></span>
          <input name="label" maxlength="80" placeholder="Ej.: Directiva Ecosistema LA"></label>
        <button class="btn btn--primary" type="submit">Generar código (10 días)</button>
      </form>
      <div data-result></div>
      ${rows.length ? `<div class="table-scroll"><table class="table">
        <thead><tr><th>Código</th><th>Para</th><th>Estado</th><th>Vence</th><th>Aperturas</th><th><span class="sr-only">Acciones</span></th></tr></thead>
        <tbody>${rows.map((c) => {
          const state = codeState(c);
          const live = state.label === 'Vigente';
          return `<tr>
            <td><b class="code-mono">${h(prettyCode(c.code))}</b></td>
            <td>${h(c.label || '—')}</td>
            <td><span class="tag ${state.cls}">${state.label}</span></td>
            <td>${h(when(c.expires_at))}</td>
            <td>${c.opens}${c.last_opened_at ? `<br><small>Última: ${h(when(c.last_opened_at))}</small>` : ''}</td>
            <td class="row-actions">${live ? `<button class="btn btn--text" type="button" data-copy="${h(c.code)}">Copiar enlace</button>
              <button class="btn btn--text" type="button" data-revoke="${h(c.code)}">Anular</button>` : ''}</td>
          </tr>`;
        }).join('')}</tbody></table></div>` : '<p class="empty">Esta propuesta aún no tiene códigos.</p>'}
    </article>`;
  }).join('');

  container.querySelectorAll('[data-new-code]').forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const card = form.closest('[data-proposal]');
      const proposal = props.data.find((p) => p.slug === card.dataset.proposal);
      const button = form.querySelector('button');
      const result = card.querySelector('[data-result]');
      button.disabled = true;
      const { data, error: rpcError } = await supabase.rpc('admin_create_proposal_code', {
        p_slug: proposal.slug, p_label: form.label.value.trim() || null, p_days: 10,
      });
      button.disabled = false;
      if (rpcError) {
        if (lostSession(rpcError) && onSessionLost) return onSessionLost();
        result.innerHTML = `<div class="notice notice--error"><p>No se pudo crear el código: ${h(rpcError.message || 'error')}.</p></div>`;
        return;
      }
      const row = Array.isArray(data) ? data[0] : data;
      const link = proposalLink(row.code);
      result.innerHTML = `<div class="new-code" role="status">
        <p>Código nuevo, vale hasta el ${h(when(row.expires_at))}:</p>
        <p class="new-code__value code-mono" data-new-code-value>${h(prettyCode(row.code))}</p>
        <p class="new-code__link"><small>${h(link)}</small></p>
        <div class="new-code__actions">
          <button class="btn btn--secondary" type="button" data-copy-link>Copiar enlace</button>
          <a class="btn btn--primary" href="https://wa.me/?text=${encodeURIComponent(whatsappText(proposal, row.code, row.expires_at))}" target="_blank" rel="noopener">Enviar por WhatsApp</a>
          <button class="btn btn--text" type="button" data-refresh>Ver en la lista</button>
        </div>
      </div>`;
      result.querySelector('[data-copy-link]').addEventListener('click', (e) => copy(link, e.currentTarget));
      result.querySelector('[data-refresh]').addEventListener('click', reload);
      form.reset();
    });
  });

  container.onclick = async (event) => {
    const copyBtn = event.target.closest('[data-copy]');
    if (copyBtn) return copy(proposalLink(copyBtn.dataset.copy), copyBtn);
    const revokeBtn = event.target.closest('[data-revoke]');
    if (!revokeBtn) return;
    if (!window.confirm(`¿Anular el código ${prettyCode(revokeBtn.dataset.revoke)}? Quien lo tenga ya no podrá abrir la propuesta.`)) return;
    revokeBtn.disabled = true;
    const { error: upError } = await supabase.from('proposal_codes').update({ revoked: true }).eq('code', revokeBtn.dataset.revoke);
    if (upError) {
      if (lostSession(upError) && onSessionLost) return onSessionLost();
      revokeBtn.disabled = false;
      window.alert('No se pudo anular el código. Inténtalo de nuevo.');
      return;
    }
    reload();
  };
}

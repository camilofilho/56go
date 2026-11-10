// Floating window: one shared <dialog>, used by the site and the admin panel.
let dialog;
let opener = null;

function ensureDialog() {
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.className = 'modal';
  dialog.innerHTML = `
    <div class="modal__panel">
      <header class="modal__head">
        <h2 class="modal__title" id="modal-title"></h2>
        <button class="modal__close" type="button" aria-label="Cerrar">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
        </button>
      </header>
      <div class="modal__body"></div>
    </div>`;
  dialog.setAttribute('aria-labelledby', 'modal-title');
  dialog.querySelector('.modal__close').addEventListener('click', closeModal);
  // A click that lands on the dialog element itself is a click on the backdrop.
  dialog.addEventListener('click', (event) => { if (event.target === dialog) closeModal(); });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('has-modal');
    if (opener && document.contains(opener)) opener.focus();
    opener = null;
  });
  document.body.append(dialog);
  return dialog;
}

export function openModal({ title, content, labelledBy } = {}) {
  const el = ensureDialog();
  if (el.open) el.close();
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  el.querySelector('.modal__title').textContent = title || '';
  el.setAttribute('aria-labelledby', labelledBy || 'modal-title');
  const body = el.querySelector('.modal__body');
  body.replaceChildren();
  if (typeof content === 'string') body.insertAdjacentHTML('afterbegin', content);
  else if (content) body.append(content);
  document.documentElement.classList.add('has-modal');
  el.showModal();
  el.dispatchEvent(new CustomEvent('modal:open', { bubbles: true }));
  return el;
}

export function closeModal() {
  if (dialog?.open) dialog.close();
}

export function initModalTriggers(root = document) {
  root.addEventListener('click', (event) => {
    const trigger = event.target.closest?.('[data-modal]');
    if (!trigger) return;
    const template = document.querySelector(trigger.dataset.modal);
    if (!template) return;
    event.preventDefault();
    trigger.focus();
    openModal({ title: template.dataset.title, content: template.content.cloneNode(true) });
  });
}

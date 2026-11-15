import { renderLayout, signedIn } from './layout.js';
import { initModalTriggers, openModal, closeModal } from './modal.js';
import { escapeHtml as h } from './text.js';
import { COURSES, SOURCES } from './catalog-data.js';
import { courseCard, sourceCard } from './cards.js';
import { initSlider } from './slider.js';


renderLayout();
initModalTriggers();
document.querySelectorAll('[data-slider]').forEach(initSlider);

/* Courses */
const courseGrid = document.querySelector('#course-grid');
courseGrid.innerHTML = COURSES.map(courseCard).join('');
courseGrid.addEventListener('click', (e) => {
  const card = e.target.closest('[data-course]');
  if (!card) return;
  const c = COURSES.find((x) => x.id === card.dataset.course);
  openModal({
    title: c.name,
    content: `
      <p class="modal__meta">Curso en línea <span class="tag tag--soon">Próximamente</span></p>
      <p>${h(c.summary)}</p>
      <h3>Contenido propuesto</h3>
      <ul>${c.topics.map((t) => `<li>${h(t)}</li>`).join('')}</ul>
      <div class="notice"><p>Este curso está en preparación. Todavía no hay clases, matrícula ni certificados disponibles.</p></div>
      <p class="modal__actions"><a class="btn btn--secondary" href="#miembros" data-modal-close>Ver el plan de cursos</a></p>`,
  });
});

/* Official sources */
document.querySelector('#source-grid').innerHTML = SOURCES.map(sourceCard).join('');

/* Signed-in people skip the invitations */
const studioCta = document.querySelector('[data-studio-cta]');
const freePlanCta = document.querySelector('[data-free-plan-cta]');
if (signedIn()) {
  studioCta.textContent = 'Abrir el estudio';
  studioCta.setAttribute('href', 'studio.html');
  freePlanCta.textContent = 'Ir a mi cuenta';
  freePlanCta.setAttribute('href', 'cuenta/');
} else {
  // Visitors choose how to create their account without leaving the page.
  studioCta.addEventListener('click', (e) => { e.preventDefault(); openJoin('studio.html'); });
}

// Using the studio needs an account: offer the three ways in, each returning to it afterwards.
function openJoin(target) {
  const destino = encodeURIComponent(`/${target}`);
  openModal({
    title: 'Crea tu cuenta gratis',
    content: `
      <p>Con tu cuenta de 56GO empiezas tus 7 días gratis del estudio de campañas. Crear la cuenta no tiene costo y no pedimos tarjeta.</p>
      <p class="join">
        <a class="btn btn--secondary btn--block" href="cuenta/registro.html?google=1&destino=${destino}">Continuar con Google</a>
        <a class="btn btn--primary btn--block" href="cuenta/registro.html?destino=${destino}">Registrarme con mi correo</a>
      </p>
      <p class="join__alt">¿Ya tienes cuenta? <a href="cuenta/entrar.html?destino=${destino}">Ya tengo cuenta</a></p>`,
  });
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-modal-close]')) closeModal();
});

import('./motion.js').then((m) => m.initMotion()).catch(() => {});

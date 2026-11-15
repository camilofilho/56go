// The privacy policy, in one place. Shown on privacidad.html (written into the page by
// scripts/prerender.mjs so it reads without JavaScript) and in the floating window.
// Change POLICY_VERSION when the text changes in a way people should be told about:
// the first-visit notice is shown again to everyone.
export const POLICY_VERSION = '2026-11b';

export function policyHtml() {
  return `
  <div class="notice notice--error"><p><b>Borrador.</b> Este texto describe cómo trata los datos el sitio hoy. Falta completar la identificación legal del responsable y que lo revise un abogado antes de darlo por definitivo.</p></div>

  <p>Esta política explica qué datos personales trata 56GO, para qué, y cómo puedes ejercer tus derechos. Se rige por la Ley N° 19.628 sobre protección de la vida privada y por las modificaciones de la Ley N° 21.719, que crea la Agencia de Protección de Datos Personales y cuya entrada en vigencia está fijada para el 1 de diciembre de 2026.</p>

  <h2>Responsable del tratamiento</h2>
  <p><b>56GO.</b> Razón social, RUT y domicilio: <i>por completar antes de la publicación definitiva.</i><br>
  Contacto para todo lo relacionado con tus datos: <a href="mailto:contacto@mi56go.cl">contacto@mi56go.cl</a> (contacto@mi56go.cl).</p>

  <h2>Qué datos tratamos</h2>
  <ul>
    <li><b>Datos de tu cuenta:</b> nombre y correo. Si entras con Google, recibimos de Google tu nombre y tu correo; nunca tu contraseña de Google.</li>
    <li><b>Datos de tu negocio, si decides entregarlos:</b> nombre del negocio, rubro, comuna y número de WhatsApp.</li>
    <li><b>Tu preferencia sobre novedades:</b> si aceptaste recibirlas y la fecha en que lo hiciste, que registra nuestro sistema.</li>
    <li><b>Datos técnicos de acceso:</b> fecha de registro y de tus ingresos, y la dirección IP desde la que entras, que nuestro proveedor de cuentas registra para mantener tu sesión segura y prevenir abusos.</li>
  </ul>
  <p>No pedimos datos sensibles ni datos de niños, niñas o adolescentes; el sitio está dirigido a personas adultas que tienen o quieren iniciar un negocio.</p>

  <h2>Lo que guardas en el estudio de campañas</h2>
  <p>Las campañas que creas y los contactos que tú cargas en el estudio de campañas se guardan en tu cuenta. Solo tu cuenta puede verlos: no aparecen en el panel del equipo de 56GO y no los usamos para nuestros propios fines.</p>
  <p>Los contactos que tú cargas son datos de otras personas (tus clientes o interesados). Respecto de ellos, tú eres el responsable y 56GO los almacena por encargo tuyo. Carga solo datos de personas que te los entregaron y úsalos con su permiso. Puedes descargar una copia o eliminarlos cuando quieras desde el estudio.</p>

  <h2>Para qué los usamos y con qué fundamento</h2>
  <ul>
    <li><b>Crear y administrar tu cuenta y darte acceso a las herramientas.</b> Fundamento: es necesario para entregarte el servicio que pides al registrarte.</li>
    <li><b>Responderte cuando nos escribes.</b> Fundamento: atender tu propia solicitud.</li>
    <li><b>Enviarte novedades de 56GO por correo o WhatsApp.</b> Fundamento: tu consentimiento, que das marcando una casilla que viene desmarcada. Puedes retirarlo cuando quieras en «Mi cuenta», sin que eso afecte tu cuenta.</li>
    <li><b>Mantener la seguridad del sitio.</b> Fundamento: nuestro interés legítimo en prevenir accesos indebidos.</li>
  </ul>
  <p>No tomamos decisiones automatizadas sobre ti ni elaboramos perfiles. No vendemos tus datos ni los entregamos a terceros para su propia publicidad.</p>

  <h2>Quién más los trata</h2>
  <p>Usamos proveedores que tratan los datos por encargo nuestro y solo para prestarnos su servicio:</p>
  <ul>
    <li><b>Supabase</b>, que aloja la base de datos y el sistema de cuentas.</li>
    <li><b>Google</b>, solo si eliges «Continuar con Google».</li>
    <li><b>Hostinger</b>, que aloja el sitio web y la casilla de correo desde la que te enviamos la confirmación de tu cuenta y los enlaces para recuperar tu contraseña.</li>
  </ul>

  <h2>Dónde se guardan</h2>
  <p>La base de datos está alojada en servidores ubicados en São Paulo, Brasil. Eso significa que tus datos se transfieren fuera de Chile para su almacenamiento, bajo las condiciones de seguridad del proveedor.</p>

  <h2>Cuánto tiempo los conservamos</h2>
  <p>Mientras tu cuenta exista. Si pides eliminarla, borramos tus datos de la base en un plazo máximo de 30 días, salvo los que debamos conservar por una obligación legal. Tu consentimiento para recibir novedades deja de usarse en cuanto lo retiras.</p>

  <h2>Tus derechos</h2>
  <p>Puedes ejercer gratuitamente estos derechos sobre tus datos:</p>
  <ul>
    <li><b>Acceso:</b> saber qué datos tuyos tenemos y obtener una copia. (derecho de acceso)</li>
    <li><b>Rectificación:</b> corregir datos inexactos o incompletos. (derecho de rectificación)</li>
    <li><b>Supresión:</b> pedir que eliminemos tus datos. (derecho de supresión o cancelación)</li>
    <li><b>Oposición:</b> oponerte a un uso determinado, como el envío de novedades. (derecho de oposición)</li>
    <li><b>Portabilidad:</b> recibir tus datos en un formato de uso común. (derecho de portabilidad)</li>
    <li><b>Bloqueo:</b> pedir que suspendamos temporalmente su uso mientras se resuelve una solicitud. (derecho de bloqueo)</li>
  </ul>
  <p><b>Cómo ejercerlos:</b> tu nombre, los datos de tu negocio y tu preferencia de novedades los cambias tú en «Mi cuenta». Para lo demás escribe a contacto@mi56go.cl desde el correo de tu cuenta, indicando qué derecho quieres ejercer. Respondemos dentro de 30 días corridos.</p>
  <p>Si no quedas conforme con nuestra respuesta, puedes reclamar ante la Agencia de Protección de Datos Personales una vez que entre en funciones, o recurrir a los tribunales de justicia.</p>

  <h2>Seguridad</h2>
  <p>El acceso a la base de datos está limitado por reglas que hacen que cada persona vea solo sus propios datos, y que solo el equipo autorizado de 56GO vea los datos de clientes. Las contraseñas no se guardan tal como las escribes, sino transformadas con un método de un solo sentido, de modo que nadie del equipo puede verlas ni recuperarlas. Si ocurriera una vulneración que afecte tus datos, te avisaremos y la informaremos a la autoridad según lo exija la ley.</p>

  <h2>Almacenamiento en tu navegador</h2>
  <p>No usamos cookies de publicidad ni de seguimiento. El sitio guarda en tu navegador solo lo necesario para funcionar: tu sesión cuando entras a tu cuenta y el registro de que ya viste este aviso.</p>

  <h2>Cambios a esta política</h2>
  <p>Si cambiamos esta política publicaremos aquí la nueva versión con su fecha, y volveremos a mostrar el aviso de privacidad en el sitio.</p>
  <p class="legal__date">Versión ${POLICY_VERSION} · borrador</p>`;
}

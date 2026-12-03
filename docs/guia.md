# 56GO · Guía de uso

## Qué hay

- **Sitio público:** portada (`index.html`) con el estudio de campañas, los cursos en línea, información oficial, el área de miembros y quiénes somos; política de privacidad en borrador (`privacidad.html`).
- **Cuentas de cliente:** `cuenta/registro.html`, `cuenta/entrar.html`, `cuenta/` (Mi cuenta).
- **Estudio de campañas:** `studio.html`. Pide iniciar sesión y guarda las campañas y contactos de cada persona en su cuenta (tabla `studio_data`); el equipo no ve esos datos desde el panel.
- **Panel del equipo:** `admin/`, con Inicio, Clientes y Usuarios.
- **Supabase:** proyecto `56go` (región São Paulo).

## Configuración en Supabase (una sola vez)

Entra a https://supabase.com/dashboard y abre el proyecto **56go**. Hazlo en este orden.

### 1. Direcciones del sitio

Authentication → URL Configuration.

- **Site URL:** la dirección donde está publicado el sitio, por ejemplo `https://mi56go.cl`.
- **Redirect URLs:** agrega `https://mi56go.cl/**` (cambia el dominio si usas otro). Si el sitio también responde con `www.`, agrega `https://www.mi56go.cl/**`.

Si pruebas en tu computador, agrega también `http://localhost:3000/**`. Sin esa entrada, los enlaces de confirmación que llevan a una herramienta te devolverían a la dirección del Site URL.

### 2. Registro abierto, con confirmación de correo

Authentication → Sign In / Providers → Email.

- «Allow new users to sign up»: **activado**. Los clientes se registran solos.
- «Confirm email»: **activado**. Nadie entra sin confirmar su correo.

Registrarse no da acceso al panel: toda cuenta nueva es de tipo Cliente.

Opcional: en Authentication → Policies (o Password Security) puedes activar la protección contra contraseñas filtradas, si tu plan de Supabase la incluye.

### 3. Correo propio

El correo incluido en Supabase permite muy pocos envíos por hora y no sirve para un sitio con registro abierto.

Authentication → Emails → SMTP Settings → Enable Custom SMTP, con los datos de tu casilla de Hostinger:

- Sender email: `contacto@mi56go.cl` · Sender name: `56GO`
- Host: `smtp.hostinger.com` · Port: `465`
- Username: `contacto@mi56go.cl` · Password: la de esa casilla

Confirma estos valores en hPanel → Correos → Configuración, por si tu plan usa otros. La contraseña se escribe solo en ese formulario; no la pegues en el sitio ni en un chat.

Después, en Authentication → Rate Limits, sube el límite de correos por hora (por ejemplo a 100).

### 4. Entrar con Google

1. En https://console.cloud.google.com crea un proyecto y abre «APIs y servicios» → «Pantalla de consentimiento de OAuth». Tipo Externo; nombre de la app `56GO`; tu correo de contacto.
2. «Credenciales» → «Crear credenciales» → «ID de cliente de OAuth» → Aplicación web.
   - Orígenes autorizados: `https://mi56go.cl`
   - URI de redireccionamiento autorizado: `https://abxqyyividhkgbjzfsrf.supabase.co/auth/v1/callback`
3. Copia el ID de cliente y el secreto en Supabase → Authentication → Sign In / Providers → Google, y actívalo.

Mientras Google no esté configurado, el botón «Continuar con Google» mostrará un error de Supabase; el registro con correo funciona igual.

### 5. Tu cuenta de administrador

No hace falta invitar a nadie desde Supabase.

1. En el sitio, entra a «Crear cuenta» y regístrate con `contacto@mi56go.cl` y una contraseña tuya.
2. Abre el correo de confirmación y sigue el enlace.
3. Comprueba que puedes entrar a «Mi cuenta» con tu contraseña.
4. Pídele a Claude que te convierta en administrador, o pega `supabase/migrations/0005_first_admin.sql` en el SQL Editor y pulsa Run.

**Estado:** hecho el 10 de noviembre de 2026. `contacto@mi56go.cl` es administrador; no hay que repetir estos pasos.

El paso 3 importa: si no pudieras entrar con tu contraseña, no ejecutes el paso 4 y avisa.

Los correos de este sitio salen del proyecto **56go**. Si te llega un enlace de otro proyecto de Supabase, no va a funcionar aquí.

## Clientes

- Se registran en «Crear cuenta» y confirman su correo.
- En su primer ingreso se les ofrece, de forma opcional, contar de su negocio y aceptar novedades.
- En «Mi cuenta» ven sus herramientas y editan sus datos.
- En el panel → **Clientes** (administrador y ventas) está la lista, con buscador.

## Equipo

Para sumar a alguien:

1. Pídele que cree su cuenta en el sitio.
2. Panel → Clientes → «Editar» en su cuenta.
3. Elige Ventas, Editor o Administrador y guarda.

Roles: **Administrador** (todo), **Ventas** (ve clientes), **Editor** (contenido, en etapas siguientes), **Cliente** (sin panel).

Para suspender cualquier cuenta, desmarca «Cuenta activa». El sistema no permite que el único administrador se quite el rol o se suspenda.

## Publicar en Hostinger

1. Ejecuta `npm run package`. Crea la carpeta `dist/`, que es una copia del sitio donde cada página pide sus estilos y programas con un número de versión.
2. Sube el **contenido** de `dist/` a `public_html`, incluido el archivo `.htaccess`.

Ese número de versión evita que un navegador mezcle páginas nuevas con estilos antiguos guardados. El zip que entrega Claude ya viene así: no hace falta ejecutar nada.

Para trabajar en tu computador puedes abrir `site/` o `dist/`; si usas `site/` y ves la página desordenada después de un cambio, recarga con Ctrl+Shift+R.

## Publicar en Azure (Static Web Apps)

**Ya está funcionando (29-11-2026):** recurso `sitio-56go` en el grupo `rg-56go`, plan Free, dirección https://black-wave-073b46610.8.azurestaticapps.net. Está conectado al repositorio privado `camilofilho/56go`: cada cambio que se sube a la rama `main` se publica solo en 1 a 2 minutos (GitHub → Actions). Desde el 29-11-2026 también responde en **https://www.mi56go.cl** (CNAME `www` en el DNS de Hostinger → la dirección de Azure; certificado https automático). En Supabase la *Site URL* es `https://www.mi56go.cl` y las direcciones permitidas incluyen Azure, `mi56go.cl` y `www.mi56go.cl`.

**DNS en Cloudflare (desde el 29-11-2026):** cuenta Cloudflare de mi56go@gmail.com, plan Free. Nameservers en Hostinger: `dahlia.ns.cloudflare.com` y `merlin.ns.cloudflare.com` (el dominio sigue comprado y se renueva en Hostinger). Registros: `mi56go.cl` y `www` son CNAME a la dirección de Azure; los de correo de Hostinger (MX, SPF, DKIM, DMARC, autoconfig, autodiscover) y el TXT de validación de Azure se copiaron. **Todos van en «DNS only» (nube gris):** con la nube naranja fallan el correo y el certificado de Azure. Para cambiar DNS ahora se entra a Cloudflare, no a Hostinger.

Lo de abajo queda como referencia.

El zip trae un archivo `staticwebapp.config.json` que le dice a Azure que revise siempre las páginas nuevas. Hay dos formas de publicar:

**A. Desde tu computador (la más directa)**
1. En el portal de Azure: *Crear un recurso* → *Static Web App*. Plan **Free**, región la más cercana (por ejemplo *East US 2*), y en *Origen de implementación* elige **Otro**.
2. Cuando se cree, entra al recurso → *Administrar token de implementación* y copia el token. No lo pegues en el chat ni en el código.
3. Descomprime el zip del sitio en una carpeta, abre una terminal en ella y ejecuta:
   `npx @azure/static-web-apps-cli deploy . --deployment-token TU_TOKEN --env production`
4. Azure te da una dirección `https://algo.azurestaticapps.net`. Para usar `mi56go.cl`: en el recurso → *Dominios personalizados* → agrega el dominio y crea el registro CNAME que te indica en tu proveedor de DNS.

**B. Con GitHub (se publica solo cada vez que hay cambios)**: crea el recurso con origen *GitHub*, carpeta de la app `dist`, sin carpeta de API ni comando de compilación.

**Después de publicar, en Supabase** → *Authentication → URL Configuration*: agrega la dirección de Azure (y `https://mi56go.cl` si la usas) en *Redirect URLs*, con `/**` al final, y cámbiala como *Site URL* cuando sea la definitiva. Sin esto el registro y el Google no vuelven al sitio.

## Fotos de la portada

Las fotos van en `site/assets/img/` con los nombres que indica `LEEME.txt` en esa carpeta. Mientras falte una, la página muestra un marco de color con el ícono de 56GO.

## Botones de contacto y WhatsApp

Todos los botones de diagnóstico y de planes usan `CONTACT` en `site/js/catalog-data.js`. Si `whatsapp` está vacío abren un correo a mi56go@gmail.com (contacto@mi56go.cl vuelve cuando se renueve el correo de Hostinger) con el tema ya escrito. Escribe ahí el número (solo dígitos, con 56 adelante) y ejecuta `npm run prerender`.

## Cambiar el contenido de la portada

Los cursos y las fuentes oficiales están en `site/js/catalog-data.js` (las fuentes se muestran en `recursos.html`); los textos de servicios, 128 Pixeles, herramientas y «Quiénes somos» están directamente en `site/index.html`. Después de editarlas ejecuta `npm run prerender`, que actualiza la copia fija dentro de `index.html`. Una prueba avisa si se olvida.

## Política de privacidad y aviso

- **Aviso de primera visita:** una tarjeta en la esquina informa qué datos se piden y que no hay cookies de publicidad. Se cierra con «Entendido» y no vuelve a salir. Es informativa: el sitio no usa cookies de seguimiento, así que no pide consentimiento ahí. El permiso para enviar novedades se pide aparte, con una casilla desmarcada.
- **Política completa:** se abre en una ventana flotante desde el aviso, el pie de página y el formulario de registro, y también existe como página propia (`privacidad.html`).
- **El texto** está en `site/js/privacy-content.js`. Después de editarlo ejecuta `npm run prerender`. Si el cambio es importante, sube `POLICY_VERSION` en ese archivo: el aviso se vuelve a mostrar a todos.

Sigue las exigencias de información de la Ley N° 19.628 y de la Ley N° 21.719 (responsable, datos, finalidades y fundamento, encargados, transferencia al extranjero, conservación, derechos y cómo ejercerlos). Antes de darla por definitiva:

1. Completa **razón social, RUT y domicilio** del responsable (hoy dice «por completar»).
2. Hazla revisar por un abogado.
3. Quita el aviso «Borrador» y la línea `<meta name="robots" content="noindex">` de `privacidad.html`.

Compromisos que la política asume y que debes poder cumplir: responder solicitudes sobre datos dentro de 30 días corridos y eliminar los datos de una cuenta dentro de 30 días cuando lo pidan.

## Claves

En el sitio solo está la clave pública de Supabase (`site/js/config.js`). La clave secreta, la contraseña de la base, la de tu correo y el secreto de Google no están en ningún archivo.

## Pruebas

- `npm test` ejecuta las pruebas del sitio en Chrome.
- `supabase/tests/*.sql` comprueban las reglas de acceso en el SQL Editor y no dejan datos.

## Qué no hace todavía

Pago con Mercado Pago (cobro del estudio y del Plan Cursos), plataforma de cursos, CRM con análisis y envío de correos, eventos y blog. Dentro del estudio aún no hay publicación directa en redes ni generación con IA. El blog está oculto; sus artículos originales están en `legacy/blog-seeds.ts`.

## Propuestas privadas (propuesta.html)

La página `www.mi56go.cl/propuesta.html` muestra una propuesta comercial solo a quien tiene un código de acceso. El texto no está en el sitio: vive en la tabla `proposals` de Supabase y la base de datos lo entrega solo con un código vigente (función `open_proposal`).

- Cada código vale 10 días y queda registrado cuántas veces se abrió (`proposal_codes.opens`).
- Se puede compartir el enlace directo: `https://www.mi56go.cl/propuesta.html?codigo=XXXXXXXXXX`.
- La página no deja seleccionar, copiar ni imprimir el texto, y muestra una marca de agua con el cliente y el código. Esto desalienta la copia pero no la impide: una foto de la pantalla siempre es posible.

**Crear un código nuevo:** en el panel (`/admin/` → Propuestas) pulsa «Generar código (10 días)». Te muestra el código, el enlace y un botón para enviarlo por WhatsApp. La lista muestra cada código, si está vigente, vencido o anulado, y cuántas veces se abrió. También se puede crear desde Supabase → SQL Editor:

```sql
with b as (select extensions.gen_random_bytes(10) as bytes),
c as (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', (get_byte(b.bytes, i) % 32) + 1, 1), '' order by i) as code
      from b, generate_series(0, 9) i)
insert into public.proposal_codes (code, proposal_id, label, expires_at)
select c.code, p.id, 'Nota para ti', now() + interval '10 days'
from c, public.proposals p where p.slug = 'ecosistema-la'
returning code, expires_at;
```

**Anular un código:** botón «Anular» en el panel, o `update public.proposal_codes set revoked = true where code = 'XXXXXXXXXX';`

**Cambiar el texto de la propuesta:** editar `content/propuesta-ecosistema-la.html` y copiarlo a `proposals.body_html` del registro `ecosistema-la`.

## Maqueta Ecosistema LA

`www.mi56go.cl/maqueta/ecosistema-la/` muestra las 5 pantallas del diseño (inicio, menú móvil, cuenta del socio, correo con credencial y verificación en comercios). No se indexa en buscadores, pero cualquiera con el enlace la puede ver: no tiene código. El QR es de ejemplo y la foto del podcast es de stock.

## WhatsApp flotante

Todas las páginas públicas muestran un botón de WhatsApp abajo a la derecha (`addWhatsAppButton` en `site/js/layout.js`). El número sale de `CONTACT.whatsapp` en `site/js/catalog-data.js`.

## Portafolio y redes

- Los proyectos del portafolio están en `PORTFOLIO` (`site/js/catalog-data.js`). Cada uno tiene `url`: si queda vacía, la tarjeta muestra «Pide una demo» por WhatsApp. `highlight: true` lo muestra también en el inicio. Para «Páginas para servicios puntuales», agrega cada sitio en `sites: [{ name, url }]`.
- Instagram y YouTube están en `SOCIAL`. Mientras no tengan enlace, la sección «Síguenos» del inicio queda oculta.
- Después de cambiar estos datos: `npm run prerender`, `npm test`, commit y push.

# 56GO · Guía de la etapa 1 (Base)

## Qué hay

- **Sitio público:** `site/index.html` (portada) y `site/studio.html` (estudio de campañas, en demostración).
- **Panel:** `site/admin/` con entrada, recuperación de contraseña, inicio y Usuarios.
- **Supabase:** proyecto `56go` (región São Paulo), con cuentas y roles.

## Pasos pendientes en Supabase (una sola vez)

Entra a https://supabase.com/dashboard y abre el proyecto **56go**.

Hazlos en este orden.

1. **Cerrar el registro público.** Authentication → Sign In / Providers → desactiva «Allow new users to sign up». Las invitaciones siguen funcionando.
2. **Indicar la dirección del sitio.** Authentication → URL Configuration:
   - Site URL: la dirección donde esté publicado el sitio, por ejemplo `https://mi56go.cl`.
   - Redirect URLs: agrega `https://mi56go.cl/admin/restablecer.html` (y la misma ruta de cualquier dirección de prueba que uses).
   El sitio tiene que estar publicado en esa dirección antes del paso 3, porque el enlace del correo lleva ahí.
3. **Invitar tu cuenta.** Authentication → Users → Invite user → `contacto@mi56go.cl`. Abre el correo que recibes: el enlace te lleva al sitio, que te pasa solo a la página «Nueva contraseña». Define tu contraseña ahí.
4. **Convertirla en administradora.** SQL Editor → pega el contenido de `supabase/migrations/0005_first_admin.sql` → Run. (O pídeselo a Claude, que lo aplica por ti.) Solo funciona con una cuenta invitada desde este panel y confirmada desde el correo; si alguien se hubiera registrado por su cuenta con esa dirección, no la asciende.

Aunque el paso 1 se olvide, nadie obtiene acceso por registrarse: toda cuenta nueva nace **sin acceso** hasta que un administrador la activa.

## Entrar al panel

Abre `/admin/` en el sitio. Sin sesión te lleva a la entrada. «Olvidé mi contraseña» envía un enlace a tu correo.

## Sumar a una persona

1. Supabase → Authentication → Users → Invite user, con su correo.
2. La persona abre el correo que recibe; el enlace la lleva a la página «Nueva contraseña» del sitio, donde define la suya. Si el enlace venció, puede usar «Olvidé mi contraseña» en la entrada.
3. En el panel → Usuarios → «Editar» en su cuenta → marca «Con acceso al panel» y elige el rol.

Roles: **Administrador** (todo, incluidos los usuarios), **Editor** (contenido) y **Ventas** (contactos y pedidos). En esta etapa los roles solo cambian quién ve «Usuarios»; el resto se activa con cada etapa.

El sistema no permite que el único administrador se quite el rol o se desactive.

## Publicar en Hostinger

Sube el **contenido** de la carpeta `site/` a `public_html` (hPanel → Administrador de archivos, o por FTP). No hay nada que compilar. Para actualizar, vuelve a subir los archivos que cambiaron.

`_styleguide.html` es la guía de estilo interna; puedes subirla o no.

## Cambiar el contenido de la portada

Las herramientas, rutas y fuentes están en `site/js/catalog-data.js`. Después de editarlas ejecuta `npm run prerender`, que actualiza la copia fija dentro de `index.html` (la que se ve aunque el navegador no ejecute JavaScript). Una prueba avisa si se te olvida.

## Claves

En el sitio solo está la clave pública de Supabase (`site/js/config.js`), pensada para ir en el navegador. La clave secreta (`service_role`) y la contraseña de la base de datos no están en ningún archivo y no deben pegarse en el sitio ni en un chat.

## Pruebas

- `npm test` ejecuta las pruebas del sitio en Chrome.
- `supabase/tests/*.sql` comprueban las reglas de acceso; se ejecutan en el SQL Editor y no dejan datos (terminan con `rollback`).

## Qué no hace todavía

Páginas de producto, pago con Mercado Pago, CRM real, blog y estudio de campañas real: etapas 2 a 6. El blog está oculto; sus tres artículos originales están guardados en `legacy/blog-seeds.ts`.

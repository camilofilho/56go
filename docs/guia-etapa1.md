# 56GO · Guía de la etapa 1 (Base)

## Qué hay

- **Sitio público:** `site/index.html` (portada) y `site/studio.html` (estudio de campañas, en demostración).
- **Panel:** `site/admin/` con entrada, recuperación de contraseña, inicio y Usuarios.
- **Supabase:** proyecto `56go` (región São Paulo), con cuentas y roles.

## Pasos pendientes en Supabase (una sola vez)

Entra a https://supabase.com/dashboard y abre el proyecto **56go**.

1. **Cerrar el registro público.** Authentication → Sign In / Providers → desactiva «Allow new users to sign up». Las invitaciones siguen funcionando.
2. **Indicar la dirección del sitio.** Authentication → URL Configuration:
   - Site URL: la dirección definitiva, por ejemplo `https://mi56go.cl`.
   - Redirect URLs: agrega `https://mi56go.cl/admin/restablecer.html` (y la misma ruta de cualquier dirección de prueba que uses).
3. **Invitar tu cuenta.** Authentication → Users → Invite user → `contacto@mi56go.cl`. Abre el correo que recibes y define tu contraseña.
4. **Convertirla en administradora.** SQL Editor → pega el contenido de `supabase/migrations/0005_first_admin.sql` → Run. (O pídeselo a Claude, que lo aplica por ti.)

Aunque el paso 1 se olvide, nadie obtiene acceso por registrarse: toda cuenta nueva nace **sin acceso** hasta que un administrador la activa.

## Entrar al panel

Abre `/admin/` en el sitio. Sin sesión te lleva a la entrada. «Olvidé mi contraseña» envía un enlace a tu correo.

## Sumar a una persona

1. Supabase → Authentication → Users → Invite user, con su correo.
2. La persona define su contraseña desde el correo que recibe.
3. En el panel → Usuarios → «Editar» en su cuenta → marca «Con acceso al panel» y elige el rol.

Roles: **Administrador** (todo, incluidos los usuarios), **Editor** (contenido) y **Ventas** (contactos y pedidos). En esta etapa los roles solo cambian quién ve «Usuarios»; el resto se activa con cada etapa.

El sistema no permite que el único administrador se quite el rol o se desactive.

## Publicar en Hostinger

Sube el **contenido** de la carpeta `site/` a `public_html` (hPanel → Administrador de archivos, o por FTP). No hay nada que compilar. Para actualizar, vuelve a subir los archivos que cambiaron.

`_styleguide.html` es la guía de estilo interna; puedes subirla o no.

## Claves

En el sitio solo está la clave pública de Supabase (`site/js/config.js`), pensada para ir en el navegador. La clave secreta (`service_role`) y la contraseña de la base de datos no están en ningún archivo y no deben pegarse en el sitio ni en un chat.

## Pruebas

- `npm test` ejecuta las pruebas del sitio en Chrome.
- `supabase/tests/*.sql` comprueban las reglas de acceso; se ejecutan en el SQL Editor y no dejan datos (terminan con `rollback`).

## Qué no hace todavía

Páginas de producto, pago con Mercado Pago, CRM real, blog y estudio de campañas real: etapas 2 a 6. El blog está oculto; sus tres artículos originales están guardados en `legacy/blog-seeds.ts`.

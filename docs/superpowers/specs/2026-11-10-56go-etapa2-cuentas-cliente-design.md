# 56GO · Etapa 2 «Cuentas de cliente» — Especificación de diseño

Fecha: 2026-11-10 · Estado: pendiente de revisión por Camilo

## 1. Contexto

La etapa 1 dejó el sitio con la marca real, un proyecto Supabase (`56go`, São Paulo) y un panel en `/admin/` para el equipo, con el registro público cerrado y toda cuenta nueva desactivada hasta que un administrador la active.

Camilo definió una regla nueva: **el catálogo de herramientas se ve públicamente, pero para usar una herramienta hay que iniciar sesión.** Eso requiere cuentas de cliente, que son distintas de las del equipo. Esta etapa se inserta antes del catálogo de productos porque los productos digitales y los pagos dependen de ella.

Orden de etapas vigente: 1 Base · **2 Cuentas de cliente** · 3 Catálogo · 4 Pago con Mercado Pago · 5 CRM · 6 Blog · 7 Estudio de campañas.

## 2. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Quién se registra | Cualquier persona, gratis, sin aprobación previa |
| Cómo se registra | Correo y contraseña, y «Continuar con Google» |
| Datos al registrarse | Lo mínimo; los datos del negocio se piden después, de forma opcional |
| Catálogo | Público. Usar una herramienta exige sesión |
| Panel administrativo | Solo equipo. Un cliente nunca lo ve |
| Correo de confirmación | Enviado desde la casilla propia `contacto@mi56go.cl` (SMTP de Hostinger) |

## 3. Objetivo y criterios de éxito

- Una persona crea su cuenta en menos de un minuto, con correo o con Google, y queda dentro de «Mi cuenta».
- Sin sesión, el estudio de campañas no se abre; con sesión, sí.
- Un cliente no puede entrar al panel, leer datos de otro cliente ni cambiar su propio tipo de cuenta.
- El equipo ve la lista de clientes en el panel.

## 4. Fuera de alcance

Páginas de producto, pagos, herramientas de pago por cliente, CRM completo (etapas, notas, seguimiento), guardar en la nube los datos del estudio (siguen en el navegador hasta la etapa 7), eliminación de cuenta por el propio cliente (se atiende por correo en esta etapa y se indica así en la política de privacidad).

## 5. Tipos de cuenta

Columna `role` de `profiles`, ahora con cuatro valores:

| Rol | Cómo se obtiene | Acceso |
|---|---|---|
| `cliente` | Por defecto al registrarse | «Mi cuenta» y herramientas |
| `ventas`, `editor`, `admin` | Solo un administrador lo asigna desde el panel | Panel, según rol |

`active` cambia de significado: toda cuenta nace activa, y un administrador puede ponerla en `false` para **suspenderla**. Esto reemplaza la decisión de la etapa 1 (cuentas desactivadas al nacer): la protección del panel pasa a depender del rol, no del estado. En consecuencia **el registro público queda abierto** y la guía deja de pedir que se cierre.

## 6. Datos

Columnas nuevas en `public.profiles`:

| Columna | Tipo | Notas |
|---|---|---|
| `business_name` | text | Opcional |
| `industry` | text | Rubro, opcional |
| `comuna` | text | Opcional |
| `phone` | text | WhatsApp, opcional |
| `marketing_consent_at` | timestamptz | Nulo si no aceptó recibir novedades |
| `onboarded_at` | timestamptz | Momento en que completó o saltó la bienvenida |

El nombre que entrega Google (o el del formulario) llena `full_name` al crear la cuenta.

## 7. Reglas de acceso

- Cada persona con sesión y cuenta activa lee su propio perfil y puede cambiar solo: nombre, negocio, rubro, comuna, teléfono, consentimiento y marca de bienvenida.
- Nadie cambia su propio `role` ni `active` desde el navegador.
- `admin` y `ventas` leen los perfiles con rol `cliente`. Solo `admin` lee los perfiles del equipo y cambia roles o estado (función existente `admin_update_profile`, que ahora acepta `cliente`).
- Función auxiliar nueva `private.is_staff()` (rol de equipo y cuenta activa), para esta etapa y las siguientes.
- Una cuenta suspendida no lee nada.
- La migración del primer administrador conserva su resguardo: solo asciende una cuenta invitada y confirmada.

## 8. Páginas

```
site/cuenta/
  registro.html      Crear cuenta
  entrar.html        Entrar
  index.html         Mi cuenta (requiere sesión)
site/privacidad.html Política de privacidad (borrador)
```

- **Crear cuenta:** nombre, correo, contraseña, botón «Continuar con Google», enlace a la política de privacidad. Al enviar, mensaje «Te enviamos un correo para confirmar tu cuenta». Si el correo ya está registrado, el mensaje es el mismo (no se revela qué correos existen).
- **Entrar:** correo y contraseña, Google, «Olvidé mi contraseña» (reutiliza `restablecer.html`, que pasa a `site/cuenta/restablecer.html` y sirve a clientes y equipo; la ruta anterior redirige).
- **Mi cuenta:** saludo, «Mis herramientas» (hoy: estudio de campañas, identificado como demostración), datos personales y del negocio editables, consentimiento de novedades, cerrar sesión. Si la cuenta es de equipo, muestra además un acceso al panel.
- **Bienvenida:** en el primer ingreso (`onboarded_at` nulo), ventana flotante opcional con negocio, rubro, comuna, WhatsApp y la casilla «Quiero recibir novedades de 56GO», **desmarcada por defecto**. «Guardar» y «Ahora no» registran `onboarded_at`; no vuelve a aparecer.
- **Política de privacidad:** qué datos se guardan, para qué, con quién se comparten (Supabase como proveedor, Google si se usa ese acceso), cómo pedir corrección o eliminación (por correo a `contacto@mi56go.cl`). Es un borrador que debe revisar un abogado antes de publicarse; la página lleva `noindex` hasta entonces.

## 9. Protección de herramientas

- El encabezado del sitio muestra «Entrar» sin sesión y «Mi cuenta» con sesión.
- En el catálogo, el detalle de una herramienta disponible cambia su botón: con sesión, «Abrir el estudio»; sin sesión, «Crea tu cuenta gratis para usarla», que abre una ventana flotante con Google y correo. Tras registrarse o entrar, la persona vuelve a la herramienta (parámetro `destino`, aceptado solo si es una ruta del mismo sitio).
- `studio.html` comprueba la sesión al cargar; sin sesión o con cuenta suspendida redirige a `cuenta/entrar.html?destino=…`. Su contenido permanece oculto hasta confirmarla.
- El aviso del estudio se mantiene: los datos se guardan solo en ese navegador.
- Las herramientas «Próximamente» no cambian.

## 10. Panel del equipo

- La guarda del panel exige rol de equipo. Un cliente con sesión que abre `/admin/` ve «Esta cuenta no tiene acceso al panel» y un enlace a «Mi cuenta»; no se le cierra la sesión.
- Sección nueva **Clientes** (visible para `admin` y `ventas`): tabla de solo lectura con nombre, correo, negocio, rubro, comuna, fecha de registro y si aceptó novedades; búsqueda por texto.
- **Usuarios** lista solo cuentas de equipo. Para sumar a alguien al equipo, el administrador busca su cuenta en Clientes y le asigna un rol de equipo.

## 11. Configuración externa (la hace Camilo, con guía paso a paso)

1. **Correo:** en Supabase → Authentication → SMTP, los datos de la casilla `contacto@mi56go.cl` de Hostinger. La contraseña se escribe solo ahí.
2. **Google:** credencial OAuth en Google Cloud; identificador y secreto pegados en Supabase → Providers → Google.
3. **Direcciones permitidas:** las rutas de `/cuenta/` en Redirect URLs.
4. **Registro público:** debe quedar **abierto**, con confirmación de correo activada.

Ningún secreto se escribe en el código, en el repositorio ni en el chat.

## 12. Manejo de errores

- Correo sin confirmar al entrar: «Confirma tu correo para entrar», con opción de reenviar.
- Ventana de Google cerrada o cancelada: vuelve al formulario sin error alarmante.
- Límite de envíos de correo alcanzado: «Enviamos demasiados correos en poco tiempo. Inténtalo en unos minutos».
- Sin conexión: mensaje de reintento, como en la etapa 1.
- Fallo al guardar datos del negocio: los campos conservan lo escrito.

## 13. Verificación

1. Reglas de la base con cuatro cuentas de prueba (dos clientes, ventas, admin): un cliente no lee al otro, no cambia su rol ni su estado, sí edita sus datos; ventas lee clientes y no equipo; cuenta suspendida no lee nada. Sin datos residuales.
2. Avisos de seguridad de Supabase revisados.
3. Pruebas automáticas de cada pantalla con Supabase simulado: registro, entrada, bienvenida, Mi cuenta, protección del estudio, cliente frente al panel, lista de Clientes.
4. Prueba real en el navegador de Camilo, una vez hecha la configuración externa: registro con correo, registro con Google, recuperación de contraseña.

## 14. Entregables

- Sitio actualizado, migraciones aplicadas y guardadas, guía actualizada (incluye los tres pasos de configuración externa y corrige el del registro público).

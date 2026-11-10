# 56GO · Etapa 1 «Base» — Especificación de diseño

Fecha: 2026-11-09 · Estado: pendiente de revisión por Camilo

## 1. Contexto

56GO será la empresa principal de Camilo. El sitio actual fue generado por ChatGPT y vive en el hosting «Sites» de OpenAI: HTML, CSS y JS a mano en `public/`, un blog que guarda en D1/R2 con login atado a la sesión de ChatGPT, y un estudio de campañas y CRM de demostración que guardan en el navegador. No hay páginas de producto, ni cuentas, ni base de datos propia. La paleta morada/lavanda del sitio no corresponde a la marca: el logo original es rojo, azul y gris carbón.

El proyecto completo se divide en cinco etapas, cada una con su propia especificación, plan y entrega funcionando:

1. **Base** (este documento): Supabase nuevo, login de administrador con roles, sistema de diseño, portada.
2. Catálogo: páginas de producto físico y digital administrables desde el panel.
3. CRM real alimentado por los formularios del sitio.
4. Blog migrado de D1/R2 a Supabase.
5. Estudio de campañas real: campaña tradicional y digital (Google Ads, Meta Ads, TikTok Ads) en un mismo flujo, entregada lista para cargar en cada plataforma.

## 2. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Alojamiento | Fuera de ChatGPT: sitio estático en hosting propio (Hostinger) + Supabase |
| Arquitectura | Páginas estáticas sin paso de compilación; cada página lee de Supabase al abrirse |
| Marca | Se conserva el logo original; se rehace todo lo demás |
| Acceso al panel | Una cuenta de administrador hoy, con estructura de roles lista para sumar personas |
| Administrador inicial | `contacto@mi56go.cl` |
| Venta | Por contacto o cotización; sin pago en línea por ahora |

Supuesto por confirmar: el dominio del sitio será `mi56go.cl` (deducido del correo). No bloquea esta etapa.

## 3. Objetivo y criterios de éxito

Al terminar la etapa 1:

- La portada se ve y se lee como 56GO con su marca real, en celular y escritorio.
- Camilo entra a `/admin/` con su correo y contraseña, ve el panel y puede cerrar sesión y recuperar su contraseña.
- Nadie más puede crear una cuenta ni leer datos privados.
- Las etapas 2 a 5 pueden construirse sobre esta base sin rehacerla.

## 4. Fuera de alcance en esta etapa

Páginas de producto, CRM con datos reales, blog, estudio de campañas real, pagos, cuentas de clientes, publicación en Hostinger con dominio (se hace al cierre, cuando Camilo apruebe la vista previa).

## 5. Sistema de diseño

### Colores

| Uso | Valor |
|---|---|
| Principal (acciones, acentos) | Rojo `#FF002F` |
| Secundario (enlaces, estados informativos) | Azul `#127EFF` |
| Texto y logotipo | Carbón `#414345` |
| Fondos | Blanco y neutros claros derivados del carbón |
| Rojo oscuro (sombras del ícono, estados presionados) | `#99001C` |

El morado y el lavanda se eliminan, incluida la fotografía de la tienda en tonos lavanda. Texto sobre fondo y botones deben cumplir contraste AA; el rojo se usa con texto blanco solo en tamaños y pesos que lo cumplan.

### Recurso gráfico

La diagonal del ícono (la franja azul que cruza el 5) es el motivo del sitio: separadores de sección, recortes de imagen y fondos en ángulo. Se usa con moderación: un gesto por sección como máximo.

### Tipografía

Una familia geométrica cercana a la del logotipo para títulos y otra de lectura cómoda para texto. Se presentan dos o tres candidatas aplicadas sobre la portada real y Camilo elige. Fuentes de licencia abierta, servidas desde el propio sitio.

### Componentes

Definidos una sola vez y compartidos entre sitio y panel: botón (principal, secundario, texto), tarjeta, campo de formulario con sus estados de error, etiqueta de estado («Disponible», «Próximamente»), tabla, aviso, encabezado, pie, menú lateral del panel.

### Logo

Se usan los SVG originales (`56GO_ICONO.svg`, `56GO_LOGO.svg`) sin modificar sus formas.

## 6. Estructura del sitio

```
site/
  index.html              Portada
  studio.html             Estudio de campañas (demo local, con el nuevo aspecto)
  admin/
    index.html            Panel (requiere sesión)
    login.html            Entrada y recuperación de contraseña
    restablecer.html      Definir nueva contraseña desde el enlace del correo
  assets/                 Logo, ícono, imágenes, fuentes
  css/
    tokens.css            Colores, tipografía, espaciados
    base.css              Reglas generales
    components.css        Componentes compartidos
    site.css              Portada y páginas públicas
    admin.css             Panel
  js/
    config.js             URL y clave pública de Supabase
    supabase.js           Cliente único de Supabase
    auth.js               Sesión, rol, entrada, salida, recuperación
    layout.js             Encabezado y pie compartidos
    home.js               Interacciones de la portada
    admin/shell.js        Guarda de acceso y menú del panel
supabase/
  migrations/             SQL versionado de la base
docs/
```

Cada archivo tiene una sola responsabilidad. `auth.js` es el único que conoce cómo se inicia sesión; las páginas le preguntan «¿hay sesión?, ¿qué rol?» y nada más.

## 7. Portada

Se conservan las secciones actuales y su honestidad sobre lo que aún no existe:

1. Inicio con el mensaje principal y un llamado a la acción.
2. «¿Qué quieres hacer hoy?» (tres caminos).
3. Herramientas: catálogo de nueve, con filtros y búsqueda, cada una con su etiqueta de disponibilidad.
4. Educación: rutas y temarios, marcadas como próximas.
5. Información: accesos a fuentes oficiales (Banco Central, SII, Sercotec, Corfo, ChileAtiende).
6. Acceso: propuesta gratuita y de pago, sin precios ni compra.
7. Cierre y pie.

Cambios respecto del sitio actual:

- El bloque del blog y sus enlaces se ocultan hasta la etapa 4.
- El enlace «Administrar blog» del pie se reemplaza por un enlace discreto a `/admin/`.
- Los textos se revisan para que suenen a una sola voz; no se inventan cifras, clientes ni testimonios.

## 8. Supabase

### Proyecto

Proyecto nuevo en la cuenta de Supabase de Camilo, región São Paulo (`sa-east-1`). El costo se muestra y se confirma con Camilo antes de crearlo.

### Datos

Tabla `public.profiles`:

| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid, clave primaria | Referencia a `auth.users`, borrado en cascada |
| `full_name` | text | |
| `role` | text | `admin`, `editor` o `ventas`; por defecto `editor` |
| `active` | boolean | Por defecto `true` |
| `created_at`, `updated_at` | timestamptz | |

Un disparador crea el perfil al crearse la cuenta. Funciones auxiliares `public.current_role()` e `public.is_admin()` (lectura estable, `search_path` vacío) que las etapas siguientes reutilizan en sus reglas.

### Reglas de acceso

- Seguridad a nivel de fila activada en `profiles`.
- Visitante sin sesión: sin acceso.
- Usuario con sesión: lee su propio perfil y puede cambiar solo su nombre.
- Administrador: lee todos los perfiles y puede cambiar rol y estado.
- Nadie puede cambiar su propio rol desde el navegador; un usuario con `active = false` no pasa las reglas.

### Cuentas

- Registro público desactivado.
- Entrada con correo y contraseña; recuperación por correo.
- URLs de retorno configuradas para la vista previa y, al publicar, para el dominio definitivo.
- La cuenta `contacto@mi56go.cl` se crea por invitación y se le asigna el rol `admin` mediante una migración, no desde el navegador.

### Claves

En el sitio solo va la clave pública. La clave secreta y la contraseña de la base nunca se escriben en el código, en el repositorio ni en el chat.

## 9. Login y panel

- `login.html`: formulario de correo y contraseña, enlace «Olvidé mi contraseña», mensajes de error claros sin revelar si un correo existe.
- `restablecer.html`: definir nueva contraseña desde el enlace recibido.
- `admin/index.html`: al cargar, `shell.js` pide la sesión y el perfil. Sin sesión o con cuenta inactiva redirige al login. Con sesión muestra el menú lateral: Inicio, Productos, CRM, Blog, Campañas y Usuarios; los cuatro del medio aparecen como «Próximamente». Usuarios lo ve solo el administrador y en esta etapa lista los perfiles existentes.
- La guarda del navegador es comodidad; la protección real son las reglas de la base.

## 10. Lo existente

- **Estudio de campañas:** se copia tal cual funciona hoy (datos locales) y se le aplica el nuevo aspecto. Se identifica como demostración.
- **Blog:** no se copia en esta etapa. Sus tres artículos iniciales se conservan en el repositorio para migrarlos en la etapa 4.
- **`supabase.sql` de ChatGPT:** no se aplica. Su modelo de espacios de trabajo se retoma en la etapa 5.
- **Andamiaje de Sites/Vinext/D1/R2:** se descarta.

## 11. Manejo de errores

- Sin conexión o Supabase caído: la portada funciona igual (no depende de la base en esta etapa); el login muestra un aviso y permite reintentar.
- Sesión vencida dentro del panel: redirige al login conservando la página de destino.
- Enlace de recuperación vencido: mensaje claro y opción de pedir otro.

## 12. Verificación

1. Con dos cuentas de prueba (administrador y editor) se comprueba que el editor no lee otros perfiles, no cambia su rol y no se reactiva solo; y que un visitante sin sesión no lee nada. Las cuentas de prueba se eliminan al terminar.
2. Se revisan los avisos de seguridad que entrega Supabase y se corrigen.
3. Recorrido en navegador real: entrada, error de contraseña, recuperación, nueva contraseña, cierre de sesión, acceso directo al panel sin sesión.
4. Portada en ancho de celular y de escritorio; navegación por teclado y contraste.
5. Vista previa para Camilo antes de publicar.

## 13. Entregables

- Carpeta `site/` lista para subir a un hosting estático.
- Migraciones SQL aplicadas y guardadas en `supabase/migrations/`.
- Guía breve en español: cómo entrar, cómo invitar a una persona y asignarle rol, cómo publicar.

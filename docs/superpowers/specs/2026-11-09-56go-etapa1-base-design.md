# 56GO · Etapa 1 «Base» — Especificación de diseño

Fecha: 2026-11-09 · Estado: pendiente de revisión por Camilo

## 1. Contexto

56GO será la empresa principal de Camilo. El sitio actual fue generado por ChatGPT y vive en el hosting «Sites» de OpenAI: HTML, CSS y JS a mano en `public/`, un blog que guarda en D1/R2 con login atado a la sesión de ChatGPT, y un estudio de campañas y CRM de demostración que guardan en el navegador. No hay páginas de producto, ni cuentas, ni base de datos propia. La paleta morada/lavanda del sitio no corresponde a la marca: el logo original es rojo, azul y gris carbón.

El proyecto completo se divide en seis etapas, cada una con su propia especificación, plan y entrega funcionando:

1. **Base** (este documento): Supabase nuevo, login de administrador con roles, sistema de diseño, portada.
2. Catálogo: páginas de producto físico y digital administrables desde el panel.
3. Pago en línea con Mercado Pago: compra desde la página de producto, pedidos y confirmación automática del pago.
4. CRM real alimentado por los formularios del sitio y por las compras.
5. Blog migrado de D1/R2 a Supabase.
6. Estudio de campañas real: campaña tradicional y digital (Google Ads, Meta Ads, TikTok Ads) en un mismo flujo, entregada lista para cargar en cada plataforma.

## 2. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Alojamiento | Fuera de ChatGPT: sitio estático en hosting propio (Hostinger) + Supabase |
| Arquitectura | Páginas estáticas sin paso de compilación; cada página lee de Supabase al abrirse |
| Marca | Se conserva el logo original; se rehace todo lo demás |
| Acceso al panel | Una cuenta de administrador hoy, con estructura de roles lista para sumar personas |
| Administrador inicial | `contacto@mi56go.cl` |
| Venta | Pago en línea con Mercado Pago (etapa 3), además de contacto o cotización |
| Movimiento | Motion (motion.dev) para animaciones e interacción |
| Información extra | Se muestra en ventanas flotantes, sin sacar a la persona de la página |

Supuesto por confirmar: el dominio del sitio será `mi56go.cl` (deducido del correo). No bloquea esta etapa.

## 3. Objetivo y criterios de éxito

Al terminar la etapa 1:

- La portada se ve y se lee como 56GO con su marca real, en celular y escritorio.
- Camilo entra a `/admin/` con su correo y contraseña, ve el panel y puede cerrar sesión y recuperar su contraseña.
- Nadie más puede crear una cuenta ni leer datos privados.
- Las etapas 2 a 6 pueden construirse sobre esta base sin rehacerla.

## 4. Fuera de alcance en esta etapa

Páginas de producto, pago en línea, CRM con datos reales, blog, estudio de campañas real, cuentas de clientes, publicación en Hostinger con dominio (se hace al cierre, cuando Camilo apruebe la vista previa).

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

Definidos una sola vez y compartidos entre sitio y panel: botón (principal, secundario, texto), tarjeta, campo de formulario con sus estados de error, etiqueta de estado («Disponible», «Próximamente»), tabla, aviso, ventana flotante, encabezado, pie, menú lateral del panel.

### Ventanas flotantes

Toda información adicional (detalle de una herramienta, temario de una ruta, explicación de una modalidad de acceso, ayuda de un campo) se abre flotando sobre la página en lugar de llevar a otra página o alargar la sección.

- Un solo componente, usado igual en el sitio y en el panel. En escritorio aparece centrado; en celular sube desde abajo como hoja.
- Se cierra con el botón, con la tecla Escape y tocando fuera. Al abrir, el foco entra en la ventana; al cerrar, vuelve al elemento que la abrió.
- Se construye sobre el elemento nativo `<dialog>`, sin librerías adicionales.
- No se usa para lo esencial: el mensaje principal y los llamados a la acción quedan siempre a la vista.

### Movimiento

Se usa Motion (motion.dev) en su versión para JavaScript puro, como un archivo servido desde el propio sitio, sin paso de compilación.

- **Entrada de secciones:** títulos, tarjetas e imágenes aparecen con un desplazamiento corto y escalonado al entrar en pantalla.
- **Camino de desplazamiento:** una línea en diagonal, derivada del ícono, recorre la portada y se va dibujando con el avance del desplazamiento, conectando las secciones y marcando en cuál está la persona.
- **Partículas:** solo en el inicio de la portada, pocas, en rojo y azul, con reacción suave al cursor. Se dibujan en un lienzo liviano y se detienen cuando la sección sale de pantalla.
- **Microinteracciones:** botones, tarjetas y apertura de ventanas flotantes.

Límites: quien tenga activada la preferencia de reducir movimiento ve el sitio sin animaciones ni partículas, con todo el contenido visible. En celular se reduce la cantidad de partículas. Ninguna animación retrasa la lectura ni bloquea un clic. El panel administrativo usa solo microinteracciones.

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
    modal.js              Ventanas flotantes
    motion.js             Animaciones de entrada, camino de desplazamiento y partículas
    home.js               Interacciones de la portada
    vendor/motion.min.js  Librería Motion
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

- El bloque del blog y sus enlaces se ocultan hasta la etapa 5.
- El enlace «Administrar blog» del pie se reemplaza por un enlace discreto a `/admin/`.
- El detalle de cada herramienta, el temario de cada ruta y las modalidades de acceso se abren en ventanas flotantes.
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

Un disparador crea el perfil al crearse la cuenta. Funciones auxiliares `private.app_role()` y `private.is_admin()` (en un esquema que no se expone por la API) (lectura estable, `search_path` vacío) que las etapas siguientes reutilizan en sus reglas.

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

### Preparación para Mercado Pago

En esta etapa no se crea nada de pagos. Se deja decidido cómo se hará en la etapa 3 para que la base no lo impida: el cobro se inicia y se confirma desde funciones de servidor en Supabase, donde se guarda la credencial privada de Mercado Pago; el navegador nunca la ve ni decide si un pago fue aprobado. La etapa 3 tendrá su propia especificación (productos comprables, pedidos, estados del pago, despacho de productos físicos y entrega de productos digitales).

## 9. Login y panel

- `login.html`: formulario de correo y contraseña, enlace «Olvidé mi contraseña», mensajes de error claros sin revelar si un correo existe.
- `restablecer.html`: definir nueva contraseña desde el enlace recibido.
- `admin/index.html`: al cargar, `shell.js` pide la sesión y el perfil. Sin sesión o con cuenta inactiva redirige al login. Con sesión muestra el menú lateral: Inicio, Productos, Pedidos, CRM, Blog, Campañas y Usuarios; los cinco del medio aparecen como «Próximamente». Usuarios lo ve solo el administrador y en esta etapa lista los perfiles existentes.
- La guarda del navegador es comodidad; la protección real son las reglas de la base.

## 10. Lo existente

- **Estudio de campañas:** se copia tal cual funciona hoy (datos locales) y se le aplica el nuevo aspecto. Se identifica como demostración.
- **Blog:** no se copia en esta etapa. Sus tres artículos iniciales se conservan en el repositorio para migrarlos en la etapa 5.
- **`supabase.sql` de ChatGPT:** no se aplica. Su modelo de espacios de trabajo se retoma en la etapa 6.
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
5. Ventanas flotantes: abrir, cerrar con Escape y tocando fuera, retorno del foco.
6. Movimiento: con la preferencia de reducir movimiento activada, todo el contenido es visible y nada se anima; el desplazamiento se mantiene fluido en celular.
7. Vista previa para Camilo antes de publicar.

## 13. Entregables

- Carpeta `site/` lista para subir a un hosting estático.
- Migraciones SQL aplicadas y guardadas en `supabase/migrations/`.
- Guía breve en español: cómo entrar, cómo invitar a una persona y asignarle rol, cómo publicar.

# Decisiones de Camilo aún no construidas

Tomadas el 2026-11-12 en los comentarios de la vista previa. La portada ya las muestra; falta lo que sigue.

- **Estudio de campañas de pago.** Gratis por 7 días, luego $2.480 (falta confirmar: ¿al mes?, ¿IVA incluido?). Falta: registrar el inicio de la prueba por cuenta; cobro y bloqueo al vencer (etapa de Mercado Pago); guardar campañas en la cuenta (etapa del estudio real). Mientras no exista el cobro, la portada dice que no está activo.
- **Cursos en línea.** Ocho cursos para PyMES, hoy «Próximamente» con contenido propuesto. Falta: la plataforma de cursos (clases, avance, acceso por plan) y el contenido real.
- **Área de miembros.** Gratis para empezar y Plan Cursos a $9.870 al mes, cancelable cuando quiera. Falta: suscripción mensual con Mercado Pago y cancelación desde «Mi cuenta». Falta confirmar qué incluye exactamente el plan gratis.
- **Aduanas.** Se agregaron accesos oficiales (Aduanas, ProChile). Falta confirmar si Camilo quiere además ofrecer un servicio propio de importación y exportación.
- **Quiénes somos.** Texto propuesto sin datos de la empresa; Camilo debe ajustarlo con su historia real.
- **Slider del inicio (2026-11-15).** Camilo pidió quitar las franjas diagonales del inicio (le preocupa el parecido con una marca registrada de ropa deportiva) y poner un slider con eventos para emprendedores y artículos del blog publicados desde el panel. Hecho: franjas del inicio eliminadas y slider funcionando con tres novedades fijas. Falta (propuesto en el hilo, espera su confirmación): tablas `events` y `posts`, secciones Eventos y Blog en el panel con imagen de portada, página de artículo, y que el slider lea lo publicado. Falta decidir si se quitan también las franjas del bloque del estudio, de «Quiénes somos», de la franja de información y de las páginas de entrada.
- **Estudio real, pagos, pruebas y CRM (2026-11-15).** Camilo pidió: sacar el estudio del modo demo, cobrar con Mercado Pago, probar cuentas (incluido Google) y probar el panel con clientes, CRM de análisis, envío de correo de marketing y gestión de contactos. Hecho: el estudio guarda campañas y contactos en la cuenta (tabla `studio_data`), sin datos de ejemplo. Falta: Mercado Pago (necesita credenciales de Camilo como secreto en Supabase y confirmar período del precio); Google (necesita la credencial de Google Cloud); CRM de análisis y correo de marketing (sin construir; requiere diseño y un servicio de envío).

## Respuestas de Camilo, 2026-11-15

- Slider: los campos del evento sirven; habrá eventos propios y de terceros; el blog debe quedar listo para subir contenido.
- Franjas diagonales: quitarlas de todo el sitio. Hecho (no queda ninguna forma inclinada; en su lugar va el ícono de la marca como marca de agua).
- Aduanas: por ahora solo accesos oficiales. Plan gratis: queda como está. Quiénes somos y datos legales de la política: sin cambios por ahora.
- CRM: primero clientes nuevos, luego recurrencia. Correo de marketing solo a quienes aceptaron novedades.
- Orden aprobado: 1 Mercado Pago (dice haber guardado el token en Supabase) · 2 Eventos y blog · 3 CRM · 4 Correo de marketing · 5 Cursos y Plan Cursos.
- Sigue sin confirmar: si los $2.480 del estudio son mensuales.

## 2026-11-29 · Nueva home: 56GO empresa madre

Decidido por Camilo:
- 56GO es la empresa madre. 128 Pixeles es un producto de 56GO.
- El CRM construido para LEDIA se adapta como servicio de 56GO, freemium (parte gratis, funciones pagadas).
- Home según su boceto: hero con slider de promos o blog, tres caminos fijos (empresa digital, herramientas, cursos), planes web $97.000 (sitio + dominio + hosting, 1 año) y $197.000 (sitio con CRM administrable), 128 Pixeles «Transforma tu tele en un punto de publicidad» desde $2.990 al mes.
- Información oficial y aduanas pasan a `recursos.html`. El área de miembros sale de la home; Plan Cursos queda en una línea dentro de Cursos.
- El sitio se publicará en Azure.

Pendiente de Camilo:
- Número de WhatsApp para los botones de contacto.
- Valor de renovación desde el segundo año de los planes web (la home promete enviarlo por escrito antes de pagar).
- ¿El plan de $197.000 incluye dominio y hosting por un año, igual que el de $97.000?
- Precio del CRM Pro y qué funciones quedan gratis.
- Descargar las 4 fotos de Freepik (ver `site/assets/img/LEEME.txt`).
- Testimonios o trabajos reales para mostrar (no se inventan).

## 2026-11-29 · Contacto y renovación

- WhatsApp de contacto: +56 9 3333 9154 (todos los botones del sitio).
- Renovación anual desde el 2.º año: Sitio web $49.000; Sitio con CRM $89.000. Incluye dominio, hosting, https y 2 cambios pequeños al año.
- Planes web: + IVA, mostrando también el total con IVA (Ley 19.496 art. 30). Suscripciones (128 Pixeles, Estudio, Cursos): IVA incluido.
- Precios mensuales con IVA incluido (ajustados el 29-11-2026 para mantener el neto): Estudio $4.590 (antes $3.840), 128 Pixeles desde $3.590 (antes $2.990), Plan Cursos $11.790 (antes $9.870). El cobro del estudio en Supabase (`app_settings.studio_price_clp`) quedó en 4590.

## Propuesta Ecosistema LA en el sitio (29-11-2026)

- Ecosistema LA ya tiene hosting: la propuesta ya no incluye hosting. Mantención baja a $180.000 + IVA al año y el valor de referencia queda en $3.110.000 + IVA en 3 años (estimación por confirmar).
- Se quitó la charla de 10 minutos de la contraparte en eventos; queda el stand o mesa en cada evento.
- La propuesta se publica en `propuesta.html` con código de acceso de 10 días (ver guía).

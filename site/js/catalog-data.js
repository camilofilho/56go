// Content of the home page: online courses and official information sources.
// After editing, run `npm run prerender` so the copy written into index.html stays in step.

// Courses are in preparation: there is no enrolment, video or certificate yet.
// `topics` is the proposed content, shown in each course's floating window.
export const COURSES = [
  { id: 'administracion', name: 'Introducción a la administración de empresas para PyMES',
    summary: 'Las bases para ordenar tu negocio: qué hacer, quién lo hace y con qué recursos.',
    topics: ['Cómo se organiza una empresa pequeña', 'Planificar, ejecutar y revisar', 'Costos, precios y punto de equilibrio', 'Formalización y obligaciones básicas en Chile'] },
  { id: 'marketing', name: 'Marketing para PyMES',
    summary: 'Cómo dar a conocer lo que haces y llegar a las personas correctas.',
    topics: ['Conocer a tu cliente y tu propuesta de valor', 'Marketing digital y tradicional, cuándo usar cada uno', 'Planificar una campaña con presupuesto acotado', 'Medir qué funcionó'] },
  { id: 'contabilidad', name: 'Contabilidad para PyMES',
    summary: 'Entiende tus números para decidir mejor, sin ser contador.',
    topics: ['Ingresos, gastos y flujo de caja', 'Documentos tributarios e IVA', 'Leer un estado de resultados simple', 'Qué pedirle a tu contador'] },
  { id: 'ventas', name: 'Ventas para PyMES',
    summary: 'Un proceso de venta ordenado, desde el primer contacto hasta el cierre.',
    topics: ['Prospectar y calificar clientes', 'Cotizar y presentar una oferta', 'Manejar objeciones y cerrar', 'Seguimiento y venta repetida'] },
  { id: 'atencion', name: 'Atención al cliente para PyMES',
    summary: 'Responder bien, resolver problemas y cuidar la relación con quien te compra.',
    topics: ['Canales de atención y tiempos de respuesta', 'Reclamos: cómo recibirlos y resolverlos', 'Derechos del consumidor en Chile', 'Convertir una mala experiencia en una buena'] },
  { id: 'wow', name: 'Efecto WOW para PyMES',
    summary: 'Detalles que hacen que un cliente te recuerde y te recomiende.',
    topics: ['Qué es una experiencia memorable', 'Momentos clave del recorrido del cliente', 'Ideas de bajo costo para sorprender', 'Pedir y aprovechar recomendaciones'] },
  { id: 'rrhh', name: 'Recursos humanos para PyMES',
    summary: 'Contratar, organizar y motivar a tu equipo cuando el negocio empieza a crecer.',
    topics: ['Definir cargos y responsabilidades', 'Reclutar y seleccionar', 'Contratos y obligaciones laborales básicas en Chile', 'Clima, feedback y desarrollo del equipo'] },
  { id: 'ia', name: 'IA para PyMES',
    summary: 'Usos prácticos de la inteligencia artificial en el trabajo diario de un negocio.',
    topics: ['Qué puede y qué no puede hacer la IA', 'Redactar, resumir y responder más rápido', 'Ideas y contenidos para marketing', 'Cuidado de los datos y revisión humana'] },
];

// Official sources only. 56GO links to them; it does not show their data or act on their behalf.
export const SOURCES = [
  { name: 'Indicadores económicos', summary: 'Series e indicadores en el Banco Central de Chile.',
    links: [['Ir al Banco Central', 'https://www.bcentral.cl/']] },
  { name: 'Información tributaria', summary: 'Fechas, valores y trámites vigentes directamente en el SII.',
    links: [['Ir al SII', 'https://www.sii.cl/']] },
  { name: 'Fondos y concursos', summary: 'Convocatorias y requisitos en los portales oficiales.',
    links: [['Sercotec', 'https://www.sercotec.cl/'], ['Corfo', 'https://www.corfo.cl/']] },
  { name: 'Comercio exterior y aduanas', summary: 'Requisitos, aranceles y trámites para importar y exportar.',
    links: [['Servicio Nacional de Aduanas', 'https://www.aduana.cl/'], ['ProChile', 'https://www.prochile.gob.cl/']] },
  { name: 'Guías de trámites', summary: 'Orientación sobre servicios y trámites del Estado.',
    links: [['Ir a ChileAtiende', 'https://www.chileatiende.gob.cl/']] },
];

// How visitors reach 56GO. While `whatsapp` is empty every contact button opens an email instead.
// Fill it with the number in international format, digits only (for example '56912345678').
export const CONTACT = {
  whatsapp: '56933339154',
  email: 'mi56go@gmail.com',
};

// Link for a contact button. `topic` becomes the first line of the message the visitor sends.
export function contactHref(topic = 'Quiero un diagnóstico gratis para mi negocio') {
  const text = `Hola 56GO. ${topic}.`;
  if (CONTACT.whatsapp) return `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;
  return `mailto:${CONTACT.email}?subject=${encodeURIComponent(topic)}&body=${encodeURIComponent(text)}`;
}

// Social networks shown on the home page. A network with an empty url is left out.
export const SOCIAL = {
  instagram: { handle: '56go_chile', url: 'https://www.instagram.com/56go_chile/' },
  youtube: { name: '@mi56go', url: 'https://www.youtube.com/@mi56go' },
};

// Portfolio (portafolio.html and the home highlights). `url` empty → the card offers a demo by WhatsApp.
// `kind` picks the cover icon; `highlight` puts the item on the home page.
export const PORTFOLIO = {
  webs: [
    { name: '128 Pixeles', kind: 'screen', url: 'https://128pixeles.com', domain: '128pixeles.com', highlight: true,
      summary: 'El sitio de nuestro producto para pantallas: qué hace, planes y prueba gratis.' },
    { name: 'LEDIA', kind: 'store', url: 'https://lediapantallas.cl', domain: 'lediapantallas.cl',
      summary: 'Venta de pantallas LED para exterior, interior y canchas, con asesoría, instalación y un CRM para seguir a cada cliente.' },
    { name: 'Publicidad en Pantallas LED', kind: 'market', url: 'https://publicidadenpantallasled.cl', domain: 'publicidadenpantallasled.cl', highlight: true,
      summary: 'Un marketplace para arrendar espacios de publicidad en pantallas LED.' },
    { name: 'Awura', kind: 'social', url: 'https://miawura.com', domain: 'miawura.com',
      summary: 'Red social de crecimiento personal que mide la constancia, con un círculo privado, un equipo de apoyo y una audiencia.' },
    { name: 'Páginas para servicios puntuales', kind: 'pages', url: '', domain: '',
      sites: [
        { name: 'Manual de Gestión de Personas · SMFC Publicidad', url: 'https://firebrick-crow-531659.hostingersite.com/' },
        { name: 'Libreta de Marketing: curso con 30 lecciones', url: 'https://sienna-falcon-621095.hostingersite.com/' },
      ],
      summary: 'Sitios rápidos con dominio temporal para probar una idea o un servicio antes de invertir en uno propio.' },
  ],
  products: [
    { name: '128 Pixeles Signage', kind: 'signage', url: 'index.html#pantallas', highlight: true,
      summary: 'Elige qué se muestra en tus pantallas y teles desde el celular. Los reproductores para PC y Android se encienden y apagan solos.' },
    { name: 'Marcador para canchas', kind: 'score', url: '',
      summary: 'Marcador en pantalla LED con consola de control, logos de los equipos, goles animados, VAR y franja de auspiciadores.' },
    { name: 'CRM administrable', kind: 'crm', url: 'index.html#herramientas', tag: 'Próximamente',
      summary: 'Clientes, ventas y seguimiento en un solo panel. Partes gratis y pagas por más funciones cuando crezcas.' },
    { name: 'Estudio de campañas 56GO', kind: 'campaign', url: 'index.html#estudio', highlight: true,
      summary: 'Planifica campañas en Google, Meta, TikTok y en terreno, y prepara el contenido en un solo lugar.' },
    { name: 'Buscador de Mercado Público', kind: 'search', url: '',
      summary: 'Busca y analiza productos en Mercado Público para encontrar qué le puedes vender al Estado.' },
    { name: 'Juego de amor: Mi Plan Contigo', kind: 'heart', url: 'https://darksalmon-opossum-558354.hostingersite.com/', domain: 'Mi Plan Contigo', tag: 'Nuestro favorito',
      summary: 'Un juego interactivo para descubrir en pareja el plan perfecto, con opción de guardarlo, compartirlo o jugar otra vez.' },
  ],
};

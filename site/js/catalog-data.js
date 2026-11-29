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

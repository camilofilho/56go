// Content of the home page catalog. Ported from the original 56GO site.
// status: 'available' = there is a demo today; 'soon' = proposed, not yet usable.
export const CATEGORIES = ['Ventas', 'Gestión', 'Finanzas', 'Marketing'];

export const TOOLS = [
  { id: 'cotizador', name: 'Cotizador en PDF', category: 'Ventas', plan: 'Gratis', status: 'soon',
    summary: 'Arma una cotización con tu logo y déjala lista para compartir.',
    detail: ['Datos de tu negocio y del cliente', 'Productos, cantidades y precios', 'Exportación de una cotización en PDF'] },
  { id: 'catalogo', name: 'Catálogo por WhatsApp', category: 'Ventas', plan: 'De pago', status: 'soon',
    summary: 'Tus productos, sus precios y un camino simple para hacer pedidos.',
    detail: ['Catálogo con fotos y precios', 'Selección de productos', 'Pedido preparado para enviar por WhatsApp'] },
  { id: 'agenda', name: 'Agenda de horas', category: 'Gestión', plan: 'De pago', status: 'soon',
    summary: 'Un espacio para organizar reservas y horarios de atención.',
    detail: ['Disponibilidad de servicios y horarios', 'Reserva de horas por clientes', 'Recordatorios de citas'] },
  { id: 'inventario', name: 'Control de inventario', category: 'Gestión', plan: 'De pago', status: 'soon',
    summary: 'Ordena tus productos, entradas, salidas y niveles de stock.',
    detail: ['Ficha de productos', 'Registro de entradas y salidas', 'Alertas de stock bajo'] },
  { id: 'calculadora', name: 'Calculadora de IVA y honorarios', category: 'Finanzas', plan: 'Gratis', status: 'soon',
    summary: 'Calcula montos netos, brutos y retenciones sin planillas.',
    detail: ['Cálculos de neto e impuestos', 'Desglose de montos brutos', 'Retención según período y normativa vigente'] },
  { id: 'caja', name: 'Flujo de caja simple', category: 'Finanzas', plan: 'Gratis', status: 'soon',
    summary: 'Mira lo que entra, lo que sale y cómo termina el mes.',
    detail: ['Registro de ingresos y gastos', 'Categorías de movimientos', 'Resumen mensual y saldo'] },
  { id: 'qr', name: 'Generador de códigos QR', category: 'Marketing', plan: 'Gratis', status: 'soon',
    summary: 'Un acceso rápido a tu menú, tu sitio o la información de tu negocio.',
    detail: ['Códigos para enlaces y textos', 'Vista previa y descarga', 'Uso en material impreso'] },
  { id: 'planificador', name: 'Estudio de campañas', category: 'Marketing', plan: 'De pago', status: 'available',
    summary: 'Prepara campañas, diseña contenido y organiza fechas en un solo lugar.',
    detail: ['Campañas por rubro y objetivo', 'Editor de imágenes y calendario', 'Contactos vinculados a campañas'] },
  { id: 'web', name: 'Página web de una sección', category: 'Marketing', plan: 'De pago', status: 'soon',
    summary: 'Una presentación sencilla para mostrar tu negocio y cómo contactarte.',
    detail: ['Presentación de productos o servicios', 'Botones de contacto', 'Diseño adaptable a celulares y dominio propio'] },
];

export const ROUTES = [
  { id: 'primeros-pasos', name: 'Primeros pasos digitales',
    summary: 'Para empezar a usar el computador o el celular como herramienta de trabajo.',
    lessons: [['Correo, nube y contraseñas seguras', 12], ['Documentos y planillas básicas', 18], ['Trámites en línea: SII y ClaveÚnica', 15], ['Cobrar y pagar por transferencia', 10]] },
  { id: 'vende-por-internet', name: 'Vende por internet',
    summary: 'Para negocios que ya funcionan y quieren llegar a más clientes.',
    lessons: [['Tu negocio en Google Maps y redes', 10], ['Fotos de producto con el celular', 14], ['WhatsApp Business para vender', 16], ['Despachos y medios de pago', 15]] },
  { id: 'ia-practica', name: 'IA práctica para tu negocio',
    summary: 'Asistentes de inteligencia artificial para tareas reales, sin tecnicismos.',
    lessons: [['Qué puede y qué no puede hacer la IA', 10], ['Escribir textos y respuestas a clientes', 14], ['Ordenar datos y planillas con IA', 16], ['Cuidar la información de tu empresa', 12]] },
];

export const SOURCES = [
  { name: 'Indicadores económicos', summary: 'Series e indicadores en el Banco Central de Chile.',
    links: [['Ir al Banco Central', 'https://www.bcentral.cl/']] },
  { name: 'Información tributaria', summary: 'Fechas, valores y trámites vigentes directamente en el SII.',
    links: [['Ir al SII', 'https://www.sii.cl/']] },
  { name: 'Fondos y concursos', summary: 'Convocatorias y requisitos en los portales oficiales.',
    links: [['Sercotec', 'https://www.sercotec.cl/'], ['Corfo', 'https://www.corfo.cl/']] },
  { name: 'Guías de trámites', summary: 'Orientación sobre servicios y trámites del Estado.',
    links: [['Ir a ChileAtiende', 'https://www.chileatiende.gob.cl/']] },
];

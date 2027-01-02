import { existsSync, statSync } from 'node:fs';
import { INFORMATIVA } from '../lib/mode';

/** Contacto y textos generales. Precios, medidas y paquetes: src/lib/catalog.ts */
export const CONTACT = {
  phoneDisplay: '81 2583 1960',
  phoneIntl: '+528125831960',
  whatsapp: '528125831960',
  email: 'polymarts.mty@gmail.com',
  city: 'Monterrey, Nuevo León, México',
  facebook: 'https://www.facebook.com/61564820678386',
  url: 'https://polymarts.com',
};

export const waLink = (text = 'Hola, PolyMart. Me interesa cotizar charolas para mi operación.') =>
  `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;

export const mailLink = (subject: string, lines: string[]) =>
  `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\r\n'))}`;
/** Correo para áreas de compras, con los campos que hacen falta para cotizar. */
export const corporateMail = mailLink('Solicitud de cotización corporativa de charolas', INFORMATIVA ? [
  'Hola, PolyMart. Solicito una cotización con estos datos:', '',
  'Tamaños (chica 10 × 14, mediana 12 × 16, grande 14 × 18):', 'Colores:', 'Número de piezas o cajas:', 'Fecha en que se necesitan:', '¿Requiere factura? (sí / no):',
] : [
  'Hola, PolyMart. Solicito una cotización con estos datos:', '',
  'Empresa:', 'Nombre y puesto:', 'Teléfono:', '',
  'Tamaños (chica 10 × 14, mediana 12 × 16, grande 14 × 18):', 'Colores:', 'Número de piezas o cajas:', '',
  'Lugar de entrega:', 'Fecha en que se necesitan:', '¿Requiere factura? (sí / no):', 'Comentarios:',
]);

/** Lo que pide ese correo, para describirlo en las páginas. */
export const CORPORATE_FIELDS = INFORMATIVA ? 'tamaños, piezas, color, fecha y factura' : 'empresa, tamaños, piezas, color, lugar, fecha y factura';
/** Cómo pedir factura. En la versión informativa no se invita a mandar datos fiscales. */
export const INVOICE = INFORMATIVA ? 'Te pediremos los datos necesarios al confirmar tu pedido.' : 'Comparte tus datos fiscales por WhatsApp o correo.';

/**
 * Códigos de verificación por etiqueta HTML. Pega solo el valor de `content`
 * que entregan Google Search Console y Bing Webmaster Tools. No son secretos.
 */
export const VERIFICATION = { google: '', bing: '' };

/** Los botones aparecen cuando existe el archivo en public/catalogo/. */
const pdf = (path: string) => existsSync(`public/${path}`)
  ? { href: `/${path}`, size: `${(statSync(`public/${path}`).size / 1e6).toFixed(1)} MB` }
  : null;
export const CATALOG_PDF = pdf('catalogo/PolyMart-Catalogo-Charolas-2027.pdf');
export const CATALOG_MOBILE_PDF = pdf('catalogo/PolyMart-Catalogo-2027-WhatsApp.pdf');
export const CATALOG_3D_PDF = pdf('catalogo/PolyMart-3D-Catalogo-2027.pdf');

export const NAV = [
  { href: '/catalogo/', label: 'Catálogo interactivo' },
  { href: '/productos/', label: 'Productos' },
  { href: '/soluciones/', label: 'Soluciones' },
  { href: '/soluciones/paquetes/', label: 'Paquetes' },
  { href: '/nosotros/', label: 'Nosotros' },
];
export const NAV_MORE = [
  { href: '/galeria/', label: 'Galería' },
  { href: '/preguntas-frecuentes/', label: 'Preguntas frecuentes' },
  { href: '/cotizacion/', label: 'Cotización' },
];

/** Segunda tienda, en /3d/. Usa los mismos canales de contacto. */
export const NAV_3D = [
  { href: '/3d/catalogo/', label: 'Catálogo 3D' },
  { href: '/3d/personalizados/', label: 'A tu medida' },
  { href: '/3d/empresas/', label: 'Para empresas' },
  { href: '/3d/preguntas/', label: 'Cómo funciona' },
];
export const WA_3D = 'Hola, PolyMart 3D. Me interesa cotizar una pieza impresa en 3D.';

export const LANDINGS = [
  { href: '/productos/charola-chica-10x14/', label: 'Charola chica 10 × 14”' },
  { href: '/productos/charola-mediana-12x16/', label: 'Charola mediana 12 × 16”' },
  { href: '/productos/charola-grande-14x18/', label: 'Charola grande 14 × 18”' },
  { href: '/soluciones/restaurantes-y-cafeterias/', label: 'Restaurantes y cafeterías' },
  { href: '/soluciones/comedores-industriales/', label: 'Comedores industriales' },
  { href: '/charolas-por-mayoreo/', label: 'Charolas por mayoreo' },
  { href: '/charolas-monterrey/', label: 'Charolas en Monterrey' },
];

/** Fecha visible del aviso de privacidad. Cámbiala con cada modificación. */
export const PRIVACY_DATE = '30 de diciembre de 2026';

export const PRICE_NOTE = 'Precios de referencia 2027 con IVA incluido. Venta a partir de una caja completa, sin piezas sueltas. El precio final depende de cotización, disponibilidad, volumen y configuración del pedido.';
export const COLOR_NOTE = 'Disponibilidad de colores sujeta a inventario.';
export const SPECIAL_NOTE = 'Colores especiales bajo pedido a partir de 504 piezas del mismo color especial, combinando tamaños en cajas completas, sujetos a confirmación y condiciones comerciales vigentes.';

export const FEATURES = [
  { title: 'Antiderrapante', text: 'Mayor estabilidad al transportar alimentos y bebidas.' },
  { title: 'Resistente', text: 'Para el ritmo de operaciones comerciales.' },
  { title: 'Apilable', text: 'Facilita el almacenamiento y la organización.' },
  { title: 'Fácil de limpiar', text: 'Para una operación práctica y continua.' },
  { title: 'Ligera', text: 'Fácil manejo durante el servicio.' },
  { title: 'Uso continuo', text: 'Acompaña el ritmo diario de restaurantes, cafeterías y comedores.' },
];

/** `pkg` es la sugerencia del sitio para empezar; esa relación no viene del catálogo. */
export const APPLICATIONS: { id: string; name: string; text: string; pkg: string; page?: string }[] = [
  { id: 'restaurantes', name: 'Restaurantes', text: 'Servicio continuo y presentación profesional.', pkg: 'operacion-mixto', page: '/soluciones/restaurantes-y-cafeterias/' },
  { id: 'cafeterias', name: 'Cafeterías', text: 'Agilidad en servicio y fácil manejo.', pkg: 'base-chico', page: '/soluciones/restaurantes-y-cafeterias/' },
  { id: 'food-courts', name: 'Food courts', text: 'Para operaciones de alta rotación.', pkg: 'rotacion-alfa' },
  { id: 'comedores-industriales', name: 'Comedores industriales', text: 'Soluciones escalables para operaciones de alto volumen.', pkg: 'comedor-industrial', page: '/soluciones/comedores-industriales/' },
  { id: 'hospitales-universidades', name: 'Hospitales y universidades', text: 'Estandarización para servicios institucionales.', pkg: 'base-mediano' },
  { id: 'catering-eventos', name: 'Catering y eventos', text: 'Flexibilidad para operaciones temporales o de gran demanda.', pkg: 'operacion-total' },
];

export const FAQ = [
  { q: '¿Cuántas piezas trae cada caja?', a: 'Las charolas chica y mediana se manejan en cajas de 24 piezas. La grande, en cajas de 12. La compra mínima es una caja completa; no vendemos piezas sueltas.' },
  { q: '¿Se pueden pedir colores especiales?', a: 'Sí, desde 504 piezas del mismo color especial. Se pueden combinar tamaños en cajas completas, sujeto a confirmación.' },
  { q: '¿Los precios publicados son finales?', a: 'Son precios de referencia con IVA incluido. El precio final depende de la cotización, la disponibilidad, el volumen y la configuración de tu pedido.' },
  { q: '¿Generan factura?', a: `Sí. ${INVOICE}` },
  { q: '¿Entregan el mismo día?', a: 'Por el momento no. En Monterrey, la entrega mínima es de un día después de la compra para pedidos realizados antes de las 2:00 p. m., según el inventario disponible.' },
  { q: '¿Cuál es el tiempo de entrega?', a: 'Depende del volumen del pedido y de la disponibilidad de inventario. Escríbenos para confirmarlo.' },
  { q: '¿Qué formas de pago aceptan?', a: 'Transferencia bancaria y efectivo. Confírmalo al momento de hacer tu pedido.' },
  { q: '¿Atienden pedidos grandes?', a: 'Sí. Hay configuraciones desde una caja hasta 360 piezas y cotizaciones especiales por volumen para operaciones que requieren cientos de piezas.' },
];

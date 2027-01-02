/**
 * Catálogo de PolyMart 3D. Datos públicos: sin precios, costos, tiempos ni capacidad.
 * Solo entran diseños propios o con licencia de venta confirmada (ver `rights`).
 * Las medidas son nominales de diseño; ninguna pieza tiene todavía prueba física.
 */
export const CATALOG_3D_VERSION = '3D-2027.1';

export const CATEGORIES = [
  { id: 'hogar', name: 'Hogar y organización', short: 'Hogar', tone: 'sand', text: 'Orden para la entrada, los cajones y las paredes.' },
  { id: 'cocina', name: 'Cocina', short: 'Cocina', tone: 'clay', text: 'Apoyos para la barra, sin contacto con alimentos.' },
  { id: 'bano', name: 'Baño', short: 'Baño', tone: 'sky', text: 'Piezas sencillas de lavabo que se desarman para limpiarlas.' },
  { id: 'oficina', name: 'Oficina y escritorio', short: 'Oficina', tone: 'mist', text: 'Plumas, cables, celular y audífonos en su lugar.' },
  { id: 'decoracion', name: 'Decoración', short: 'Decoración', tone: 'sage', text: 'Formas con relieve para plantas y flores secas.' },
  { id: 'taller', name: 'Herramientas y taller', short: 'Taller', tone: 'steel', text: 'Puntas, desarmadores y tornillería a la vista.' },
  { id: 'llaveros', name: 'Llaveros y fidgets', short: 'Llaveros', tone: 'sun', text: 'Nombres, piezas móviles y recuerdos pequeños.' },
  { id: 'regalos', name: 'Regalos', short: 'Regalos', tone: 'rose', text: 'Cajas y marcos para entregar algo con intención.' },
  { id: 'deporte', name: 'Deporte y medallas', short: 'Deporte', tone: 'lime', text: 'Para colgar y exhibir lo que costó entrenar.' },
  { id: 'moldes', name: 'Masters y moldes', short: 'Moldes', tone: 'stone', text: 'Positivos y cajas para quienes desarrollan sus propios moldes.' },
  { id: 'empresas', name: 'Empresas y mostrador', short: 'Empresas', tone: 'navy', text: 'Señalización, exhibición y atención en punto de venta.' },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]['id'];

export const COLORS_3D = [
  { id: 'blanco', name: 'Blanco', hex: '#eceae4' },
  { id: 'negro', name: 'Negro', hex: '#23262a' },
  { id: 'gris', name: 'Gris', hex: '#8d9398' },
  { id: 'otro', name: 'Otro color', hex: '' },
] as const;
export type Color3D = (typeof COLORS_3D)[number]['id'];

export interface Product3D {
  sku: string; slug: string; name: string; category: CategoryId;
  /** Qué resuelve, en una frase. */
  lead: string;
  /** Ancho × fondo × alto en mm de la pieza principal. */
  size: [number, number, number];
  includes: string;
  details: string[];
  /** Presentaciones a elegir. La primera es la predeterminada. */
  options?: string[];
  /** Texto que la persona puede pedir en la pieza. */
  custom?: { label: string; max: number; example: string };
  /** Color de portada en el catálogo. */
  cover: Exclude<Color3D, 'otro'>;
  limits?: string;
  rights: { type: 'propio' | 'licencia'; author: string; license: string; url: string | null };
}

const OWN: Product3D['rights'] = { type: 'propio', author: 'PolyMart 3D', license: 'Diseño propio', url: null };
const WALL = 'La fijación a la pared no está incluida. El peso que soporta se define después de probar la pieza.';
const DRY = 'Uso interior y seco, lejos de fuentes de calor.';
const MOLD = 'Pensado para materiales que curan a temperatura ambiente. No usar con cera caliente, fuego ni alimentos.';
type Seed = Omit<Product3D, 'rights' | 'slug'> & { slug?: string };
const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const SEEDS: Seed[] = [
  { sku: 'HO-01', name: 'Vaciabolsillos Charola', category: 'hogar', cover: 'negro', size: [174, 129, 20], includes: 'Una charola', lead: 'Llaves, monedas y cartera en un solo lugar junto a la puerta.', details: ['Proporciones de charola con esquinas redondas', 'Fondo con relieve tejido', 'Borde bajo para tomar las cosas con una mano'] },
  { sku: 'HO-02', name: 'Ganchos Arco', category: 'hogar', cover: 'blanco', size: [38, 36, 62], includes: 'Juego de tres ganchos', lead: 'Tres ganchos de pared con remate en arco para llaves, gorras o bolsas ligeras.', details: ['Respaldo plano para adhesivo de montaje', 'Punta redondeada que no marca la tela', 'Se alinean solos o en grupo'], options: ['Juego de 3', 'Juego de 6'], limits: WALL },
  { sku: 'HO-03', name: 'Módulos para cajón', category: 'hogar', cover: 'gris', size: [119, 119, 45], includes: 'Cuatro módulos: uno grande, uno mediano y dos chicos', lead: 'Cajas abiertas que embonan entre sí para dividir un cajón a tu medida.', details: ['Cuadrícula de 60 mm: se combinan sin dejar huecos', 'Esquinas internas redondas, fáciles de vaciar', 'Dinos el interior de tu cajón y proponemos el acomodo'], options: ['Juego de 4 módulos', 'Solo módulo 120 × 120', 'Solo módulo 60 × 120', 'Solo módulo 60 × 60', 'Acomodo para mi cajón'] },
  { sku: 'HO-04', name: 'Repisa de entrada', category: 'hogar', cover: 'blanco', size: [220, 64, 70], includes: 'Una repisa con cinco ganchos', lead: 'Una repisa angosta arriba y cinco ganchos abajo para salir sin buscar las llaves.', details: ['Borde perimetral para que nada ruede', 'Cinco ganchos ocultos bajo la repisa', 'Se pide con o sin perforaciones'], options: ['Con perforaciones', 'Sin perforaciones'], limits: WALL },
  { sku: 'CO-01', name: 'Atril de cocina', category: 'cocina', cover: 'gris', size: [190, 127, 178], includes: 'Un atril de una pieza', lead: 'Sostiene la tableta o el recetario a la vista mientras cocinas.', details: ['Respaldo inclinado con ventanas verticales', 'Canal frontal para tableta o libro delgado', 'Pata trasera integrada'], limits: 'Mantener lejos de la estufa y el horno. No apto para contacto con alimentos.' },
  { sku: 'CO-02', name: 'Servilletero Arcos', category: 'cocina', cover: 'blanco', size: [140, 58, 109], includes: 'Un servilletero', lead: 'Arcos concéntricos que sostienen las servilletas en la mesa o la barra.', details: ['Dos caras iguales', 'Base ancha de esquinas redondas', 'Combina con el marco y el pedestal de la misma familia'], limits: 'Para servilletas de papel. No apto para contacto con alimentos ni calor.' },
  { sku: 'BA-01', name: 'Portacepillos Onda', category: 'bano', cover: 'blanco', size: [83, 83, 96], includes: 'Vaso y tapa', lead: 'Vaso ondulado con tapa de cuatro espacios que se retira para limpiar.', details: ['Tapa suelta: se enjuaga por separado', 'Orificio central de ventilación', 'Paredes con relieve vertical'], limits: 'Lavar con agua fría o tibia. No meter al lavavajillas.' },
  { sku: 'BA-02', name: 'Jabonera con rejilla', category: 'bano', cover: 'gris', size: [123, 83, 20], includes: 'Base y rejilla', lead: 'La rejilla levanta el jabón y el agua cae a la base.', details: ['Dos piezas que se separan para enjuagar', 'Rejilla con ranuras largas', 'Forma de charola pequeña'], limits: 'Lavar con agua fría o tibia. No meter al lavavajillas.' },
  { sku: 'OF-01', name: 'Portaplumas Onda', category: 'oficina', cover: 'blanco', size: [84, 84, 102], includes: 'Un portaplumas', lead: 'Un vaso de ondas giradas que cambia según la luz y guarda plumas y tijeras.', details: ['Relieve continuo de abajo hacia arriba', 'Interior amplio', 'Hace juego con la caja Onda'] },
  { sku: 'OF-02', name: 'Soporte de celular Arco', category: 'oficina', cover: 'negro', size: [72, 96, 103], includes: 'Un soporte de una pieza', lead: 'Deja el celular inclinado para videollamadas, con paso para el cable.', details: ['Ranura inferior para conectar el cargador', 'Base larga que equilibra el teléfono', 'Comparte modelo y funda para revisar el ajuste'] },
  { sku: 'OF-03', name: 'Organizador de cables', category: 'oficina', cover: 'gris', size: [118, 36, 20], includes: 'Una pieza con cinco canales', lead: 'Cinco canales que detienen los cables en la orilla del escritorio.', details: ['Entrada a presión por arriba', 'Base plana para adhesivo de montaje', 'Canales pensados para cables de hasta 6 mm'], limits: 'No usar con cables de corriente ni extensiones.' },
  { sku: 'OF-04', name: 'Organizador Tres alturas', category: 'oficina', cover: 'blanco', size: [214, 112, 96], includes: 'Un organizador de una pieza', lead: 'Plumas, notas y clips en una sola pieza escalonada.', details: ['Cinco espacios en tres alturas', 'Lo alto queda atrás de la mano y lo chico al frente', 'Paredes redondeadas'] },
  { sku: 'OF-05', name: 'Soporte de audífonos', category: 'oficina', cover: 'negro', size: [104, 112, 228], includes: 'Un soporte de una pieza', lead: 'Una columna curva que sostiene los audífonos de diadema sin ocupar la mesa.', details: ['Apoyo ancho para la diadema', 'Topes que evitan que resbalen', 'Base cuadrada de bajo perfil'] },
  { sku: 'OF-06', name: 'Nombre para escritorio', category: 'oficina', cover: 'negro', size: [229, 42, 29], includes: 'Base y letras', lead: 'Tu nombre, puesto o equipo en letras con volumen.', details: ['Letras a otro color sobre la base', 'El largo cambia según el texto', 'Te mostramos una vista previa antes de imprimir'], custom: { label: 'Nombre o texto', max: 18, example: 'Mariana' } },
  { sku: 'DE-01', name: 'Florero Espiral', category: 'decoracion', cover: 'blanco', size: [106, 107, 190], includes: 'Un florero', lead: 'Un cuerpo en espiral para flores secas y ramas.', details: ['Pliegues continuos de la base a la boca', 'Boca angosta que sostiene los tallos', 'Base plana'], limits: 'Para flores secas. No se ofrece como recipiente para agua.' },
  { sku: 'DE-02', name: 'Maceta Facetas', category: 'decoracion', cover: 'gris', size: [134, 127, 95], includes: 'Maceta y plato', lead: 'Caras inclinadas que alternan luz y sombra, con plato a juego.', details: ['Maceta y plato separados', 'Diez caras por nivel', 'Para suculentas y plantas pequeñas en su envase'], options: ['Sin drenaje', 'Con drenaje'], limits: 'Uso interior. La planta no está incluida.' },
  { sku: 'TA-01', name: 'Escalera para puntas', category: 'taller', cover: 'negro', size: [128, 60, 44], includes: 'Una base', lead: 'Veinticuatro puntas hexagonales de ¼” a la vista, en tres niveles.', details: ['Ocho espacios por nivel', 'Cada fila queda más alta que la anterior', 'Se puede marcar la medida de cada punta'], limits: 'El ajuste se confirma con tus puntas. No incluye herramientas.' },
  { sku: 'TA-02', name: 'Gaveta apilable', category: 'taller', cover: 'gris', size: [104, 150, 71], includes: 'Dos gavetas', lead: 'Frente recortado para sacar tornillería aunque estén apiladas.', details: ['Rieles inferiores que guían el apilado', 'Interior corrido, sin esquinas difíciles', 'Se puede agregar porta etiqueta'], options: ['Juego de 2', 'Juego de 4', 'Una gaveta'] },
  { sku: 'TA-03', name: 'Riel para desarmadores', category: 'taller', cover: 'gris', size: [214, 50, 62], includes: 'Un riel con seis espacios', lead: 'Seis desarmadores colgados de la punta y listos para tomar de frente.', details: ['Ranuras abiertas al frente', 'Perforaciones para tornillo avellanado', 'Refuerzos laterales y central'], limits: WALL },
  { sku: 'LL-01', name: 'Llavero con nombre', category: 'llaveros', cover: 'negro', size: [89, 25, 4], includes: 'Un llavero con el texto que elijas', lead: 'Un nombre en relieve con contorno a su medida.', details: ['Texto a un color y fondo a otro', 'El contorno sigue la forma de las letras', 'Se puede pedir en lotes con nombres distintos'], custom: { label: 'Nombre', max: 12, example: 'Sofía' }, limits: 'La argolla metálica se confirma en la cotización. Contiene piezas pequeñas: no es un juguete.' },
  { sku: 'LL-02', name: 'Fidget Órbita', category: 'llaveros', cover: 'gris', size: [67, 60, 16], includes: 'Una pieza con tres anillos y núcleo', lead: 'Tres anillos que giran uno dentro del otro, con argolla para llevarlo.', details: ['Se imprime ya ensamblado', 'Cada anillo gira sobre su propio eje', 'Cabe en la palma'], limits: 'El giro se valida con la primera pieza impresa. No es un juguete para menores de tres años.' },
  { sku: 'LL-03', name: 'Llavero Mini charola', category: 'llaveros', cover: 'blanco', size: [56, 34, 6], includes: 'Un llavero', lead: 'Una charola PolyMart en miniatura, con su tejido y todo.', details: ['Mismo relieve que el vaciabolsillos', 'Buen detalle para equipos de restaurantes', 'Se puede agregar un texto breve al reverso'], custom: { label: 'Texto al reverso (opcional)', max: 16, example: 'Turno 1' }, limits: 'La argolla metálica se confirma en la cotización. Contiene piezas pequeñas: no es un juguete.' },
  { sku: 'RE-01', name: 'Marco de foto Arco', category: 'regalos', cover: 'blanco', size: [132, 62, 182], includes: 'Un marco con base', lead: 'Un arco de pie para una foto, una ilustración o una dedicatoria.', details: ['La imagen entra por atrás', 'Ventana de 92 × 142 mm', 'Te enviamos la plantilla para recortar tu foto'], limits: 'No incluye cristal ni la imagen.' },
  { sku: 'RE-02', name: 'Caja Onda con tapa', category: 'regalos', cover: 'blanco', size: [98, 98, 79], includes: 'Caja y tapa', lead: 'Caja redonda con tapa para aretes, notas o un detalle envuelto.', details: ['Ondas que coinciden entre tapa y caja', 'Tapa con borde guía', 'Se puede agregar una inicial'], custom: { label: 'Inicial en la tapa (opcional)', max: 2, example: 'M' } },
  { sku: 'DP-01', name: 'Medallero de pared', category: 'deporte', cover: 'negro', size: [240, 29, 66], includes: 'Un medallero con ocho ganchos', lead: 'Ocho ganchos y una frase que sí te represente.', details: ['Frase a otro color, a tu elección', 'Ganchos con punta levantada', 'Se puede repetir en columna para crecer la colección'], custom: { label: 'Frase', max: 16, example: 'Cada kilómetro' }, limits: WALL },
  { sku: 'DP-02', name: 'Pedestal para medalla', category: 'deporte', cover: 'negro', size: [112, 58, 202], includes: 'Un pedestal', lead: 'Un arco para la medalla que no quieres guardar en un cajón.', details: ['Gancho interior para el listón', 'Espacio para medallas de hasta 80 mm', 'Base con lugar para fecha y distancia'], custom: { label: 'Texto en la base (opcional)', max: 22, example: '21K · 1:58:40' }, limits: 'La medalla no está incluida.' },
  { sku: 'MO-01', name: 'Master Arco', category: 'moldes', cover: 'blanco', size: [58, 58, 70], includes: 'Un positivo', lead: 'Positivo estriado para desarrollar tu propio molde de silicón.', details: ['Doce ondas verticales con salida', 'Base plana', 'Se puede ajustar la medida en una versión a tu encargo'], limits: MOLD + ' No incluye silicón ni molde.' },
  { sku: 'MO-02', name: 'Caja de moldeo Arco', category: 'moldes', cover: 'gris', size: [94, 94, 84], includes: 'Una caja', lead: 'Contenedor con salida para colar silicón alrededor del master Arco.', details: ['Interior de 84 a 88 mm de diámetro', 'Paredes de 3 mm', 'Diseñada para el master Arco'], limits: MOLD + ' Se debe probar que no tenga fugas antes de colar.' },
  { sku: 'MO-03', name: 'Master Vaso', category: 'moldes', cover: 'blanco', size: [72, 72, 48], includes: 'Un positivo', lead: 'Positivo de un vaso cónico para piezas decorativas de yeso o concreto.', details: ['Cavidad interior y pared de 6 mm', 'Proporción baja para macetas pequeñas', 'El molde con núcleo se revisa aparte'], limits: MOLD + ' Se entrega el positivo, no la maceta ni el molde.' },
  { sku: 'MO-04', name: 'Placa de textura Tejido', category: 'moldes', cover: 'blanco', size: [126, 126, 6], includes: 'Una placa con borde', lead: 'Imprime un relieve tejido en yeso, arcilla o pasta para modelar.', details: ['Patrón original de PolyMart', 'Borde perimetral que marca el límite', 'Otros patrones bajo encargo'], limits: MOLD },
  { sku: 'PR-01', name: 'Base para tarjeta QR', category: 'empresas', cover: 'negro', size: [96, 34, 19], includes: 'Una base', lead: 'Cambia la tarjeta cuando cambie tu menú, sin cambiar la base.', details: ['Ranura para tarjeta de 90 × 60 mm', 'Una base por mesa o una para caja', 'Se puede agregar el nombre del negocio'], custom: { label: 'Nombre del negocio (opcional)', max: 18, example: 'Café Norte' }, limits: 'La tarjeta y el código QR no están incluidos. El ajuste se confirma con tu tarjeta.' },
  { sku: 'PR-02', name: 'Kit de portaprecios', category: 'empresas', cover: 'negro', size: [45, 22, 12], includes: 'Cinco bases iguales', lead: 'Cinco bases para precios, nombres de producto o números de turno.', details: ['Ranura para cartulina de hasta 1.2 mm', 'Se escriben y se cambian en segundos', 'Se amplía por juegos'], options: ['Juego de 5', 'Juego de 10', 'Juego de 20'], limits: 'Las cartulinas no están incluidas. Mantener separado de los alimentos.' },
  { sku: 'PR-03', name: 'Tarjetero de mostrador', category: 'empresas', cover: 'gris', size: [104, 52, 40], includes: 'Un tarjetero', lead: 'Dos filas de tarjetas de presentación a distinta altura.', details: ['Recorte central para tomarlas fácil', 'Para tarjetas de 90 × 50 mm', 'El frente admite un logotipo autorizado'], custom: { label: 'Texto al frente (opcional)', max: 18, example: 'Ventas' } },
  { sku: 'PR-04', name: 'Números de mesa', category: 'empresas', cover: 'negro', size: [130, 44, 67], includes: 'Un número con base', lead: 'Números de pie que se leen desde la entrada del comedor.', details: ['Uno o dos dígitos', 'Base redondeada que no estorba en la mesa', 'Cotiza la serie completa de tu salón'], custom: { label: 'Números que necesitas', max: 24, example: 'Del 1 al 20' } },
  { sku: 'PR-05', name: 'Exhibidor de tres niveles', category: 'empresas', cover: 'blanco', size: [210, 82, 112], includes: 'Tres puentes', lead: 'Tres puentes que dan altura a tus productos y se guardan uno dentro de otro.', details: ['Se usan juntos o separados', 'Cantos redondeados', 'Dinos qué vas a exhibir para revisar el peso'], limits: 'El peso que soporta se define después de probar la pieza.' },
];

export const PRODUCTS_3D: Product3D[] = SEEDS.map((p) => ({ limits: DRY, ...p, slug: p.slug ?? slugify(p.name), rights: OWN }));
export const productBySku = (sku: string) => PRODUCTS_3D.find((p) => p.sku === sku);
export const categoryById = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)!;
export const sizeLabel = ([w, d, h]: Product3D['size']) => `${w} × ${d} × ${h} mm`;
export const productPath = (p: Product3D) => `/3d/producto/${p.slug}/`;

/** Servicios a medida. El alcance se revisa antes de cotizar. */
export const SERVICES_3D = [
  { id: 'diseno', name: 'Diseño e impresión a medida', text: 'Tienes la idea, un dibujo o una pieza de muestra. Hacemos el diseño contigo y lo imprimimos.', asks: 'Foto o dibujo, medidas y para qué se usará.' },
  { id: 'archivo', name: 'Impresión de tu archivo', text: 'Ya tienes el STL o STEP. Revisamos que se pueda imprimir y te decimos qué conviene ajustar.', asks: 'Archivo y confirmación de que puedes usarlo.' },
  { id: 'promocional', name: 'Promocionales para empresas', text: 'Llaveros, bases y piezas de mostrador con tu logotipo, desde una muestra hasta un lote.', asks: 'Logotipo autorizado, cantidad y fecha del evento.' },
  { id: 'deporte', name: 'Carreras, clubes y equipos', text: 'Medalleros, pedestales, recuerdos y broches para dorsal en desarrollo.', asks: 'Nombre del evento, cantidad y fecha.' },
  { id: 'molde', name: 'Masters a medida', text: 'Positivos con tu propia forma para velas, yeso o concreto.', asks: 'Medidas finales, material que vas a colar y acabado.' },
  { id: 'cosplay', name: 'Máscaras y accesorios', text: 'Piezas para personajes propios o con permiso del titular. No reproducimos personajes protegidos sin autorización.', asks: 'Referencias propias, medidas y permiso si aplica.' },
] as const;
export type ServiceId = (typeof SERVICES_3D)[number]['id'];

export const CONCEPT_NOTE = 'Imagen conceptual generada a partir del diseño digital. No es fotografía de una pieza impresa.';

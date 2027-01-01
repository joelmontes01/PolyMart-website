/** Textos propios de cada página de tamaño. Medidas y precios salen de src/lib/catalog.ts */
import { SIZES, sizeById, type SizeId, type StockColorId } from '../lib/catalog';

export interface SizePage {
  id: SizeId; path: string; color: StockColorId; description: string;
  fit: { title: string; text: string[] };
  /** Consejo junto a la tabla de cajas y piezas. */
  order: string;
  boxes: number[]; packages: string[]; faq: { q: string; a: string }[];
}
const area = (id: SizeId) => { const [a, b] = sizeById(id).cm; return a * b; };
/** Superficie de `a` frente a `b`, en porcentaje, según las medidas comerciales. */
const more = (a: SizeId, b: SizeId) => Math.round((area(a) / area(b) - 1) * 100);
const less = (a: SizeId, b: SizeId) => Math.round((1 - area(a) / area(b)) * 100);
const path = (id: SizeId) => { const s = sizeById(id); return `/productos/charola-${id}-${s.inches.join('x')}/`; };

export const SIZE_PAGES: SizePage[] = [
  {
    id: 'chica', path: path('chica'), color: 'beige',
    description: 'Charola de plástico chica de 10 × 14 pulgadas (25 × 35.5 cm) para cafeterías y servicio compacto. Caja con 24 piezas, siete colores y precio de referencia.',
    fit: {
      title: 'Para barras y mesas donde el espacio cuenta',
      text: [
        `Es el formato más compacto del catálogo: ocupa ${less('chica', 'mediana')} % menos superficie que la mediana. Funciona cuando el pedido típico es una bebida y un alimento, o cuando la mesa es pequeña.`,
        'Si sueles servir un plato principal con guarnición, bebida y cubiertos en la misma charola, compárala con la mediana antes de decidir.',
      ],
    },
    order: 'Dos cajas cubren 48 servicios sin lavar entre uno y otro. Si vas a probar la medida en una sucursal, una caja alcanza para empezar.',
    boxes: [1, 2, 5, 10, 21], packages: ['base-chico', 'operacion-mixto', 'operacion-extendida'],
    faq: [
      { q: '¿Cuánto mide una charola de 10 × 14 pulgadas en centímetros?', a: '25 × 35.5 cm, según la medida comercial del catálogo.' },
      { q: '¿Puedo combinar charolas chicas y medianas en un pedido?', a: 'Sí. Se piden por caja completa y puedes agregar los tamaños y colores que necesites a la misma lista. El paquete Operación Mixto ya reúne 24 chicas y 24 medianas.' },
      { q: '¿Cuántas cajas chicas necesito para un color especial?', a: '21 cajas si compras solo este tamaño; también puedes combinar varios tamaños del mismo color especial hasta sumar 504 piezas. Sujeto a confirmación.' },
    ],
  },
  {
    id: 'mediana', path: path('mediana'), color: 'azul',
    description: 'Charola de plástico mediana de 12 × 16 pulgadas (30 × 41 cm) para restaurantes y comedores. Caja con 24 piezas, siete colores y precio de referencia.',
    fit: {
      title: 'El tamaño del servicio diario',
      text: [
        `Tiene ${more('mediana', 'chica')} % más superficie que la chica y se maneja en cajas de 24. En el catálogo es la medida para uso diario y servicio continuo, y la que forma el paquete Comedor Industrial de 360 piezas.`,
        'Es un buen punto de partida si vas a usar un solo tamaño en toda la operación: simplifica el apilado, la reposición y el control de inventario.',
      ],
    },
    order: 'Para operaciones medianas conviene pensar en múltiplos de cinco cajas, que equivalen a 120 charolas. Si necesitas cientos de piezas, pide una cotización por volumen.',
    boxes: [1, 3, 5, 10, 15, 21], packages: ['base-mediano', 'rotacion-alfa', 'comedor-industrial'],
    faq: [
      { q: '¿Cuánto mide una charola de 12 × 16 pulgadas en centímetros?', a: '30 × 41 cm, según la medida comercial del catálogo.' },
      { q: '¿Cuántas cajas son 360 charolas medianas?', a: '15 cajas de 24 piezas. Es la configuración del paquete Comedor Industrial.' },
      { q: '¿Qué diferencia hay entre la mediana y la grande?', a: `La grande mide 35.5 × 46 cm, con ${more('grande', 'mediana')} % más superficie, y viene en cajas de 12 en lugar de 24.` },
    ],
  },
  {
    id: 'grande', path: path('grande'), color: 'rojo',
    description: 'Charola de plástico grande de 14 × 18 pulgadas (35.5 × 46 cm) para comidas completas y autoservicio. Caja con 12 piezas, siete colores y precio de referencia.',
    fit: {
      title: 'Cuando todo el servicio va en una sola charola',
      text: [
        `Es la de mayor superficie: ${more('grande', 'mediana')} % más que la mediana. Conviene cuando el comensal lleva plato, guarnición, postre y bebida en un solo viaje.`,
        'Antes de elegirla, mide tus mesas, rieles y carros: cada charola ocupa 46 cm de largo. Se surte en cajas de 12, así que también permite pedidos iniciales más pequeños.',
      ],
    },
    order: 'Cada caja trae la mitad de piezas que las otras medidas: calcula el doble de cajas para llegar al mismo número de charolas.',
    boxes: [1, 2, 5, 10, 20, 42], packages: ['base-grande', 'rotacion-alfa', 'operacion-total'],
    faq: [
      { q: '¿Cuánto mide una charola de 14 × 18 pulgadas en centímetros?', a: '35.5 × 46 cm, según la medida comercial del catálogo.' },
      { q: '¿Por qué la caja grande trae 12 piezas?', a: 'Es su presentación estándar: la chica y la mediana vienen en cajas de 24, y la grande en cajas de 12. Tenlo en cuenta al comparar precios por caja.' },
      { q: '¿Cuántas cajas grandes necesito para un color especial?', a: '42 cajas si compras solo este tamaño; también puedes combinar varios tamaños del mismo color especial hasta sumar 504 piezas. Sujeto a confirmación.' },
    ],
  },
];
export const sizePage = (id: SizeId) => SIZE_PAGES.find((p) => p.id === id)!;
export const sizeArea = area;
export const OTHER_SIZES = (id: SizeId) => SIZES.filter((s) => s.id !== id);

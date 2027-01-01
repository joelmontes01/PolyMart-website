/**
 * Datos comerciales de PolyMart. Única fuente para precios, medidas y colores.
 *
 * Todo viene del Catálogo Comercial 2027 (información pública). No agregar aquí
 * costos, márgenes ni precios internos: este archivo termina en el navegador.
 */

export type SizeId = 'chica' | 'mediana' | 'grande';

export interface TraySize {
  id: SizeId;
  name: string;
  /** Pulgadas [corto, largo]: medida comercial, no convertir desde cm. */
  inches: [number, number];
  /** Centímetros [corto, largo]: medida comercial, no convertir desde pulgadas. */
  cm: [number, number];
  piecesPerBox: number;
  /** Precio público de referencia por caja, MXN con IVA (paquetes Base). */
  boxPrice: number;
  /** Precio público aproximado por pieza, tal como aparece en el catálogo. */
  piecePrice: string;
  ideal: string;
}

export const SIZES: TraySize[] = [
  { id: 'chica', name: 'Chica', inches: [10, 14], cm: [25, 35.5], piecesPerBox: 24, boxPrice: 1392, piecePrice: '~$58', ideal: 'Reposición básica y operaciones compactas.' },
  { id: 'mediana', name: 'Mediana', inches: [12, 16], cm: [30, 41], piecesPerBox: 24, boxPrice: 1740, piecePrice: '~$72.50', ideal: 'Uso diario y operaciones de servicio continuo.' },
  { id: 'grande', name: 'Grande', inches: [14, 18], cm: [35.5, 46], piecesPerBox: 12, boxPrice: 1102, piecePrice: '~$91.83', ideal: 'Operaciones que requieren mayor superficie de servicio.' },
];

export const COLORS = [
  { id: 'rojo', name: 'Rojo' },
  { id: 'azul', name: 'Azul' },
  { id: 'negro', name: 'Negro' },
  { id: 'cafe', name: 'Café' },
  { id: 'gris', name: 'Gris' },
  { id: 'blanco', name: 'Blanco' },
  { id: 'beige', name: 'Beige / crema' },
] as const;

export type StockColorId = (typeof COLORS)[number]['id'];
export type ColorId = StockColorId | 'especial';

/** Piezas mínimas para pedir un color fuera de la paleta. */
export const SPECIAL_MIN_PIECES = 504;
export const MAX_BOXES = 999;

export interface Package {
  id: string;
  name: string;
  group: 'Paquetes base' | 'Soluciones de operación' | 'Mayor escala';
  boxes: Partial<Record<SizeId, number>>;
  colors: string;
  price: number;
  ideal: string;
}

export const PACKAGES: Package[] = [
  { id: 'base-chico', name: 'Base Chico', group: 'Paquetes base', boxes: { chica: 1 }, colors: '1 color', price: 1392, ideal: 'Reposición básica y operaciones compactas.' },
  { id: 'base-mediano', name: 'Base Mediano', group: 'Paquetes base', boxes: { mediana: 1 }, colors: '1 color', price: 1740, ideal: 'Uso diario y operaciones de servicio continuo.' },
  { id: 'base-grande', name: 'Base Grande', group: 'Paquetes base', boxes: { grande: 1 }, colors: '1 color', price: 1102, ideal: 'Operaciones que requieren mayor superficie de servicio.' },
  { id: 'operacion-mixto', name: 'Operación Mixto', group: 'Soluciones de operación', boxes: { chica: 1, mediana: 1 }, colors: '1 color', price: 3132, ideal: 'Negocios con menú variado que utilizan distintos tamaños durante la operación diaria.' },
  { id: 'rotacion-alfa', name: 'Rotación Alfa', group: 'Soluciones de operación', boxes: { mediana: 2, grande: 1 }, colors: '1 color', price: 4582, ideal: 'Mayor disponibilidad durante horas de alta rotación.' },
  { id: 'operacion-total', name: 'Premium Operación Total', group: 'Mayor escala', boxes: { chica: 1, mediana: 1, grande: 1 }, colors: 'Hasta 2 colores', price: 4234, ideal: 'Restaurantes grandes, nuevas aperturas, eventos y operaciones que requieren los tres tamaños.' },
  { id: 'operacion-extendida', name: 'Premium Operación Extendida', group: 'Mayor escala', boxes: { chica: 2, mediana: 2, grande: 1 }, colors: 'Hasta 2 colores', price: 7366, ideal: 'Operaciones con alta rotación y continuidad durante periodos de alta demanda.' },
  { id: 'comedor-industrial', name: 'Comedor Industrial', group: 'Mayor escala', boxes: { mediana: 15 }, colors: '1 color', price: 26100, ideal: 'Operaciones continuas de alto volumen. Reduce reposiciones, facilita control y estandarización, y rinde en turnos largos.' },
];

export const sizeById = (id: SizeId): TraySize => SIZES.find((s) => s.id === id)!;
export const colorName = (id: ColorId): string => COLORS.find((c) => c.id === id)?.name ?? 'Color especial';
export const inchesLabel = (s: TraySize): string => `${s.inches[0]} × ${s.inches[1]}”`;
export const cmLabel = (s: TraySize): string => `${s.cm[0]} × ${s.cm[1]} cm`;
/** Una caja completa por renglón; el mínimo de color especial se valida en toda la lista. */
export const minBoxes = (_size: SizeId, _color: ColorId): number => 1;

const group = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const num = group;
export const mxn = (n: number): string => `$${group(n)} MXN`;
export const plural = (n: number, one: string, many: string): string => `${group(n)} ${n === 1 ? one : many}`;

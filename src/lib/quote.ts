/** Lista de cotización: reglas puras, sin DOM. Probadas en tests/quote.test.ts */
import {
  COLORS, MAX_BOXES, SIZES, SPECIAL_MIN_PIECES, cmLabel, colorName, inchesLabel, minBoxes, mxn, plural, sizeById,
  type ColorId, type Package, type SizeId, type StockColorId,
} from './catalog.ts';

export interface Line {
  size: SizeId;
  color: ColorId;
  /** Descripción del color especial, escrita por el cliente. */
  custom?: string;
  boxes: number;
}

export interface Contact { name?: string; company?: string; notes?: string }

const clean = (text: unknown, max: number): string =>
  typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, max) : '';

export const lineKey = (l: Line): string => `${l.size}|${l.color}|${(l.custom ?? '').toLowerCase()}`;

export function clampBoxes(value: unknown, size: SizeId, color: ColorId): number {
  const min = minBoxes(size, color);
  const n = Math.floor(Number(value));
  return Number.isFinite(n) ? Math.min(MAX_BOXES, Math.max(min, n)) : min;
}

export function normalizeLine(raw: unknown): Line | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const size = SIZES.find((s) => s.id === r.size)?.id;
  const color = r.color === 'especial' ? 'especial' : COLORS.find((c) => c.id === r.color)?.id;
  if (!size || !color) return null;
  const custom = color === 'especial' ? clean(r.custom, 60) : '';
  return { size, color, ...(custom && { custom }), boxes: clampBoxes(r.boxes, size, color) };
}

/** Junta configuraciones iguales y descarta datos inválidos. */
export function normalizeLines(raw: unknown): Line[] {
  const out = new Map<string, Line>();
  for (const item of Array.isArray(raw) ? raw : []) {
    const line = normalizeLine(item);
    if (!line) continue;
    const prev = out.get(lineKey(line));
    if (prev) prev.boxes = clampBoxes(prev.boxes + line.boxes, line.size, line.color);
    else out.set(lineKey(line), line);
  }
  return [...out.values()];
}

export const addLines = (lines: Line[], added: Line[]): Line[] => normalizeLines([...lines, ...added]);

export const updateLine = (lines: Line[], key: string, change: Partial<Line>): Line[] =>
  normalizeLines(lines.map((l) => (lineKey(l) === key ? { ...l, ...change } : l)));

export const removeLine = (lines: Line[], key: string): Line[] => lines.filter((l) => lineKey(l) !== key);

export const packageLines = (pkg: Package, color: StockColorId): Line[] =>
  SIZES.filter((s) => pkg.boxes[s.id]).map((s) => ({ size: s.id, color, boxes: pkg.boxes[s.id]! }));

export const linePieces = (l: Line): number => l.boxes * sizeById(l.size).piecesPerBox;

/** Agrupa piezas por nombre de color especial, no por tamaño ni por color de stock. */
export function specialRequirements(lines: Line[]) {
  const groups = new Map<string, { name: string; pieces: number }>();
  for (const l of lines) {
    if (l.color !== 'especial') continue;
    const name = clean(l.custom, 60), key = name.toLocaleLowerCase('es-MX');
    const group = groups.get(key) ?? { name, pieces: 0 };
    group.pieces += linePieces(l);
    groups.set(key, group);
  }
  return [...groups.values()].map((g) => ({ ...g, missing: Math.max(0, SPECIAL_MIN_PIECES - g.pieces) }))
    .filter((g) => !g.name || g.missing > 0);
}

/** Los colores especiales no tienen precio publicado: devuelve null. */
export const lineEstimate = (l: Line): number | null =>
  l.color === 'especial' ? null : l.boxes * sizeById(l.size).boxPrice;

export function totals(lines: Line[]) {
  return {
    boxes: lines.reduce((n, l) => n + l.boxes, 0),
    pieces: lines.reduce((n, l) => n + linePieces(l), 0),
    estimate: lines.reduce((n, l) => n + (lineEstimate(l) ?? 0), 0),
    hasSpecial: lines.some((l) => l.color === 'especial'),
    hasPriced: lines.some((l) => l.color !== 'especial'),
  };
}

export const lineColorLabel = (l: Line): string =>
  l.color === 'especial' ? `Color especial${l.custom ? `: ${l.custom}` : ''}` : colorName(l.color);

export function quoteMessage(lines: Line[], contact: Contact = {}, reference?: string): string {
  const t = totals(lines);
  const items = lines.map((l, i) => {
    const s = sizeById(l.size);
    const est = lineEstimate(l);
    return [
      `*${i + 1}. Charola ${s.name.toLowerCase()} · ${lineColorLabel(l)}*`,
      `${inchesLabel(s)} (${cmLabel(s)})`,
      `${plural(l.boxes, 'caja', 'cajas')} de ${s.piecesPerBox} = ${plural(linePieces(l), 'pieza', 'piezas')}`,
      est === null ? 'Precio por cotizar, sujeto a confirmación' : `Referencia: ${mxn(est)}`,
    ].join('\n');
  });
  const summary = [`*Total: ${plural(t.boxes, 'caja', 'cajas')}, ${plural(t.pieces, 'pieza', 'piezas')}*`];
  if (t.hasPriced) {
    summary.push(`Estimado de referencia${t.hasSpecial ? ' (sin colores especiales)' : ''}: ${mxn(t.estimate)}, IVA incluido`);
  }
  const name = clean(contact.name, 80), company = clean(contact.company, 80), notes = clean(contact.notes, 400);
  const who = [name && `Nombre: ${name}`, company && `Empresa: ${company}`, notes && `Notas: ${notes}`].filter(Boolean);
  return [
    `Hola, PolyMart. Me interesa cotizar estas charolas:${reference ? `\nSolicitud ${reference}` : ''}`,
    ...items,
    summary.join('\n'),
    ...(who.length ? [who.join('\n')] : []),
    'Entiendo que el precio final depende de cotización y disponibilidad.',
  ].join('\n\n');
}

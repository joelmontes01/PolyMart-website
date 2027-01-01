/**
 * Fase A: convierte un mensaje de WhatsApp o correo en una solicitud para revisar.
 * Lógica pura, sin red ni base de datos. El importe nunca se toma del mensaje: se
 * recalcula. Nada se da por bueno solo: `ready` indica si el texto cuadró por completo.
 */
import { COLORS, MAX_BOXES, SIZES, minBoxes, sizeById, type ColorId, type SizeId } from '../../src/lib/catalog.ts';
import { lineEstimate, specialRequirements, totals, type Contact, type Line } from '../../src/lib/quote.ts';

/** lista: texto del sitio. empresa: correo con campos. libre: escrito por el cliente. */
export type MessageKind = 'lista' | 'empresa' | 'libre';
export interface Parsed {
  kind: MessageKind;
  reference: string | null;
  /** Partidas reconocidas. En `empresa` y `libre` son una sugerencia. */
  lines: Line[];
  totals: { boxes: number; pieces: number; estimate: number | null; hasUnpricedItems: boolean };
  contact: Contact;
  /** Teléfono y correo encontrados en el texto pegado. Son pistas: confírmalas. */
  hints: { phones: string[]; emails: string[] };
  /** Otros campos del correo de empresa: lugar, fecha y factura. */
  details: Record<string, string>;
  /** Texto que no pertenece al formato, por ejemplo algo que agregó el cliente. */
  extra: string[];
  /** Diferencias y dudas, listas para mostrar. */
  issues: string[];
  /** true solo si es una lista del sitio, sin diferencias. Aun así, una persona confirma. */
  ready: boolean;
  /** Mismo contenido = misma llave, aunque cambie el orden de las partidas. */
  contentKey: string;
}

/** Correo y teléfonos propios de PolyMart (actual y anterior): aparecen en respuestas citadas y no son del cliente. */
const OWN = { emails: ['polymarts.mty@gmail.com'], phones: ['8125831960', '8116835087'] };
const REF = /\bPM-[2-9A-HJKMNP-Z]{5}\b/g;
const START = /Hola,? PolyMart\./gi;
const MAX_TEXT = 20_000;

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const tidy = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max);
const uniq = <T>(a: T[]) => [...new Set(a)];
/** Quita caracteres invisibles y de control, citas de correo y espacios raros. */
const normalize = (raw: string) => raw.slice(0, MAX_TEXT).replace(/\r\n?/g, '\n').replace(/[\u00a0\u202f\u2007]/g, ' ')
  .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, '').split('\n').map((l) => l.replace(/^(?:\s*>)+ ?/, '').trim()).join('\n');

const sum = (lines: Line[]) => { const t = totals(lines); return { boxes: t.boxes, pieces: t.pieces, estimate: t.hasPriced ? t.estimate : null, hasUnpricedItems: t.hasSpecial }; };
export const contentKey = (lines: Line[]): string => lines.map((l) => `${l.size}|${l.color}|${plain(l.custom ?? '')}|${l.boxes}`).sort().join(';');
const int = (s: string) => Number(s.replace(/,/g, ''));

function findHints(text: string) {
  const emails = uniq((text.match(/[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{2,63}){1,4}/g) ?? []).map((e) => e.toLowerCase())).filter((e) => !OWN.emails.includes(e));
  const phones = uniq((text.match(/(?<![\d$,.-])(?:\+?52[ -]?1?[ -]?)?\(?\d{2,3}\)?[ -]?\d{3,4}[ -]?\d{4}(?!\d)/g) ?? []).map((p) => p.replace(/\D/g, '').slice(-10)).filter((p) => p.length === 10)).filter((p) => !OWN.phones.includes(p));
  return { phones, emails };
}

/* ---------- Lista del sitio ---------- */

const HEAD = /^\*?(\d{1,3})\. Charola (chica|mediana|grande) · (.+?)\*?$/i;
const COUNT = /^([\d,]+) cajas? de (\d+) = ([\d,]+) piezas?$/i;
const NUMBER = /\$([\d,]+)/;

function parseList(body: string, whole: string): Parsed {
  const issues: string[] = [], extra: string[] = [], lines: Line[] = [], contact: Contact = {};
  let current: { n: string; size: SizeId; color: ColorId; custom?: string; done?: boolean } | null = null;
  let last: Line | null = null, statedTotal = false;
  const open = () => { if (current && !current.done) issues.push(`Partida ${current.n}: falta el renglón de cajas y piezas.`); };

  for (const row of body.split('\n').filter(Boolean)) {
    let m: RegExpMatchArray | null;
    if ((m = row.match(HEAD))) {
      open(); last = null;
      const size = m[2].toLowerCase() as SizeId, special = m[3].match(/^Color especial(?:: (.+))?$/i);
      const color = special ? 'especial' : COLORS.find((c) => plain(c.name) === plain(m![3]))?.id;
      if (!color) { issues.push(`Partida ${m[1]}: color no reconocido (${tidy(m[3], 60)}).`); current = null; continue; }
      const custom = tidy(special?.[1] ?? '', 60);
      current = { n: m[1], size, color, ...(custom && { custom }) };
    } else if ((m = row.match(COUNT)) && current && !current.done) {
      current.done = true;
      const boxes = int(m[1]), s = sizeById(current.size), min = minBoxes(current.size, current.color);
      if (boxes < min || boxes > MAX_BOXES) { issues.push(`Partida ${current.n}: ${boxes} cajas está fuera de rango (mínimo ${min}, máximo ${MAX_BOXES}).`); continue; }
      if (int(m[2]) !== s.piecesPerBox || int(m[3]) !== boxes * s.piecesPerBox) issues.push(`Partida ${current.n}: las piezas no corresponden a ${boxes} cajas de ${s.piecesPerBox}.`);
      last = { size: current.size, color: current.color, ...(current.custom && { custom: current.custom }), boxes };
      lines.push(last);
    } else if (/^Referencia: \$/i.test(row) && last) {
      if (int(row.match(NUMBER)?.[1] ?? '') !== lineEstimate(last)) issues.push(`Partida ${lines.length}: el importe del mensaje no coincide con el precio público. Se usa el recalculado.`);
    } else if (/^Precio por cotizar/i.test(row) && last) {
      if (last.color !== 'especial') issues.push(`Partida ${lines.length}: dice "por cotizar", pero ese color sí tiene precio público.`);
    } else if ((m = row.match(/^\*?Total: ([\d,]+) cajas?, ([\d,]+) piezas?\*?$/i))) {
      statedTotal = true;
      const t = totals(lines);
      if (int(m[1]) !== t.boxes || int(m[2]) !== t.pieces) issues.push('El total de cajas o piezas no coincide con las partidas.');
    } else if (/^Estimado de referencia/i.test(row)) {
      if (int(row.match(NUMBER)?.[1] ?? '') !== totals(lines).estimate) issues.push('El estimado del mensaje no coincide con el precio público. Se usa el recalculado.');
    } else if ((m = row.match(/^(Nombre|Empresa|Notas): (.+)$/i)) && statedTotal) {
      const key = ({ nombre: 'name', empresa: 'company', notas: 'notes' } as const)[m[1].toLowerCase() as 'nombre' | 'empresa' | 'notas'];
      contact[key] = tidy(m[2], key === 'notes' ? 400 : 80);
    } else if (!/^(Hola,? PolyMart\.|\*?Solicitud PM-|Entiendo que el precio final|\d+ × \d+” \()/i.test(row)) extra.push(tidy(row, 400));
  }
  open();
  for (const g of specialRequirements(lines)) issues.push(g.name ? `Color especial ${g.name}: faltan ${g.missing} piezas para 504.` : 'Falta el nombre del color especial.');
  if (!lines.length) issues.push('No se reconoció ninguna partida.');
  if (!statedTotal) issues.push('Falta el renglón de total: el mensaje puede estar incompleto.');
  const refs = uniq(body.match(REF) ?? []);
  if (!refs.length) issues.push('El mensaje no trae referencia PM.');
  if (refs.length > 1) issues.push('Hay más de una referencia en el mismo mensaje.');
  if (new Set(lines.map((l) => contentKey([{ ...l, boxes: 1 }]))).size < lines.length) issues.push('Hay partidas repetidas.');
  return { kind: 'lista', reference: refs[0] ?? null, lines, totals: sum(lines), contact, hints: findHints(whole), details: {}, extra: extra.slice(0, 30), issues, ready: !issues.length, contentKey: contentKey(lines) };
}

/* ---------- Texto libre ---------- */

const SIZE_WORDS: [SizeId, RegExp][] = SIZES.map((s) => [s.id, new RegExp(`\\b${s.id}s?\\b|\\b${s.inches[0]}\\s*(?:x|×|por)\\s*${s.inches[1]}\\b`)]);
const COLOR_WORDS: [ColorId, RegExp][] = [['rojo', /\broj[oa]s?\b/], ['azul', /\bazul(?:es)?\b/], ['negro', /\bnegr[oa]s?\b/], ['cafe', /\bcafes?\b/], ['gris', /\bgris(?:es)?\b/], ['blanco', /\bblanc[oa]s?\b/], ['beige', /\bbeiges?\b|\bcremas?\b/]];
const MEASURE = /\b\d+(?:\.\d+)?\s*(?:x|×|por)\s*\d+(?:\.\d+)?\s*(?:cm|pulgadas|”|")?/g;

/** Sugiere partidas a partir de frases como "10 cajas medianas azules y 5 cajas grandes negras". */
export function suggestLines(raw: string): { lines: Line[]; issues: string[] } {
  const lines: Line[] = [], issues: string[] = [];
  const clauses = plain(raw).split(/\n|;|,(?!\d{3}\b)|\.(?=\s|$)|\s(?:y|e|mas|\+)\s(?=\d)/).map((c) => c.trim()).filter(Boolean);
  for (const c of clauses) {
    const sizes = SIZE_WORDS.filter(([, re]) => re.test(c)).map(([id]) => id), colors = COLOR_WORDS.filter(([, re]) => re.test(c)).map(([id]) => id);
    const rest = c.replace(MEASURE, ' ').replace(/\bde \d+ piezas\b/g, ' ');
    const qty = rest.match(/\b(\d{1,3}(?:,\d{3})+|\d{1,6})\s*(cajas?|piezas?|pzas?|pz)?\b/), quote = `"${tidy(c, 80)}"`;
    if (!sizes.length && !(qty?.[2] && colors.length)) continue;
    if (sizes.length !== 1) { issues.push(`${sizes.length ? 'Varios tamaños' : 'Falta el tamaño'} en ${quote}.`); continue; }
    if (!qty) { if (colors.length) issues.push(`Falta la cantidad en ${quote}.`); continue; }
    if (colors.length !== 1) { issues.push(`${colors.length ? 'Varios colores: falta repartir las cajas' : 'Falta el color o no es de la paleta'} en ${quote}.`); continue; }
    const size = sizeById(sizes[0]), n = int(qty[1]), pieces = /^p/.test(qty[2] ?? '');
    if (!qty[2]) issues.push(`Confirma si son cajas o piezas en ${quote}. Se tomó como cajas.`);
    const boxes = pieces ? Math.ceil(n / size.piecesPerBox) : n;
    if (pieces && n % size.piecesPerBox) issues.push(`${n} piezas no completan caja en ${quote}. Se redondeó a ${boxes}.`);
    if (boxes < 1 || boxes > MAX_BOXES) { issues.push(`Cantidad fuera de rango en ${quote}.`); continue; }
    const same = lines.find((l) => l.size === size.id && l.color === colors[0]);
    if (same) issues.push(`Partida repetida en ${quote}. No se sumó.`); else lines.push({ size: size.id, color: colors[0], boxes });
  }
  return { lines, issues };
}

/* ---------- Correo de empresa ---------- */

const FIELDS: [string, RegExp][] = [
  ['company', /^Empresa:/i], ['name', /^Nombre y puesto:/i], ['phone', /^Tel[eé]fono:/i], ['sizes', /^Tamaños(?: \([^)]*\))?:/i], ['colors', /^Colores:/i], ['quantity', /^Número de piezas o cajas:/i],
  ['lugar', /^Lugar de entrega:/i], ['fecha', /^Fecha en que se necesitan:/i], ['factura', /^¿Requiere factura\?(?: \([^)]*\))?:/i], ['notes', /^Comentarios:/i]];

function parseCompany(body: string, whole: string): Parsed {
  const got: Record<string, string> = {}, extra: string[] = []; let key = '';
  for (const row of body.split('\n').filter(Boolean)) {
    const f = FIELDS.find(([, re]) => re.test(row));
    if (f) { key = f[0]; got[key] = row.replace(f[1], '').trim(); }
    else if (key) got[key] = `${got[key]}\n${row}`.trim();
    else if (!/^Hola,? PolyMart/i.test(row)) extra.push(tidy(row, 400));
  }
  const issues = ['Correo de empresa: confirma las partidas con el cliente.'], one = [got.quantity, got.sizes, got.colors].map((v) => tidy(v ?? '', 200));
  let found = suggestLines([got.quantity, got.sizes].filter(Boolean).join('\n'));
  if (!found.lines.length) found = suggestLines(one.map((v) => v.replace(/[,;.](?!\d{3}\b)/g, ' ')).join(' ').replace(/\s(y|e)\s/g, ' / '));
  if (!found.lines.length && !found.issues.length) issues.push('No se pudo leer tamaño, color y cantidad.');
  const contact: Contact = { ...(got.name && { name: tidy(got.name, 80) }), ...(got.company && { company: tidy(got.company, 80) }), ...(got.notes && { notes: tidy(got.notes, 400) }) };
  const details = Object.fromEntries(['lugar', 'fecha', 'factura'].filter((k) => got[k]).map((k) => [k, tidy(got[k], 200)]));
  return { kind: 'empresa', reference: body.match(REF)?.[0] ?? null, lines: found.lines, totals: sum(found.lines), contact, hints: findHints(whole), details, extra, issues: [...issues, ...found.issues], ready: false, contentKey: contentKey(found.lines) };
}

/* ---------- Entrada ---------- */

export function parseMessage(raw: string, whole = raw): Parsed {
  const text = normalize(raw), all = normalize(whole);
  if (/^\*?\d{1,3}\. Charola /im.test(text)) return parseList(text, all);
  if (FIELDS.filter(([, re]) => text.split('\n').some((r) => re.test(r))).length >= 3) return parseCompany(text, all);
  const { lines, issues } = suggestLines(text);
  return {
    kind: 'libre', reference: text.match(REF)?.[0] ?? null, lines, totals: sum(lines), contact: {}, hints: findHints(all), details: {}, extra: [],
    issues: ['Texto libre: confirma las partidas con el cliente.', ...(lines.length || issues.length ? [] : ['No se encontraron tamaño, color y cantidad.']), ...issues], ready: false, contentKey: contentKey(lines),
  };
}

/** Un pegado puede traer varias solicitudes, por ejemplo una conversación completa. */
export function parseMessages(raw: string): Parsed[] {
  const text = normalize(raw), at = [...text.matchAll(START)].map((m) => m.index);
  if (!at.length) return text.trim() ? [parseMessage(text)] : [];
  // Las pistas de teléfono y correo suelen venir en el encabezado, antes del saludo.
  return at.map((from, i) => parseMessage(text.slice(from, at[i + 1]), i ? text.slice(from, at[i + 1]) : text.slice(0, at[1])));
}

/** Para exportar a hojas de cálculo: evita que un texto se ejecute como fórmula. */
export const safeCell = (v: unknown): string => { const s = String(v ?? ''); return /^[\s]*[=+\-@\t\r]/.test(s) ? `'${s}` : s; };

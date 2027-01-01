/**
 * Solicitud de cotización estandarizada (polymart.quote-request v1).
 * Lógica pura, sin DOM ni red. Contrato completo: docs/CRM-INTEGRATION.md
 */
import { COLORS, MAX_BOXES, SIZES, minBoxes, sizeById, type ColorId, type SizeId } from './catalog.ts';
import { lineEstimate, linePieces, specialRequirements, totals, type Contact, type Line } from './quote.ts';

export const LEAD_SCHEMA = 'polymart.quote-request';
/** Cambios compatibles suben el segundo número; los que rompen el contrato, el primero. */
export const LEAD_VERSION = '1.0';
export const CATALOG_VERSION = '2027';
export const CHANNELS = ['whatsapp', 'email', 'copy'] as const;
export type Channel = (typeof CHANNELS)[number];

/** Identidad de la lista: se conserva mientras la persona la edita. */
export interface QuoteIdentity { id: string; reference: string; revision: number; createdAt: string; fingerprint: string }

export interface LeadItem {
  productId: string; size: SizeId; color: ColorId; customColor: string | null;
  boxes: number; piecesPerBox: number; pieces: number;
  /** Precio público de referencia. null = por cotizar (color especial). */
  boxPrice: number | null; estimate: number | null;
}
export interface Lead {
  schema: typeof LEAD_SCHEMA; version: string;
  id: string; reference: string; revision: number; idempotencyKey: string;
  createdAt: string; channel: Channel;
  /** La persona abrió WhatsApp o correo, o copió el texto. No prueba que haya enviado el mensaje. */
  status: 'initiated';
  source: { site: string; page: string; placement: string };
  contact: { name: string | null; company: string | null } | null;
  notes: string | null;
  catalogVersion: string; currency: 'MXN'; taxIncluded: true; priceType: 'reference';
  items: LeadItem[];
  totals: { boxes: number; pieces: number; estimate: number | null; hasUnpricedItems: boolean };
}

// Sin 0, O, 1, I ni L para poder dictarla por teléfono.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const REFERENCE = /^PM-[2-9A-HJKMNP-Z]{5}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export function newReference(): string {
  let out = '';
  while (out.length < 5) for (const b of bytes(8)) if (b < 248 && out.length < 5) out += ALPHABET[b % 31];
  return `PM-${out}`;
}

function newId(): string {
  const b = bytes(16);
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Revisión 0: la lista existe pero nunca se ha intentado enviar. */
export const newIdentity = (): QuoteIdentity => ({ id: newId(), reference: newReference(), revision: 0, createdAt: '', fingerprint: '' });

export function normalizeIdentity(raw: unknown): QuoteIdentity | null {
  const r = raw as QuoteIdentity | null;
  if (!r || typeof r !== 'object' || !UUID.test(r.id) || !REFERENCE.test(r.reference)) return null;
  if (!Number.isInteger(r.revision) || r.revision < 0 || typeof r.fingerprint !== 'string') return null;
  if (r.revision > 0 && !ISO.test(r.createdAt)) return null;
  return { id: r.id, reference: r.reference, revision: r.revision, createdAt: r.createdAt || '', fingerprint: r.fingerprint };
}

const text = (v: unknown, max: number): string | null =>
  (typeof v === 'string' && v.replace(/\s+/g, ' ').trim().slice(0, max)) || null;

/** Mismo contenido = misma revisión. Si la lista o los datos cambiaron, sube una. */
export function nextIdentity(prev: QuoteIdentity, lines: Line[], contact: Contact, now: Date): QuoteIdentity {
  const fingerprint = JSON.stringify([
    lines.map((l) => [l.size, l.color, (l.custom ?? '').toLowerCase(), l.boxes]).sort(),
    text(contact.name, 80), text(contact.company, 80), text(contact.notes, 400),
  ]);
  return prev.revision > 0 && prev.fingerprint === fingerprint ? prev
    : { ...prev, revision: prev.revision + 1, createdAt: now.toISOString(), fingerprint };
}

export function buildLead(identity: QuoteIdentity, lines: Line[], contact: Contact, channel: Channel, source: Lead['source']): Lead {
  const t = totals(lines), name = text(contact.name, 80), company = text(contact.company, 80);
  return {
    schema: LEAD_SCHEMA, version: LEAD_VERSION,
    id: identity.id, reference: identity.reference, revision: identity.revision, idempotencyKey: `${identity.id}:${identity.revision}`,
    createdAt: identity.createdAt, channel, status: 'initiated', source,
    contact: name || company ? { name, company } : null,
    notes: text(contact.notes, 400),
    catalogVersion: CATALOG_VERSION, currency: 'MXN', taxIncluded: true, priceType: 'reference',
    items: lines.map((l) => {
      const s = sizeById(l.size), estimate = lineEstimate(l);
      return {
        productId: `charola-${l.size}`, size: l.size, color: l.color, customColor: l.custom ?? null,
        boxes: l.boxes, piecesPerBox: s.piecesPerBox, pieces: linePieces(l), boxPrice: estimate === null ? null : s.boxPrice, estimate,
      };
    }),
    totals: { boxes: t.boxes, pieces: t.pieces, estimate: t.hasPriced ? t.estimate : null, hasUnpricedItems: t.hasSpecial },
  };
}

/** Quita nombre, empresa y notas. Es lo que recibe un conector que no declara `includeContact`. */
export const withoutContact = (lead: Lead): Lead => ({ ...lead, contact: null, notes: null });

const isObject = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const FIELDS = ['schema', 'version', 'id', 'reference', 'revision', 'idempotencyKey', 'createdAt', 'channel', 'status', 'source', 'contact', 'notes', 'catalogVersion', 'currency', 'taxIncluded', 'priceType', 'items', 'totals'];

/** Devuelve los problemas encontrados; una lista vacía significa que la solicitud es válida. */
export function validateLead(raw: unknown): string[] {
  const errors: string[] = [];
  const check = (ok: unknown, message: string) => { if (!ok) errors.push(message); };
  if (!isObject(raw)) return ['la solicitud no es un objeto'];
  const optional = (v: unknown, max: number) => v === null || (typeof v === 'string' && v.length > 0 && v.length <= max);
  const str = (v: unknown, max: number) => typeof v === 'string' && v.length > 0 && v.length <= max;

  for (const k of FIELDS) check(k in raw, `${k}: falta`);
  check(raw.schema === LEAD_SCHEMA, 'schema: no reconocido');
  check(typeof raw.version === 'string' && /^1\.\d+$/.test(raw.version), 'version: no compatible');
  check(UUID.test(raw.id), 'id: no es un UUID v4');
  check(REFERENCE.test(raw.reference), 'reference: formato inválido');
  check(Number.isInteger(raw.revision) && raw.revision >= 1, 'revision: debe ser un entero desde 1');
  check(raw.idempotencyKey === `${raw.id}:${raw.revision}`, 'idempotencyKey: no corresponde a id y revision');
  check(typeof raw.createdAt === 'string' && ISO.test(raw.createdAt) && !Number.isNaN(Date.parse(raw.createdAt)), 'createdAt: fecha UTC inválida');
  check(CHANNELS.includes(raw.channel), 'channel: no reconocido');
  check(raw.status === 'initiated', 'status: el sitio solo envía "initiated"');
  check(isObject(raw.source) && str(raw.source.site, 100) && str(raw.source.page, 200) && raw.source.page.startsWith('/') && str(raw.source.placement, 40), 'source: incompleto');
  check(raw.contact === null || (isObject(raw.contact) && optional(raw.contact.name, 80) && optional(raw.contact.company, 80)), 'contact: inválido');
  check(optional(raw.notes, 400), 'notes: inválidas');
  check(str(raw.catalogVersion, 20), 'catalogVersion: falta');
  check(raw.currency === 'MXN' && raw.taxIncluded === true && raw.priceType === 'reference', 'precios: deben ser de referencia, en MXN y con IVA');

  if (!Array.isArray(raw.items) || !raw.items.length || raw.items.length > 100) return [...errors, 'items: debe tener entre 1 y 100 partidas'];
  let boxes = 0, pieces = 0, estimate = 0, special = false, priced = false;
  const validLines: Line[] = [];
  raw.items.forEach((it: unknown, i: number) => {
    const at = `items[${i}]`;
    const size = isObject(it) && SIZES.find((s) => s.id === it.size);
    if (!isObject(it) || !size) { errors.push(`${at}.size: no reconocido`); return; }
    const isSpecial = it.color === 'especial';
    if (!isSpecial && !COLORS.some((c) => c.id === it.color)) { errors.push(`${at}.color: no reconocido`); return; }
    check(it.productId === `charola-${size.id}`, `${at}.productId: no corresponde al tamaño`);
    check(isSpecial ? optional(it.customColor, 60) : it.customColor === null, `${at}.customColor: inválido`);
    check(Number.isInteger(it.boxes) && it.boxes >= minBoxes(size.id, it.color) && it.boxes <= MAX_BOXES, `${at}.boxes: fuera de rango`);
    check(it.piecesPerBox === size.piecesPerBox && it.pieces === it.boxes * size.piecesPerBox, `${at}.pieces: no corresponde a las cajas`);
    check(isSpecial ? it.boxPrice === null && it.estimate === null : it.boxPrice > 0 && it.estimate === it.boxPrice * it.boxes, `${at}.estimate: no corresponde al precio por caja`);
    if (Number.isInteger(it.boxes) && it.boxes >= 1 && it.boxes <= MAX_BOXES) validLines.push({ size: size.id, color: it.color, boxes: it.boxes, ...(typeof it.customColor === "string" && { custom: it.customColor }) });
    boxes += it.boxes; pieces += it.pieces; estimate += it.estimate ?? 0;
    if (isSpecial) special = true; else priced = true;
  });
  for (const g of specialRequirements(validLines)) errors.push(g.name ? `items: color especial ${g.name}, faltan ${g.missing} piezas para 504` : 'items: falta el nombre del color especial');
  check(isObject(raw.totals) && raw.totals.boxes === boxes && raw.totals.pieces === pieces
    && raw.totals.estimate === (priced ? estimate : null) && raw.totals.hasUnpricedItems === special, 'totals: no corresponden a las partidas');
  return errors;
}

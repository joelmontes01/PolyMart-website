/**
 * Guarda solicitudes en la bandeja del CRM (schema.sql), sin tocar cotizaciones,
 * clientes ni ventas. Usa la interfaz de D1; cualquier SQLite se adapta en pocas líneas.
 */
import { sizeById } from '../../src/lib/catalog.ts';
import { lineEstimate, linePieces, totals, type Line } from '../../src/lib/quote.ts';
import type { Lead } from '../../src/lib/lead.ts';
import { contentKey, type Parsed } from './parse-message.ts';

export interface Statement { bind(...values: unknown[]): Statement; first<T = any>(): Promise<T | null>; run(): Promise<unknown> }
export interface Db {
  prepare(sql: string): Statement;
  /** Debe ejecutarse como una sola transacción. */
  batch(list: Statement[]): Promise<{ meta?: { changes?: number } }[]>;
}
export interface Saved { id: string; result: 'creada' | 'actualizada' | 'recibida' | 'revisar' | 'duplicada' }

/** Precios y piezas del catálogo público, nunca los que llegaron. */
const itemsOf = (lines: Line[]) => JSON.stringify(lines.map((l) => ({
  productId: `charola-${l.size}`, size: l.size, color: l.color, customColor: l.custom ?? null, boxes: l.boxes, piecesPerBox: sizeById(l.size).piecesPerBox,
  pieces: linePieces(l), boxPrice: l.color === 'especial' ? null : sizeById(l.size).boxPrice, estimate: lineEstimate(l),
})));
const totalsOf = (lines: Line[]) => { const t = totals(lines); return [t.boxes, t.pieces, t.hasPriced ? t.estimate : null] as const; };
const EVENT = 'INSERT INTO solicitud_eventos (idempotency_key, solicitud_id, revision, channel, payload, received_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (idempotency_key) DO NOTHING';
const ROW = `INSERT INTO solicitudes (id, reference, origin, status, revision, channel, content_key, items, boxes, pieces, estimate, contact, needs_review, review_reason, created_at, received_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

/** Fase B. El lead ya debe haber pasado `validateLead`. */
export async function saveLead(db: Db, lead: Lead, now = new Date()): Promise<Saved> {
  const lines: Line[] = lead.items.map((i) => ({ size: i.size, color: i.color, ...(i.customColor && { custom: i.customColor }), boxes: i.boxes }));
  const at = now.toISOString(), [boxes, pieces, estimate] = totalsOf(lines), items = itemsOf(lines), key = contentKey(lines);
  const reason = estimate !== lead.totals.estimate ? 'El cliente vio un importe distinto al precio público actual.' : null;
  const contact = lead.contact || lead.notes ? JSON.stringify({ ...lead.contact, notes: lead.notes }) : null;
  const before = await db.prepare('SELECT revision, status FROM solicitudes WHERE id = ?').bind(lead.id).first();
  // El historial y la bandeja cambian juntos. Una revisión anterior que llega tarde queda solo en el historial.
  const [event, row] = await db.batch([
    db.prepare(EVENT).bind(lead.idempotencyKey, lead.id, lead.revision, lead.channel, JSON.stringify({ items: lead.items, totals: lead.totals, source: lead.source, catalogVersion: lead.catalogVersion, createdAt: lead.createdAt }), at),
    db.prepare(`${ROW} ON CONFLICT (id) DO UPDATE SET revision = excluded.revision, channel = excluded.channel, content_key = excluded.content_key, items = excluded.items, boxes = excluded.boxes,
      pieces = excluded.pieces, estimate = excluded.estimate, contact = coalesce(excluded.contact, contact), needs_review = excluded.needs_review, review_reason = excluded.review_reason, updated_at = excluded.updated_at
      WHERE excluded.revision > solicitudes.revision AND solicitudes.status = 'iniciada'`)
      .bind(lead.id, lead.reference, 'sitio', 'iniciada', lead.revision, lead.channel, key, items, boxes, pieces, estimate, contact, reason ? 1 : 0, reason, lead.createdAt, at, at),
    // Ya recibida, convertida o descartada: no se modifica; se pide revisión una vez.
    db.prepare(`UPDATE solicitudes SET revision = ?, needs_review = 1, review_reason = 'El cliente preparó una lista nueva después de que atendiste esta.', updated_at = ?
      WHERE id = ? AND status <> 'iniciada' AND revision < ? AND content_key <> ?`).bind(lead.revision, at, lead.id, lead.revision, key),
  ]);
  if (!event.meta?.changes) return { id: lead.id, result: 'duplicada' };
  return { id: lead.id, result: !before ? 'creada' : row.meta?.changes ? 'actualizada' : before.status === 'iniciada' ? 'duplicada' : 'revisar' };
}

const digest = async (text: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');

export interface ImportOptions {
  channel: 'whatsapp' | 'email';
  /** Partidas corregidas en pantalla. Por omisión, las que se leyeron. */
  lines?: Line[];
  /** Confirma que es otro pedido, aunque el texto sea idéntico a uno anterior sin referencia. */
  allowDuplicate?: boolean;
  now?: Date;
}

/** Fase A. Llámala solo después de que una persona revisó las partidas en pantalla. */
export async function importRequest(db: Db, parsed: Parsed, { channel, lines = parsed.lines, allowDuplicate = false, now = new Date() }: ImportOptions): Promise<Saved> {
  if (!lines.length) throw new Error('No hay partidas que guardar.');
  const at = now.toISOString(), key = contentKey(lines), [boxes, pieces, estimate] = totalsOf(lines), items = itemsOf(lines);
  const contact = Object.keys(parsed.contact).length || Object.keys(parsed.details).length || parsed.extra.length ? JSON.stringify({ ...parsed.contact, ...parsed.details, ...(parsed.extra.length && { extra: parsed.extra }) }) : null;
  const eventKey = `importada:${parsed.reference ?? await digest(JSON.stringify([parsed.contact, parsed.details, parsed.hints]))}:${await digest(key)}${allowDuplicate && !parsed.reference ? `:${crypto.randomUUID()}` : ''}`;
  const again = await db.prepare('SELECT solicitud_id FROM solicitud_eventos WHERE idempotency_key = ?').bind(eventKey).first();
  if (again) return { id: again.solicitud_id, result: 'duplicada' };
  const event = (id: string, revision: number) => db.prepare(EVENT).bind(eventKey, id, revision, channel, items, at);

  const known = parsed.reference && await db.prepare('SELECT id, status, revision, content_key FROM solicitudes WHERE reference = ? ORDER BY updated_at DESC LIMIT 1').bind(parsed.reference).first();
  if (known) {
    // El mensaje recibido es la prueba: confirma la solicitud que el sitio registró como iniciada.
    if (known.content_key === key) {
      await db.batch([event(known.id, known.revision), db.prepare("UPDATE solicitudes SET status = 'recibida', channel = ?, contact = coalesce(?, contact), updated_at = ? WHERE id = ? AND status = 'iniciada'").bind(channel, contact, at, known.id)]);
      return { id: known.id, result: known.status === 'iniciada' ? 'recibida' : 'duplicada' };
    }
    const why = 'La misma referencia llegó con otra lista. Compara el historial y confirma con el cliente.';
    await db.batch([event(known.id, known.revision), known.status === 'iniciada'
      ? db.prepare("UPDATE solicitudes SET status = 'recibida', channel = ?, content_key = ?, items = ?, boxes = ?, pieces = ?, estimate = ?, contact = coalesce(?, contact), needs_review = 1, review_reason = ?, updated_at = ? WHERE id = ? AND status = 'iniciada'").bind(channel, key, items, boxes, pieces, estimate, contact, why, at, known.id)
      : db.prepare('UPDATE solicitudes SET needs_review = 1, review_reason = ?, updated_at = ? WHERE id = ?').bind(why, at, known.id)]);
    return { id: known.id, result: 'revisar' };
  }
  const id = crypto.randomUUID(), review = parsed.ready ? null : parsed.issues.join(' ').slice(0, 1000);
  // Si dos pestañas importan a la vez, la segunda choca con el evento y se deshace completa.
  try {
    await db.batch([db.prepare(EVENT.replace(' ON CONFLICT (idempotency_key) DO NOTHING', '')).bind(eventKey, id, 1, channel, items, at),
      db.prepare(ROW).bind(id, parsed.reference, 'importada', 'recibida', 1, channel, key, items, boxes, pieces, estimate, contact, review ? 1 : 0, review, at, at, at)]);
  } catch (e) {
    const other = await db.prepare('SELECT solicitud_id FROM solicitud_eventos WHERE idempotency_key = ?').bind(eventKey).first();
    if (other) return { id: other.solicitud_id, result: 'duplicada' };
    throw e;
  }
  return { id, result: 'creada' };
}

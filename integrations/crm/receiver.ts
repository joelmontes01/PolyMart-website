/**
 * Fase B: dos piezas de servidor, separadas a propósito.
 *
 *   navegador ──► entrada pública (createGateway) ──► CRM privado (createIngest)
 *                 valida, limita y firma               verifica la firma y guarda
 *
 * El navegador no lleva claves y no conoce la dirección del CRM. El control de origen
 * solo filtra ruido: cualquiera puede llamar a la entrada, así que todo se valida otra
 * vez y nada llega al CRM sin firma. Usa Request, Response y Web Crypto estándar.
 */
import { LEAD_SCHEMA, validateLead, type Lead } from '../../src/lib/lead.ts';
import { saveLead, type Db } from './requests.ts';

export const MAX_BYTES = 64 * 1024;
const WINDOW = 5 * 60_000;
const encoder = new TextEncoder();

const importKey = (secret: string) => {
  if (secret.length < 32) throw new Error('El secreto debe tener al menos 32 caracteres.');
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
};
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Firma `marca de tiempo.cuerpo` con HMAC-SHA256. */
export async function sign(body: string, secret: string, now = Date.now()): Promise<Record<string, string>> {
  const at = String(now);
  return { 'x-polymart-timestamp': at, 'x-polymart-signature': `v1=${hex(await crypto.subtle.sign('HMAC', await importKey(secret), encoder.encode(`${at}.${body}`)))}` };
}

/** Acepta varios secretos para poder cambiarlo sin cortes: [nuevo, anterior]. */
export async function verifySignature(headers: Headers, body: string, secrets: readonly string[], now = Date.now()): Promise<boolean> {
  const at = headers.get('x-polymart-timestamp') ?? '', sig = headers.get('x-polymart-signature')?.match(/^v1=([0-9a-f]{64})$/)?.[1];
  if (!sig || !/^\d{13}$/.test(at) || Math.abs(now - Number(at)) > WINDOW) return false;
  const bytes = Uint8Array.from(sig.match(/../g)!, (h) => parseInt(h, 16));
  let ok = false; // subtle.verify compara en tiempo constante
  for (const s of secrets) if (s && await crypto.subtle.verify('HMAC', await importKey(s), bytes, encoder.encode(`${at}.${body}`))) ok = true;
  return ok;
}

/** Lee el cuerpo sin pasar del límite, aunque Content-Length mienta. */
async function readBody(req: Request): Promise<string | null> {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES) return null;
  const reader = req.body?.getReader(), parts: Uint8Array[] = []; let size = 0;
  while (reader) {
    const { done, value } = await reader.read(); if (done) break;
    if ((size += value.byteLength) > MAX_BYTES) { await reader.cancel(); return null; }
    parts.push(value);
  }
  const all = new Uint8Array(size); let at = 0;
  for (const p of parts) { all.set(p, at); at += p.byteLength; }
  return new TextDecoder().decode(all);
}
const parse = (body: string): unknown => { try { return JSON.parse(body); } catch { return undefined; } };

/** Copia solo los campos del contrato. Lo desconocido se descarta. */
function pick(l: Lead, withContact: boolean): Lead {
  return {
    schema: LEAD_SCHEMA, version: l.version, id: l.id, reference: l.reference, revision: l.revision, idempotencyKey: l.idempotencyKey, createdAt: l.createdAt, channel: l.channel, status: 'initiated',
    source: { site: l.source.site, page: l.source.page, placement: l.source.placement },
    contact: withContact && l.contact ? { name: l.contact.name, company: l.contact.company } : null, notes: withContact ? l.notes : null,
    catalogVersion: l.catalogVersion, currency: 'MXN', taxIncluded: true, priceType: 'reference',
    items: l.items.map((i) => ({ productId: i.productId, size: i.size, color: i.color, customColor: i.customColor, boxes: i.boxes, piecesPerBox: i.piecesPerBox, pieces: i.pieces, boxPrice: i.boxPrice, estimate: i.estimate })),
    totals: { boxes: l.totals.boxes, pieces: l.totals.pieces, estimate: l.totals.estimate, hasUnpricedItems: l.totals.hasUnpricedItems },
  };
}

/** Cuenta por ventana fija. Guarda una huella con clave en lugar de la dirección IP. */
export function createLimiter(db: Db, { secret, perClient = 10, total = 300, seconds = 600 }: { secret: string; perClient?: number; total?: number; seconds?: number }) {
  return async (client: string, now = Date.now()): Promise<boolean> => {
    const slot = Math.floor(now / 1000 / seconds), expira = (slot + 2) * seconds;
    const who = hex(await crypto.subtle.sign('HMAC', await importKey(secret), encoder.encode(`ip:${client}`))).slice(0, 24);
    const hit = async (bucket: string) => (await db.prepare('INSERT INTO limites (bucket, hits, expira) VALUES (?, 1, ?) ON CONFLICT (bucket) DO UPDATE SET hits = hits + 1 RETURNING hits').bind(bucket, expira).first<{ hits: number }>())!.hits;
    await db.prepare('DELETE FROM limites WHERE expira < ?').bind(Math.floor(now / 1000)).run();
    return await hit(`${slot}:${who}`) <= perClient && await hit(`${slot}:total`) <= total;
  };
}

export interface GatewayOptions {
  /** Origen exacto del sitio. */
  origin: string;
  secret: string;
  allow(client: string): Promise<boolean>;
  /** Dirección que ve el servidor, por ejemplo el encabezado que agrega la plataforma. Nunca uno que ponga el visitante. */
  client(req: Request): string;
  /** Llama al CRM con el mecanismo entre servicios de la plataforma y devuelve su código. */
  forward(body: string, headers: Record<string, string>): Promise<number>;
  /** Solo con aviso de privacidad vigente. */
  includeContact?: boolean;
}

/** Entrada pública. No guarda solicitudes ni devuelve datos. */
export function createGateway(o: GatewayOptions) {
  return async (req: Request): Promise<Response> => {
    const cors = { 'access-control-allow-origin': o.origin, vary: 'Origin' };
    const reply = (status: number, more: Record<string, string> = {}) => new Response(null, { status, headers: { ...cors, 'cache-control': 'no-store', ...more } });
    if (req.headers.get('origin') !== o.origin) return new Response(null, { status: 403 });
    if (req.method === 'OPTIONS') return reply(204, { 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type, idempotency-key', 'access-control-max-age': '86400' });
    if (req.method !== 'POST') return reply(405, { allow: 'POST, OPTIONS' });
    if (!/^application\/json\b/i.test(req.headers.get('content-type') ?? '')) return reply(415);
    try {
      if (!await o.allow(o.client(req))) return reply(429, { 'retry-after': '600' });
      const raw = await readBody(req); if (raw === null) return reply(413);
      const lead = parse(raw) as Lead | undefined; if (lead === undefined) return reply(400);
      if (validateLead(lead).length || req.headers.get('idempotency-key') !== lead.idempotencyKey) return reply(422);
      const body = JSON.stringify(pick(lead, o.includeContact === true)), status = await o.forward(body, { 'content-type': 'application/json', 'idempotency-key': lead.idempotencyKey, ...await sign(body, o.secret) });
      return reply([200, 201, 422].includes(status) ? status : 502);
    } catch { return reply(502); }
  };
}

/** Ruta interna del CRM. Solo acepta solicitudes firmadas por la entrada. */
export function createIngest(o: { db: Db; secrets: readonly string[]; now?: () => number }) {
  return async (req: Request): Promise<Response> => {
    const reply = (status: number) => new Response(null, { status, headers: { 'cache-control': 'no-store' } });
    if (req.method !== 'POST') return reply(405);
    const now = o.now?.() ?? Date.now(), body = await readBody(req);
    if (body === null) return reply(413);
    if (!await verifySignature(req.headers, body, o.secrets, now)) return reply(401);
    const lead = parse(body) as Lead | undefined; if (lead === undefined) return reply(400);
    if (validateLead(lead).length) return reply(422);
    try { return reply((await saveLead(o.db, pick(lead, true), new Date(now))).result === 'creada' ? 201 : 200); } catch { return reply(500); }
  };
}

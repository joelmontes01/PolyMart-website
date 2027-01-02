/**
 * Solicitudes de PolyMart 3D (polymart.3d-request v1). Lógica pura, sin DOM ni red.
 * No maneja precios: todo se cotiza. Contrato completo: docs/CRM-3D.md
 */
import { newIdentity, normalizeIdentity, type Channel, type QuoteIdentity } from './lead.ts';
import { CATALOG_3D_VERSION, COLORS_3D, SERVICES_3D, productBySku, type Color3D, type ServiceId } from '../data/3d/products.ts';

export const SCHEMA_3D = 'polymart.3d-request';
export const SCHEMA_3D_VERSION = '1.0';
export const MAX_QTY = 999;
export const MAX_LINES = 40;
export const REFERENCE_3D = /^3D-[2-9A-HJKMNP-Z]{5}$/;

export interface Line3D { sku: string; color: Color3D; option: string; text: string; qty: number }
/** Medidas en cm. 0 = sin definir. La descripción solo se captura en la versión completa del sitio. */
export interface Project3D { service: ServiceId; description: string; width: number; depth: number; height: number; quantity: number; when: WhenId; hasFile: boolean; rights: boolean }
export const WHEN_3D = [{ id: 'flexible', name: 'Sin prisa' }, { id: 'mes', name: 'En un mes' }, { id: 'evento', name: 'Tengo fecha de evento' }] as const;
export type WhenId = (typeof WHEN_3D)[number]['id'];

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
export const clampQty = (v: unknown) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(MAX_QTY, Math.max(1, n)) : 1; };
export const lineKey3D = (l: Line3D) => [l.sku, l.color, l.option, l.text.toLowerCase()].join('|');

/** Deja solo renglones que existen en el catálogo, con textos recortados. */
export function normalizeLine(raw: unknown): Line3D | null {
  const r = raw as Line3D | null, p = r && typeof r === 'object' ? productBySku(r.sku) : undefined;
  if (!r || !p) return null;
  const color = COLORS_3D.some((c) => c.id === r.color) ? r.color : p.cover;
  return {
    sku: p.sku, color,
    option: p.options ? (p.options.includes(r.option) ? r.option : p.options[0]) : '',
    text: p.custom ? clean(r.text, p.custom.max) : '', qty: clampQty(r.qty),
  };
}
export function mergeLines(lines: Line3D[], extra: Line3D[] = []): Line3D[] {
  const out: Line3D[] = [];
  for (const l of [...lines, ...extra]) {
    const same = out.find((x) => lineKey3D(x) === lineKey3D(l));
    if (same) same.qty = clampQty(same.qty + l.qty); else out.push({ ...l });
  }
  return out.slice(0, MAX_LINES);
}
export const normalizeLines3D = (raw: unknown) => mergeLines((Array.isArray(raw) ? raw : []).map(normalizeLine).filter((l): l is Line3D => !!l));

export const colorLabel3D = (color: Color3D) => (color === 'otro' ? 'Otro color, por definir' : COLORS_3D.find((c) => c.id === color)!.name);

/** La referencia usa prefijo propio para distinguir las dos tiendas. */
export const newIdentity3D = (): QuoteIdentity => { const i = newIdentity(); return { ...i, reference: i.reference.replace('PM-', '3D-') }; };
export function normalizeIdentity3D(raw: unknown): QuoteIdentity | null {
  const r = raw as QuoteIdentity | null;
  if (!r || !REFERENCE_3D.test(r.reference)) return null;
  const ok = normalizeIdentity({ ...r, reference: r.reference.replace('3D-', 'PM-') });
  return ok && { ...ok, reference: r.reference };
}
/** Mismo contenido = misma revisión. Si cambió, sube una. */
export function nextIdentity3D(prev: QuoteIdentity, content: unknown, now: Date): QuoteIdentity {
  const fingerprint = JSON.stringify(content);
  return prev.revision > 0 && prev.fingerprint === fingerprint ? prev : { ...prev, revision: prev.revision + 1, createdAt: now.toISOString(), fingerprint };
}

export const lineText = (l: Line3D) => {
  const p = productBySku(l.sku)!;
  return [`${l.qty} × ${p.name} (${l.sku})`, `   Color: ${colorLabel3D(l.color)}`, l.option && `   Presentación: ${l.option}`, l.text && `   Texto: ${l.text}`].filter(Boolean).join('\n');
};
export const listMessage = (lines: Line3D[], reference: string) =>
  [`Hola, PolyMart 3D. Quiero cotizar esta selección. Ref. ${reference}`, '', ...lines.map(lineText), '', 'Quedo en espera de precio, tiempo estimado y disponibilidad de color.'].join('\n');

const cm = (v: unknown) => { const n = Math.round(Number(v) * 10) / 10; return Number.isFinite(n) && n > 0 ? Math.min(n, 500) : 0; };
export function normalizeProject(raw: Partial<Record<keyof Project3D, unknown>>): Project3D {
  return {
    service: SERVICES_3D.find((s) => s.id === raw.service)?.id ?? 'diseno', description: clean(raw.description, 600),
    width: cm(raw.width), depth: cm(raw.depth), height: cm(raw.height), quantity: clampQty(raw.quantity),
    when: WHEN_3D.find((w) => w.id === raw.when)?.id ?? 'flexible', hasFile: raw.hasFile === true, rights: raw.rights === true,
  };
}
export const projectMeasures = (p: Project3D) => [['ancho', p.width], ['fondo', p.depth], ['alto', p.height]].filter(([, v]) => v).map(([k, v]) => `${k} ${v} cm`).join(', ');
export const projectMessage = (p: Project3D, reference: string) => [
  `Hola, PolyMart 3D. Quiero cotizar un proyecto a medida. Ref. ${reference}`, '',
  `Servicio: ${SERVICES_3D.find((s) => s.id === p.service)!.name}`, `Medidas aproximadas: ${projectMeasures(p) || 'por definir'}`, `Cantidad: ${p.quantity}`,
  `Fecha: ${WHEN_3D.find((w) => w.id === p.when)!.name}`, `Archivo 3D: ${p.hasFile ? 'sí, lo comparto por este medio' : 'todavía no'}`,
  'Confirmo que la idea es mía o que tengo permiso para usarla.', '', p.description ? `Mi idea: ${p.description}` : 'Mi idea (escríbela aquí):',
].join('\n');

export const projectErrors = (p: Project3D, askDescription = true) => ({
  ...(askDescription && p.description.length < 10 && { description: 'Cuéntanos en una o dos frases qué necesitas.' }),
  ...(!p.rights && { rights: 'Confirma que la idea es tuya o que tienes permiso para usarla.' }),
});

export interface Request3D {
  schema: typeof SCHEMA_3D; version: string; kind: 'catalog' | 'custom';
  id: string; reference: string; revision: number; idempotencyKey: string; createdAt: string; channel: Channel;
  /** La persona abrió WhatsApp o correo, o copió el texto. No prueba que haya enviado el mensaje. */
  status: 'initiated';
  source: { site: string; page: string; placement: string };
  catalogVersion: string; priceType: 'to_be_quoted';
  items: { sku: string; name: string; category: string; color: Color3D; option: string | null; customText: string | null; quantity: number }[];
  project: (Omit<Project3D, 'rights'> & { rightsConfirmed: boolean }) | null;
}
export function buildRequest(i: QuoteIdentity, content: { lines: Line3D[] } | { project: Project3D }, channel: Channel, source: Request3D['source']): Request3D {
  const lines = 'lines' in content ? content.lines : [];
  let project: Request3D['project'] = null;
  if ('project' in content) { const { rights, ...rest } = content.project; project = { ...rest, rightsConfirmed: rights }; }
  return {
    schema: SCHEMA_3D, version: SCHEMA_3D_VERSION, kind: project ? 'custom' : 'catalog',
    id: i.id, reference: i.reference, revision: i.revision, idempotencyKey: `${i.id}:${i.revision}`, createdAt: i.createdAt, channel, status: 'initiated', source,
    catalogVersion: CATALOG_3D_VERSION, priceType: 'to_be_quoted',
    items: lines.map((l) => { const p = productBySku(l.sku)!; return { sku: l.sku, name: p.name, category: p.category, color: l.color, option: l.option || null, customText: l.text || null, quantity: l.qty }; }),
    project,
  };
}

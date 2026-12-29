/** Reglas puras de medición: qué puede salir hacia Google Analytics. Probadas en tests/privacy.test.ts */
export const GA_ID = 'G-B2K4V624GN';
export type Choice = 'si' | 'no';

const EVENTS = ['quote_start', 'product_view', 'add_to_quote', 'whatsapp_click', 'email_click', 'phone_click', 'quote_copy', 'catalog_download', 'catalog_open'];
const slug = (v: unknown) => typeof v === 'string' && /^[a-z][a-z-]{1,39}$/.test(v);
const count = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e6;
/** Lista cerrada: lo que no está aquí no sale, aunque alguien lo agregue a un evento por error. */
const PARAMS: Record<string, (v: unknown) => boolean> = {
  size: slug, color: slug, package: slug, location: slug, boxes: count, pieces: count, with_list: (v) => typeof v === 'boolean',
};

export function safeEvent(name: string, params: Record<string, unknown> = {}): [string, Record<string, unknown>] | null {
  if (!EVENTS.includes(name)) return null;
  return [name, Object.fromEntries(Object.entries(params).filter(([k, v]) => PARAMS[k]?.(v)))];
}

/** Dirección sin parámetros ni ancla: ahí podrían venir datos escritos por alguien. */
export function safeUrl(url: string): string {
  try { const u = new URL(url); return u.origin + u.pathname; } catch { return ''; }
}

/** Sin respuesta no se mide. Global Privacy Control cuenta como rechazo mientras no se acepte de forma expresa. */
export function decide(stored: unknown, gpc: boolean): Choice | null {
  return stored === 'si' || stored === 'no' ? stored : gpc ? 'no' : null;
}

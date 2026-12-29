/**
 * Reparte cada solicitud entre los conectores registrados. Nunca lanza errores ni
 * bloquea WhatsApp o correo: si un conector falla o tarda, la cotización sigue igual.
 */
import { validateLead, withoutContact, type Lead } from './lead.ts';

export interface LeadConnector {
  /** Nombre corto y estable; forma parte del control de duplicados. */
  name: string;
  /** Solo si existe aviso de privacidad vigente: recibe nombre, empresa y notas. */
  includeContact?: boolean;
  /** Milisegundos antes de cancelar. Por omisión, 5000. */
  timeout?: number;
  /** Debe rechazar la promesa si el sistema no confirmó la recepción. */
  send(lead: Lead, options: { signal: AbortSignal }): Promise<unknown>;
}
export type DeliveryStatus = 'delivered' | 'duplicate' | 'failed' | 'invalid';
export interface Delivery { connector: string; status: DeliveryStatus; error?: string }
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'polymart-entregas-v1', KEEP = 30;

export function createDispatcher(connectors: readonly LeadConnector[], store?: Store) {
  const done = new Set<string>(), flying = new Map<string, Promise<Delivery>>();
  try { (JSON.parse(store?.getItem(KEY) ?? '[]') as unknown[]).forEach((k) => typeof k === 'string' && done.add(k)); } catch { /* sin historial */ }
  const remember = (key: string) => {
    done.add(key);
    try { store?.setItem(KEY, JSON.stringify([...done].slice(-KEEP))); } catch { /* sin almacenamiento */ }
  };

  async function deliver(c: LeadConnector, lead: Lead, key: string): Promise<Delivery> {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const limit = new Promise<never>((_, reject) => { timer = setTimeout(() => { abort.abort(); reject(new Error('tiempo agotado')); }, c.timeout ?? 5000); });
      await Promise.race([c.send(c.includeContact ? lead : withoutContact(lead), { signal: abort.signal }), limit]);
      remember(key);
      return { connector: c.name, status: 'delivered' };
    } catch (e) {
      return { connector: c.name, status: 'failed', error: e instanceof Error ? e.message : String(e) };
    } finally { clearTimeout(timer); }
  }

  return async function dispatch(lead: Lead): Promise<Delivery[]> {
    if (!connectors.length) return [];
    const errors = validateLead(lead);
    if (errors.length) return connectors.map((c) => ({ connector: c.name, status: 'invalid', error: errors.join('; ') }));
    return Promise.all(connectors.map((c) => {
      const key = `${c.name}|${lead.idempotencyKey}`;
      if (done.has(key)) return { connector: c.name, status: 'duplicate' } as Delivery;
      // Dos clics seguidos comparten la misma entrega. Una entrega fallida se reintenta en el siguiente clic.
      const pending = flying.get(key) ?? deliver(c, lead, key).finally(() => flying.delete(key));
      flying.set(key, pending);
      return pending;
    }));
  };
}

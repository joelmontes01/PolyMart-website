/** Punto único por el que pasa cada solicitud: medición y conectores. */
import { connectors } from '../integrations';
import { createDispatcher } from '../lib/lead-dispatch';
import { buildLead, type Channel } from '../lib/lead';
import { quote } from './quote-store';

const storage = () => { try { return localStorage; } catch { return undefined; } };
const dispatch = createDispatcher(connectors, storage());
const EVENTS = { whatsapp: 'whatsapp_click', email: 'email_click', copy: 'quote_copy' } as const;

/** Se llama después del clic y no retrasa la apertura de WhatsApp o correo. */
export function submitLead(channel: Channel, placement: string): string {
  const { lines, contact } = quote.get(), identity = quote.markSent();
  const lead = buildLead(identity, lines, contact, channel, { site: 'polymarts.com', page: location.pathname, placement });
  // Mide intención. La referencia y los datos de la persona no se envían: ver src/lib/analytics.ts
  window.pm?.track(EVENTS[channel], { location: placement, with_list: true, boxes: lead.totals.boxes, pieces: lead.totals.pieces });
  dispatch(lead).then((all) => all.forEach((d) => { if (d.status === 'failed' || d.status === 'invalid') console.warn(`Conector ${d.connector}: ${d.error}`); }));
  return lead.reference;
}

/**
 * Envía cada solicitud a la entrada pública del CRM (fase B de docs/CRM-CONEXION.md).
 * La dirección es visible para cualquiera: debe ser la de la entrada, nunca la del
 * CRM, y aquí no va ninguna clave. La firma se agrega entre servidores.
 */
import type { LeadConnector } from '../lib/lead-dispatch';

export const crm = (url: string): LeadConnector => ({
  name: 'crm',
  includeContact: false, // true solo cuando el aviso de privacidad mencione el CRM
  timeout: 5000,
  async send(lead, { signal }) {
    const res = await fetch(url, {
      method: 'POST', signal, keepalive: true, credentials: 'omit', referrerPolicy: 'origin',
      headers: { 'content-type': 'application/json', 'idempotency-key': lead.idempotencyKey },
      body: JSON.stringify(lead),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  },
});

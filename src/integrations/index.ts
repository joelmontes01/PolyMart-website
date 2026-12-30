/**
 * Conectores que reciben las solicitudes de cotización. Hoy no hay ninguno: nada
 * sale del navegador salvo lo que la persona envía por WhatsApp o correo.
 *
 * El del CRM se enciende solo si se compila la versión completa con
 * PUBLIC_CRM_ENDPOINT. No pongas claves: este código es público.
 * Contrato: docs/CRM-INTEGRATION.md. Conexión: docs/CRM-CONEXION.md
 */
import type { LeadConnector } from '../lib/lead-dispatch';
import { INFORMATIVA } from '../lib/mode';
import { crm } from './crm';

const endpoint: string = import.meta.env.PUBLIC_CRM_ENDPOINT ?? '';
export const connectors: LeadConnector[] = !INFORMATIVA && endpoint.startsWith('https://') ? [crm(endpoint)] : [];

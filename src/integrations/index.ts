/**
 * Conectores que reciben las solicitudes de cotización. Hoy no hay ninguno: nada
 * sale del navegador salvo lo que la persona envía por WhatsApp o correo.
 *
 * Para conectar un sistema, crea aquí su archivo y agrégalo a la lista. No pongas
 * claves: este código es público. Requisitos y contrato: docs/CRM-INTEGRATION.md
 */
import type { LeadConnector } from '../lib/lead-dispatch';

export const connectors: LeadConnector[] = [];

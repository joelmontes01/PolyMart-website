# Conexión del sitio con el CRM de PolyMart

**Estado: preparado, no conectado.** El sitio arma y valida cada solicitud, pero no la envía a ningún sistema. Este documento es para quien implemente la conexión desde el CRM o desde n8n.

Todos los datos de los ejemplos son ficticios. No escribas aquí direcciones internas, claves, costos ni registros de clientes: el repositorio alimenta un sitio público.

## Flujo

```
Lista de cotización → clic en WhatsApp, correo o copiar
        ├─ se abre WhatsApp o correo (siempre, sin esperar nada)
        └─ src/scripts/lead.ts → conectores registrados (hoy: ninguno)
                                     └─ punto de entrada propio → CRM
```

| Archivo | Función |
|---|---|
| `src/lib/lead.ts` | Esquema, referencia, revisiones y `validateLead` |
| `src/lib/lead-dispatch.ts` | Entrega: duplicados, tiempo límite y errores aislados |
| `src/integrations/index.ts` | Lista de conectores. **Único archivo existente que se modifica** |
| `docs/schemas/quote-request.v1.schema.json` | JSON Schema para validar en el CRM |

## Qué significa una solicitud

`status` siempre es `initiated`: la persona abrió WhatsApp o correo, o copió el texto. **No prueba que haya enviado el mensaje.** Solo el CRM puede marcarla como recibida, cuando la referencia `PM-XXXXX` aparezca en una conversación o correo real.

Los contactos directos, sin lista, no generan solicitud. Tampoco se envía el teléfono ni el correo del cliente: el sitio no los pide. Ese dato llega con el mensaje.

## Esquema `polymart.quote-request` 1.0

| Campo | Contenido |
|---|---|
| `schema`, `version` | Identificador y versión del contrato |
| `id` | UUID de la lista. Identidad técnica |
| `reference` | `PM-` y 5 caracteres, sin 0, O, 1, I ni L. Es para personas: puede repetirse en casos muy raros, así que no la uses como llave única |
| `revision` | Empieza en 1 y sube cuando cambia la lista o los datos de contacto |
| `idempotencyKey` | `id:revision`. Llave para evitar duplicados |
| `createdAt` | Fecha UTC de esa revisión, según el dispositivo del cliente. Guarda también la hora de llegada |
| `channel` | `whatsapp`, `email` o `copy` |
| `source` | Sitio, página y lugar del botón |
| `contact` | `{ name, company }` o `null`. Opcional |
| `notes` | Hasta 400 caracteres o `null` |
| `items[]` | Producto, tamaño, color, color especial, cajas, piezas, precio por caja y estimado |
| `totals` | Cajas, piezas, estimado y si hay partidas por cotizar |
| `catalogVersion`, `currency`, `taxIncluded`, `priceType` | Origen y tipo de precio: siempre de referencia, en MXN y con IVA |

En color `especial`, `boxPrice` y `estimate` son `null` y el mínimo es de 504 piezas. Los paquetes llegan desglosados en cajas: su precio público equivale a la suma de ellas.

### Ejemplo con contacto y color especial

```json
{
  "schema": "polymart.quote-request",
  "version": "1.0",
  "id": "3f2b8c14-7a5d-4e21-9c36-5b1f0a7d2e48",
  "reference": "PM-7K2QX",
  "revision": 1,
  "idempotencyKey": "3f2b8c14-7a5d-4e21-9c36-5b1f0a7d2e48:1",
  "createdAt": "2027-01-15T16:30:00.000Z",
  "channel": "whatsapp",
  "status": "initiated",
  "source": { "site": "polymarts.com", "page": "/cotizacion/", "placement": "cotizacion" },
  "contact": { "name": "Persona Ejemplo", "company": "Comedor Ficticio" },
  "notes": "Entrega en la mañana",
  "catalogVersion": "2026",
  "currency": "MXN",
  "taxIncluded": true,
  "priceType": "reference",
  "items": [
    { "productId": "charola-mediana", "size": "mediana", "color": "azul", "customColor": null, "boxes": 3, "piecesPerBox": 24, "pieces": 72, "boxPrice": 1740, "estimate": 5220 },
    { "productId": "charola-grande", "size": "grande", "color": "especial", "customColor": "Verde bosque", "boxes": 42, "piecesPerBox": 12, "pieces": 504, "boxPrice": null, "estimate": null }
  ],
  "totals": { "boxes": 45, "pieces": 576, "estimate": 5220, "hasUnpricedItems": true }
}
```

### Ejemplo de la misma lista, corregida y sin contacto

```json
{
  "schema": "polymart.quote-request",
  "version": "1.0",
  "id": "3f2b8c14-7a5d-4e21-9c36-5b1f0a7d2e48",
  "reference": "PM-7K2QX",
  "revision": 2,
  "idempotencyKey": "3f2b8c14-7a5d-4e21-9c36-5b1f0a7d2e48:2",
  "createdAt": "2027-01-15T16:42:10.000Z",
  "channel": "email",
  "status": "initiated",
  "source": { "site": "polymarts.com", "page": "/catalogo/", "placement": "panel" },
  "contact": null,
  "notes": null,
  "catalogVersion": "2026",
  "currency": "MXN",
  "taxIncluded": true,
  "priceType": "reference",
  "items": [
    { "productId": "charola-chica", "size": "chica", "color": "rojo", "customColor": null, "boxes": 2, "piecesPerBox": 24, "pieces": 48, "boxPrice": 1392, "estimate": 2784 }
  ],
  "totals": { "boxes": 2, "pieces": 48, "estimate": 2784, "hasUnpricedItems": false }
}
```

## Lo que debe hacer el punto de entrada

El navegador no puede guardar secretos, así que **el sitio nunca debe llamar al CRM con una clave**. Hace falta un punto de entrada intermedio, en una API propia o en n8n, que guarde la credencial del CRM y cumpla esto:

- `POST` por HTTPS, `application/json`, cuerpo máximo de 64 KB.
- CORS solo para `https://polymarts.com` y para el encabezado `Idempotency-Key`. CORS no autentica: cualquiera puede llamar al punto de entrada.
- Límite de solicitudes por IP y protección contra abuso. Todo lo que llegue es dato no confiable.
- Validar con el JSON Schema y repetir las comprobaciones de `validateLead`: sumas, piezas por caja y llave.
- **Recalcular precios con el catálogo del CRM.** Los importes recibidos solo muestran lo que vio el cliente.
- Tratar nombre, empresa, notas y color especial como texto: escaparlos al mostrarlos y no ejecutar fórmulas al exportar a hojas de cálculo.
- Responder solo después de guardar. No devolver datos de clientes ni detalles internos.

| Respuesta | Significado | Qué debe hacer el conector |
|---|---|---|
| `201` | Guardada | Terminar |
| `200` | Llave ya registrada; sin cambios | Terminar |
| `400`, `422` | Datos o versión no aceptados | Rechazar la promesa. No reintentar en automático |
| `429`, `5xx` | Límite o falla temporal | Rechazar la promesa. El siguiente clic lo intenta de nuevo |

## Duplicados y revisiones

- `idempotencyKey` lleva índice único en el CRM. El navegador recuerda las últimas entregas, pero el control definitivo es del CRM.
- Misma llave con otro `channel`: es la misma solicitud. Se puede agregar el canal al historial, no crear otra.
- Mismo `id` con `revision` mayor: actualiza la solicitud. Una revisión menor que llegue tarde se guarda como historial y no reemplaza a la actual.
- Si la cotización ya se envió, se vendió o se cerró, una revisión nueva **no debe modificarla**: crea una tarea de revisión.
- Una lista vaciada después de enviarse y vuelta a empezar recibe `id` y referencia nuevos.

## Correspondencia propuesta con el CRM

No se consultó el CRM para preparar esto. **Confirma los nombres reales de tablas y campos antes de programar.**

| Área del CRM | Origen | Regla |
|---|---|---|
| Cotizaciones | `id`, `reference`, `revision`, `createdAt`, `channel`, `notes`, `totals` | Crear con estado propio, por ejemplo "Iniciada en sitio" |
| Partidas | `items[]` | Relacionar por `productId` y `color` |
| Productos | `productId` | Tabla de equivalencias con los identificadores del CRM |
| Clientes | `contact` | No crear ni unir clientes en automático: el nombre no identifica a nadie. Proponer y confirmar al recibir el mensaje |
| Tareas | — | Opcional: dar seguimiento cuando la referencia llegue por WhatsApp o correo |
| Ventas, gastos | — | El sitio no los toca |

Estados sugeridos: `iniciada` → `recibida` → `cotizada` → `ganada` o `perdida`. Las que no se confirmen pueden archivarse a los 14 días.

## Cómo registrar un conector

1. Crea `src/integrations/crm.ts`. Esto es una **plantilla no funcional**; la dirección se define al implementar.

   ```ts
   import type { LeadConnector } from '../lib/lead-dispatch';

   export const crm = (url: string): LeadConnector => ({
     name: 'crm',
     includeContact: false, // true solo con aviso de privacidad vigente
     timeout: 5000,
     async send(lead, { signal }) {
       const res = await fetch(url, {
         method: 'POST', signal, keepalive: true, credentials: 'omit',
         headers: { 'content-type': 'application/json', 'idempotency-key': lead.idempotencyKey },
         body: JSON.stringify(lead),
       });
       if (!res.ok) throw new Error(`HTTP ${res.status}`);
     },
   });
   ```

2. Agrégalo a la lista de `src/integrations/index.ts`. No cambies el configurador ni la lista de cotización.
3. Actualiza las dos pruebas que hoy exigen cero conectores y ningún servicio externo salvo Analytics.

La dirección será visible en el navegador: debe ser la del punto de entrada, no la del CRM. Para apagar la conexión basta con vaciar la lista y volver a publicar.

Sin `includeContact`, el conector recibe `contact` y `notes` en `null`. El color especial sí viaja, porque forma parte del producto.

## Versiones

- Agregar un campo opcional: sube a `1.1`. El receptor acepta cualquier `1.x` e ignora lo que no conozca.
- Quitar, renombrar o cambiar el significado de un campo: `2.0`, con archivo de esquema nuevo. El receptor mantiene ambas versiones hasta que no lleguen de la anterior; hay visitantes con la página abierta desde antes.
- Un cambio de precios o catálogo no cambia el esquema: se refleja en `catalogVersion`.

## Antes de activar

- [ ] Aviso de privacidad actualizado para mencionar el CRM, si se enviará nombre, empresa o notas.
- [ ] Punto de entrada con las reglas de arriba y registros sin datos personales.
- [ ] Equivalencias de productos y colores confirmadas en el CRM.
- [ ] Definido quién marca una solicitud como recibida.

## Pruebas de aceptación

1. Los dos ejemplos se guardan y quedan como una sola cotización en revisión 2.
2. Repetir el primero no crea nada nuevo ni regresa la revisión.
3. Diez envíos simultáneos con la misma llave dejan un solo registro.
4. Un importe alterado se rechaza o se recalcula; nunca se toma como precio.
5. `version: "2.0"`, JSON roto, partidas vacías y cuerpos de más de 64 KB se rechazan.
6. Con el punto de entrada apagado o lento, WhatsApp y correo abren igual.
7. Texto con HTML o que empieza con `=` se muestra como texto.

Del lado del sitio, `npm test` cubre esquema, duplicados, tiempo límite y fallas con conectores de prueba.

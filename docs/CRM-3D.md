# PolyMart 3D y el CRM

**Estado: contrato listo, sin conexión.** La tienda 3D arma el mensaje de WhatsApp o correo y guarda la lista solo en el navegador. No envía nada al CRM. Para conectarla se usa el mismo camino que Charolas ([CRM-CONEXION.md](CRM-CONEXION.md)) y hace falta autorización de Joel.

Todos los ejemplos son ficticios. Aquí no van precios, costos, direcciones internas, claves ni datos de clientes: el repositorio es público.

## Qué recibe el CRM

| Recurso | Uso |
|---|---|
| `/3d/catalogo.json` | Catálogo vigente: clave, nombre, categoría, medidas, opciones, límites y estado. Sin precios |
| `docs/schemas/3d-request.v1.schema.json` | Validación de una solicitud |
| `docs/ejemplos/3d-request.catalogo.json` | Ejemplo de selección del catálogo |
| `docs/ejemplos/3d-request.proyecto.json` | Ejemplo de proyecto a medida |
| `src/lib/quote-3d.ts`, función `buildRequest` | Genera el objeto |

## Cómo distinguir las tiendas

| | Charolas | PolyMart 3D |
|---|---|---|
| `schema` | `polymart.quote-request` | `polymart.3d-request` |
| Referencia | `PM-XXXXX` | `3D-XXXXX` |
| Cantidad | Cajas | Piezas |
| Precio | Referencia pública | Siempre por cotizar (`to_be_quoted`) |

Usa un campo `unidad_negocio` con valores `charolas` y `3d`. Así comparten clientes y seguimiento sin mezclar ventas.

## Campos

- `kind`: `catalog` trae `items`; `custom` trae `project`. Nunca los dos.
- `status: initiated`: la persona abrió WhatsApp o correo, o copió el texto. No prueba que lo haya enviado.
- `idempotencyKey`: `id:revision`. Si llega repetida, ignórala. Si cambia la revisión, actualiza la misma oportunidad.
- `items[].customText`: lo escribe la persona y puede incluir un nombre. Trátalo como dato personal.
- `project`: medidas en centímetros; 0 significa sin definir.
- `project.rightsConfirmed`: declaración de la persona. No sustituye la revisión de derechos.

## Etapas sugeridas

Nueva → En revisión técnica → Cotizada → Diseño aprobado → Muestra aprobada → En producción → Entregada → Cerrada.

Antes de pasar a **Cotizada** deben estar resueltos: derechos, archivo o diseño, color, medida, cantidad y fecha.

## Captura manual mientras no hay conexión

El mensaje de WhatsApp incluye la referencia `3D-XXXXX`, las claves, colores, opciones, textos y cantidades. Con eso se registra la oportunidad a mano.

# Aviso de privacidad: pendientes y configuración

La página está en `/aviso-de-privacidad/`. El texto es un borrador basado en la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (DOF, 20 de marzo de 2025). **Pide a un abogado que lo revise.**

| Versión del sitio | Qué muestra el aviso |
|---|---|
| `informativa` | Provisional: "Monterrey, Nuevo León, México" solo como ubicación comercial, y la nota de que faltan identidad y domicilio. No aparece tu nombre ni afirma cumplir la ley |
| `completa` | Definitivo, con los dos secretos de abajo. Sin ellos no se publica |

> No escribas aquí, ni en ningún archivo, commit, incidencia o comentario, el nombre legal ni el domicilio. El repositorio es público.

## Lo que falta

| Dato | Estado | Dónde se captura |
|---|---|---|
| Nombre legal completo | Autorizado solo para el aviso | Secreto `AVISO_NOMBRE` |
| Domicilio para recibir notificaciones | **Pendiente** | Secreto `AVISO_DOMICILIO` |

La clave fiscal, el régimen y los datos bancarios no son requisito del aviso. No los captures.

**Para registrarlos:** GitHub → repositorio → **Settings → Secrets and variables → Actions → pestaña Secrets → New repository secret**. No uses la pestaña *Variables*: su contenido aparece en los registros, que son públicos.

`AVISO_DOMICILIO` va en una línea: calle, número, colonia, código postal, municipio y estado. Si falta algo, la publicación de la versión completa se detiene.

## Qué domicilio usar

La ley pide identidad y domicilio del responsable. "Monterrey, Nuevo León" no basta. Las guías del antiguo INAI lo describen como el domicilio designado para oír y recibir notificaciones, así que no tiene que ser tu casa. Son anteriores a la ley de 2025: confírmalo con el abogado.

| Opción | Condición |
|---|---|
| Despacho contable o jurídico | Autorización por escrito y aviso inmediato de lo que llegue |
| Oficina virtual o centro de negocios | Contrato que permita recibir notificaciones y correspondencia a tu nombre. Tiene costo |
| Local u oficina de un familiar o socio | Autorización por escrito y alguien que reciba |

Evita un apartado postal o una dirección donde nadie recibe.

**El aviso es público.** La página lleva `noindex`, que solo pide a los buscadores no mostrarla. No impide que alguien la lea, la copie o la comparta, ni garantiza que no aparezca en otros sitios. Usa un domicilio que aceptes hacer público.

## Datos que se tratan

| Dónde | Qué | Control |
|---|---|---|
| Navegador del cliente | Lista, color especial, nombre, empresa, notas, referencia y decisión sobre medición | "Borrar estos datos" en la lista; "Borrar mi lista y mis datos" en el aviso |
| WhatsApp (Meta) | Número, perfil y mensaje enviado | El cliente decide enviarlo |
| Correo (Gmail, Google) | Dirección y mensaje | Igual |
| Google Analytics | Páginas y eventos, solo si acepta | "Rechazar" o retirar el permiso en el aviso |
| GitHub Pages | Registros técnicos, como la IP | Los administra GitHub |
| Fuera del sitio | Entrega, pago y datos fiscales de la factura | Tú: teléfono, correo y archivos |

Analytics recibe solo los datos de la lista cerrada de `src/lib/analytics.ts`: tamaño, color, paquete, cajas, piezas, ubicación del botón y si llevaba lista. No recibe la referencia `PM-XXXXX`, mensajes, notas, contacto ni parámetros de la dirección. El mensaje de la lista tampoco queda en los enlaces, donde la medición automática de clics de salida podría leerlo.

## Puntos para el abogado

1. Si el domicilio elegido cumple como domicilio del responsable.
2. Si basta el consentimiento tácito para cotizar y si Meta, Google y GitHub actúan como encargados o hay transferencia.
3. Los plazos de respuesta (20 y 15 días hábiles) y los requisitos de la solicitud. Los textos oficiales no se pudieron abrir al redactar; se consultaron en resultados de búsqueda.
4. Si hay un nuevo reglamento. El de 2011 seguía como referencia en las fuentes consultadas.
5. Los plazos de conservación que correspondan a tu contabilidad.

## Compromisos que el aviso hace por ti

- Responder solicitudes de datos recibidas en el correo de contacto dentro del plazo.
- No vender datos ni usarlos para publicidad.
- Eliminar conversaciones y cotizaciones que ya no necesites.
- Compartir con quien entrega o lleva la contabilidad solo lo necesario.

Valen también para la versión informativa. Si alguno no es cierto, cambia el texto antes de publicar. Con cada cambio actualiza `PRIVACY_DATE` en `src/data/site.ts`. Antes de conectar el CRM, agrégalo al aviso.

# Conectar el CRM: código, reparto e instrucciones

El CRM existente es privado y así debe seguir. Este documento es para quien lo programa. Los datos de los ejemplos son ficticios. No agregues aquí la dirección del CRM, claves ni registros.

| Fase | Qué hace | Estado |
|---|---|---|
| **A. Importar** | Pegas un mensaje de WhatsApp o correo y el CRM propone la cotización. Funciona con la versión informativa del sitio | Código listo; falta la pantalla en el CRM |
| **B. Automática** | El sitio avisa al CRM cuando alguien prepara una cotización | Código listo y apagado |

**A va primero:** registra mensajes recibidos de verdad. B registra intenciones, porque abrir WhatsApp no prueba que se haya enviado. Juntas se complementan: B crea la solicitud como `iniciada` y A la confirma como `recibida` con la misma referencia `PM-XXXXX`.

## Qué copiar

Conserva las carpetas para que funcionen las importaciones. No tienen dependencias externas; usan TypeScript, Web Crypto, `Request` y `Response` estándar.

| Archivo | Uso |
|---|---|
| `src/lib/catalog.ts`, `quote.ts`, `lead.ts` | Precios públicos, reglas y validación del contrato |
| `integrations/crm/parse-message.ts` | `parseMessages(texto)`, sin red ni base de datos |
| `integrations/crm/schema.sql` | Tablas `solicitudes`, `solicitud_eventos` y `limites` |
| `integrations/crm/requests.ts` | `importRequest` (fase A) y `saveLead` (fase B) |
| `integrations/crm/receiver.ts` | `createGateway`, `createIngest`, `createLimiter` y la firma |
| `integrations/crm/ejemplos/` | Mensajes, solicitudes JSON y `resultados.json` con la lectura esperada |
| `docs/schemas/quote-request.v1.schema.json` | JSON Schema del contrato |
| `tests/crm.test.ts` | Pruebas para adaptar |

Si importas archivos `.ts` con extensión, activa `allowImportingTsExtensions`. La base sigue la interfaz de D1: `prepare().bind().first()/run()` y `batch()` como una sola transacción. Con otra base, adapta esas cuatro funciones.

## Fase A: Importar solicitud

1. Ejecuta `schema.sql` como migración. Solo agrega tablas.
2. Agrega la pantalla **Importar solicitud**: un cuadro para pegar y el canal (WhatsApp o correo).
3. `parseMessages(texto)` devuelve una entrada por solicitud. Muestra partidas editables, totales recalculados, `issues`, `extra`, `details` y las pistas de contacto.
4. Al confirmar, llama en el servidor, con la sesión verificada, a `importRequest(db, parsed, { channel, lines })`. Vuelve a leer el texto en el servidor; del navegador acepta solo las partidas corregidas, pasadas por `normalizeLines` de `quote.ts`.
5. Muestra el resultado:

| `result` | Qué hacer |
|---|---|
| `creada` | Abrir la solicitud |
| `recibida` | Ya existía como `iniciada`; quedó confirmada |
| `duplicada` | Abrir la existente. Si es otro pedido sin referencia, ofrecer "Guardar como nuevo" (`allowDuplicate`) |
| `revisar` | La referencia llegó con otra lista. Mostrar ambas y decidir |

6. **Convertir en cotización** es otro botón. Usa la lógica que el CRM ya tiene para crear cotizaciones, guarda su identificador en `quote_id` y cambia `status` a `convertida` en la misma transacción. Si ya está convertida, abre la cotización existente.

**Qué reconoce**

| `kind` | Origen | `ready` |
|---|---|---|
| `lista` | Mensaje del sitio con referencia | `true` si todo cuadra |
| `empresa` | Correo con campos llenos | Siempre `false` |
| `libre` | "10 cajas medianas azules y 5 cajas grandes negras" | Siempre `false` |

`lines` sale de reglas fijas, no de inteligencia artificial: no inventa y no tiene costo. Lo dudoso va a `issues`. El importe del mensaje nunca se usa; se recalcula con el precio público.

**Cliente:** no lo crees ni lo unas en automático. Propón coincidencias por teléfono o correo y deja que la persona elija. `hints` son pistas, no datos confirmados.

## Fase B: conexión automática

```
navegador ──► entrada pública ──► CRM privado
              createGateway       createIngest
              valida, limita      verifica firma,
              y firma             valida y guarda
```

- **Dos servicios.** La entrada es un sitio aparte, público y sin datos del CRM. El CRM no se abre al público.
- **Dos controles para entrar al CRM:** el acceso entre servicios de la plataforma y la firma `HMAC-SHA256` de `marca de tiempo.cuerpo`, válida 5 minutos.
- **CORS no es seguridad.** Solo filtra ruido; cualquiera puede llamar a la entrada. Por eso valida, limita y no devuelve datos.
- El navegador no lleva claves. La dirección de la entrada es pública; la del CRM, no.
- Si el CRM no puede recibir llamadas de otro servicio sin volverse público, **detente y avisa**. No abras el CRM.

**Secretos, solo en la plataforma, nunca en código, chat o repositorio:**

| Nombre | Dónde | Contenido |
|---|---|---|
| `POLYMART_FIRMA` | Entrada y CRM | Aleatorio de 32 bytes o más, igual en ambos |
| `POLYMART_FIRMA_ANTERIOR` | CRM | Vacío. Solo durante un cambio de secreto |
| `POLYMART_LIMITE` | Entrada | Otro aleatorio, para la huella de direcciones IP |

La dirección interna del CRM y su credencial de servicio también son secretos de la entrada.

```ts
// Entrada pública: POST y OPTIONS /solicitudes
const gateway = createGateway({
  origin: 'https://polymarts.com',
  secret: env.POLYMART_FIRMA,
  allow: createLimiter(env.DB, { secret: env.POLYMART_LIMITE }),
  client: (req) => ipDeLaPlataforma(req),              // encabezado que pone la plataforma
  forward: async (body, headers) => (await llamarAlCrm(body, headers)).status,
});
// CRM privado: POST en una ruta interna
const ingest = createIngest({ db: env.DB, secrets: [env.POLYMART_FIRMA, env.POLYMART_FIRMA_ANTERIOR ?? ''] });
```

`ipDeLaPlataforma` y `llamarAlCrm` dependen de la plataforma: son lo único que falta escribir. Nunca uses un encabezado que pueda poner el visitante.

La entrada devuelve `201` guardada, `200` repetida, `400`, `413`, `415` o `422` rechazada, `429` límite y `502` falla temporal. Nombre, empresa y notas se eliminan mientras `includeContact` sea `false`. WhatsApp y correo abren igual aunque todo esto falle.

**Limpieza:** borra o archiva las `iniciada` con más de 14 días y su historial. Si una solicitud importada y otra del sitio comparten referencia, muéstralas juntas.

## Qué falta saber del CRM

Solo estructura, nunca registros reales:

1. Campos obligatorios de cotizaciones, partidas y clientes.
2. Identificadores de las tres charolas y los siete colores, y cómo se captura un color especial.
3. Estados de una cotización y cómo se generan los folios.
4. Tipo de base de datos, migraciones y si admite transacciones.
5. Mecanismo de acceso entre servicios y qué encabezado trae la dirección IP real.
6. Si hay ambiente de prueba y respaldo.
7. Dirección pública de la entrada, cuando exista.

## Reparto

| Repositorio del sitio | CRM |
|---|---|
| Contrato, lector, guardado, firma, límite, conector y pruebas | Migración, pantalla de importación y conversión a cotización |
| Corregir el código compartido si algo no cuadra | Entrada pública, secretos y acceso entre servicios |
| Activar `PUBLIC_CRM_ENDPOINT` y actualizar el aviso | Confirmar con las pruebas de abajo |

No copies ni reescribas las reglas de precios o el formato del mensaje en el CRM. Si necesitas un cambio, pídelo aquí para que ambos lados sigan iguales.

## Pruebas de aceptación, con datos ficticios

**Fase A**
- [ ] Cada archivo de `ejemplos/` da lo que indica `resultados.json`.
- [ ] Importar dos veces el mismo mensaje deja una solicitud.
- [ ] `whatsapp-alterado.txt` muestra la diferencia y guarda $5,220, no $2,000.
- [ ] La misma referencia con otra lista no modifica una cotización convertida.
- [ ] Convertir dos veces no crea dos cotizaciones.
- [ ] HTML o texto que empieza con `=` se muestra como texto; al exportar se usa `safeCell`.
- [ ] Sin sesión, la pantalla y su ruta de servidor rechazan la solicitud.

**Fase B**
- [ ] Las siete pruebas de [CRM-INTEGRATION.md](CRM-INTEGRATION.md#pruebas-de-aceptación).
- [ ] Sin firma, con firma incorrecta o de hace 6 minutos: `401` y nada guardado.
- [ ] En ventana privada, el CRM sigue pidiendo iniciar sesión.
- [ ] Ningún secreto aparece en el código, los registros o el navegador.

## Activar la fase B

Requiere autorización, la versión **completa** del sitio y el aviso con mención del CRM. Se define `PUBLIC_CRM_ENDPOINT` en el paso de compilación de `deploy.yml` y se publica a mano. Para apagarla, se quita y se vuelve a publicar.

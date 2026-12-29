# Guía de lanzamiento

Nada de esto está hecho todavía. Todo es gratuito y requiere tus cuentas.

## 1. Publicar

Integrar la rama a `main` **no publica**: solo corre las pruebas. El sitio sale cuando lo ejecutas a mano.

1. Registra los secretos `AVISO_NOMBRE` y `AVISO_DOMICILIO` y pide la revisión legal: [AVISO-PRIVACIDAD.md](AVISO-PRIVACIDAD.md).
2. En **Settings → Environments → github-pages**, deja solo `main` como rama permitida. Opcional y gratuito: agrégate en **Required reviewers** para aprobar cada publicación.
3. Integra la rama a `main` y espera a que **Actions → Publicar sitio → probar** quede en verde.
4. **Actions → Publicar sitio → Run workflow**, rama `main`, escribe `PUBLICAR`.
5. El proceso comprueba los datos legales, prueba, compila, publica y revisa el sitio real: HTTPS, páginas, sitemap, robots, 404, PDF y aviso. Si falla antes de `publicar`, el sitio anterior sigue en línea.

Para repetir la revisión: `node scripts/verify-live.mjs`.

**Volver atrás:** si ya publicaste con este proceso, revierte el cambio en `main` y vuelve a ejecutarlo. Para regresar al sitio original (`3a47e17`), revierte la integración completa y cambia Pages a **Deploy from a branch → main**.

## 2. Revisar el mismo día

- [ ] `https://polymarts.com/`, `/sitemap.xml` y `/robots.txt` abren. `http://` y `www.` llevan al mismo sitio con HTTPS.
- [ ] `/Gracias.html` lleva a `/cotizacion/` y una dirección inventada muestra la página 404.
- [ ] Desde un celular: arma una lista, envíala por WhatsApp y confirma que llega con su referencia `PM-XXXXX`.
- [ ] Abre el sitio en una ventana privada: Rechazar no debe crear cookies `_ga`; Aceptar sí debe aparecer en Analytics.
- [ ] Prueba el correo de empresa y la descarga del PDF.
- [ ] [Prueba de resultados enriquecidos](https://search.google.com/test/rich-results) con una charola. Puede avisar que falta `offers`, `review` o `aggregateRating`: es intencional, porque los precios son de referencia y no hay reseñas.
- [ ] [PageSpeed Insights](https://pagespeed.web.dev/) en inicio, catálogo y una charola.

## 3. Google Search Console

1. En [Search Console](https://search.google.com/search-console) agrega la propiedad **Prefijo de URL** `https://polymarts.com/`. No requiere tocar el DNS.
2. Elige **Etiqueta HTML**, copia solo el valor de `content` en `VERIFICATION.google` (`src/data/site.ts`) y publica. Si tu cuenta administra Analytics, prueba primero ese método.
3. **Sitemaps:** envía `sitemap.xml`. Es la misma dirección del sitio anterior; si ya estaba registrada, vuelve a enviarla.
4. **Inspección de URLs:** solicita indexar inicio, catálogo, las tres charolas, restaurantes, comedores, mayoreo y Monterrey.
5. Revisa si existe un ajuste para aparecer en funciones de IA generativa y confirma que esté permitido.
6. A las 2 y 6 semanas revisa **Páginas** y **Rendimiento**. Interesan las consultas sin la palabra PolyMart.

## 4. Bing, que también alimenta a Copilot

En [Bing Webmaster Tools](https://www.bing.com/webmasters) importa el sitio desde Search Console, o usa `VERIFICATION.bing` en el mismo archivo. Envía `https://polymarts.com/sitemap.xml`.

## 5. Perfil de Empresa en Google

Es lo que más ayuda en búsquedas como "charolas en Monterrey". En [Google Business](https://business.google.com/):

- Regístrate como negocio con **área de servicio** y oculta la dirección.
- Usa exactamente el nombre, teléfono y sitio publicados: PolyMart, 81 1683 5087, polymarts.com.
- Sube fotos propias y pide reseñas solo a clientes reales.

Mantén los mismos datos en Facebook y agrega ahí el enlace al sitio.

## 6. ChatGPT, Gemini y Claude

`robots.txt` ya permite sus rastreadores. No hay registro ni garantía de aparecer; dependen de que el sitio sea accesible, esté indexado y otros sitios lo mencionen. Una vez al mes pregunta, sin mencionar la marca: "proveedor de charolas de plástico para restaurante en Monterrey". Anota si aparece PolyMart y qué fuentes citan.

## 7. Analytics: un clic no es una cotización

| Evento | Qué significa |
|---|---|
| `quote_start`, `product_view`, `add_to_quote` | Usó el catálogo |
| `whatsapp_click`, `email_click`, `phone_click` | Abrió el canal. `with_list` indica si llevaba lista; no prueba que escribiera |
| `quote_copy` | Copió su lista |
| `catalog_download`, `catalog_open` | Abrió o descargó el PDF |
| `generate_lead` | **Reservado.** Cotización recibida de verdad. El sitio nunca lo envía |

Solo se mide a quien acepta, así que las cifras serán menores que las visitas reales. Sirven para comparar, no para contar clientes.

1. En **Administrar → Eventos**, marca `whatsapp_click` como evento clave. Llámalo "intención" en tus reportes.
2. En **Definiciones personalizadas**, crea dimensiones de evento: `with_list`, `location`, `size`, `color`, `package`.
3. En **Flujos de datos → Web → Medición mejorada**, apaga **Clics de salida** e **Interacciones con formularios**. El sitio ya mide esos clics y así no se duplican.
4. En el mismo flujo, activa **Ocultar datos** para direcciones de correo. No actives la recopilación de datos proporcionados por el usuario ni Google Signals.
5. En **Retención de datos**, deja 2 meses si no necesitas más.
6. **Tiempo real:** abre el sitio, acepta la medición y confirma los eventos.

**Contar las recibidas:** cada mensaje llega con su referencia `PM-XXXXX`. En WhatsApp Business usa etiquetas (Nueva, Cotizada, Ganada, Perdida) y anota en una hoja privada: fecha, referencia, canal, piezas, estado e importe final. La referencia no se envía a Analytics, para no relacionar la navegación con una persona. Compara totales por semana. No guardes esa hoja en este repositorio.

El CRM podrá hacerlo después: [CRM-INTEGRATION.md](CRM-INTEGRATION.md).

## 8. Pendientes que dependen de ti

- Domicilio para notificaciones y revisión legal del aviso: [AVISO-PRIVACIDAD.md](AVISO-PRIVACIDAD.md).
- Fotografías propias de las charolas chica y grande.
- Dar de baja lo que quede de la cuenta anterior del formulario, si aún existe.

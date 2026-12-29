# Guía de lanzamiento

Nada de esto está hecho todavía. Todo es gratuito y requiere tus cuentas.

## 1. Publicar

1. GitHub → **Settings → Pages → Source: GitHub Actions**. Hazlo antes de integrar; si no, GitHub mostraría el código en lugar del sitio.
2. GitHub → **Settings → Environments → github-pages → Deployment branches**: deja solo `main`. El workflow ya lo exige; esto agrega un segundo candado.
3. Integra la rama a `main`. La publicación inicia sola y se detiene si falla alguna prueba.
4. En **Settings → Pages**, confirma el dominio `polymarts.com` y activa **Enforce HTTPS**.

**Volver atrás:** revierte en `main` el commit de integración. Ese commit también retira el workflow, así que después regresa Pages a **Deploy from a branch → main**. El sitio original es el commit `1623535`.

## 2. Revisar el mismo día

- [ ] `https://polymarts.com/`, `/sitemap.xml` y `/robots.txt` abren. `http://` y `www.` llevan al mismo sitio con HTTPS.
- [ ] `/Gracias.html` lleva a `/cotizacion/` y una dirección inventada muestra la página 404.
- [ ] Desde un celular: arma una lista, envíala por WhatsApp y confirma que llega con su referencia `PM-XXXXX`.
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

1. En **Administrar → Eventos**, marca como evento clave `whatsapp_click`. Llámalo "intención" en tus reportes.
2. En **Definiciones personalizadas**, crea dimensiones de evento: `with_list`, `quote_ref`, `location`, `size`, `color`.
3. **DebugView** o **Tiempo real:** abre el sitio y confirma los eventos. Solo mide en `polymarts.com`.
4. En **Medición mejorada**, los clics a WhatsApp también aparecen como `click`. No los sumes con `whatsapp_click`.

**Contar las recibidas:** cuando llegue un mensaje, busca su referencia. En WhatsApp Business usa etiquetas (Nueva, Cotizada, Ganada, Perdida) y anota en una hoja privada: fecha, referencia, canal, piezas, estado e importe final. La tasa real es referencias recibidas ÷ referencias distintas con `whatsapp_click`. No guardes esa hoja en este repositorio.

El CRM podrá hacerlo después: [CRM-INTEGRATION.md](CRM-INTEGRATION.md).

## 8. Pendientes que dependen de ti

- Datos legales para el aviso de privacidad. El sitio usa Analytics y permite escribir nombre y empresa.
- Fotografías propias de las charolas chica y grande.
- Dar de baja lo que quede de la cuenta anterior del formulario, si aún existe.

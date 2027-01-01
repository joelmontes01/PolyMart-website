# PolyMart

Sitio de [polymarts.com](https://polymarts.com): catálogo interactivo de charolas con lista de cotización por WhatsApp. Es un sitio estático hecho con [Astro](https://astro.build); no tiene servidor ni base de datos. Se compila en dos versiones, `informativa` y `completa`: ver [Publicación](#publicación).

## Uso local

Requiere Node 22 o posterior.

```bash
npm install
npm run dev        # http://localhost:4321
npm test           # reglas de precios, piezas y mensaje de WhatsApp
npm run check      # tipos
npm run build      # genera dist/ (versión completa, con el aviso en borrador)
PUBLIC_MODO_SITIO=informativa npm run build   # versión informativa
npm run test:e2e   # pruebas de navegador sobre dist/ (necesita Playwright con Chromium)
```

## Qué editar

| Para cambiar | Archivo |
|---|---|
| Precios, medidas, piezas por caja, colores, paquetes, mínimo de color especial | `src/lib/catalog.ts` |
| Teléfono, correo, menú, preguntas, aplicaciones, notas de precio | `src/data/site.ts` |
| Texto del mensaje de WhatsApp | `quoteMessage` en `src/lib/quote.ts` |
| Fotos | `src/data/media.ts` (procedencia en `ASSET_SOURCES.md`) |
| Título y descripción de una página | `<Layout title description>` en `src/pages/…` |
| Colores y tipografía del sitio | `src/styles/global.css` |

Todo `src/lib` y `src/data` termina en el navegador: no pongas costos, márgenes ni datos internos. Después de cambiar un precio corre `npm test`; verifica que los paquetes sigan sumando lo publicado.

### PDF del catálogo

`public/catalogo/PolyMart-Catalogo-Charolas-2027.pdf` es el archivo oficial 2027, con metadatos de autor retirados sin cambiar el contenido, y la fuente de los datos comerciales. La versión para celular está en `public/catalogo/PolyMart-Catalogo-2027-WhatsApp.pdf`. El archivo con nombre 2026 es un alias del PDF 2027 para no romper enlaces anteriores. Para actualizarlo, reemplaza los PDF y el alias, corrige `src/lib/catalog.ts` si cambió algún dato y regenera la portada:

```bash
pdftoppm -r 130 -f 1 -l 1 -jpeg -singlefile public/catalogo/PolyMart-Catalogo-Charolas-2027.pdf src/assets/photos/catalogo-portada
```

Si el archivo no existe, los botones de descarga se ocultan solos. El número de páginas está escrito en `src/pages/catalogo/index.astro`.

### Fotos

- **Un color de charola:** reemplaza su archivo en `originals/` y corre `npm run photos` (requiere `pip install pillow numpy scipy`). El script endereza, recorta y mide el tono de los círculos.
- **Texturas y ambiente:** reemplaza el archivo en `src/assets/photos/`.
- **Imagen al compartir enlaces:** `npm run og`.

Astro genera las versiones WebP y los tamaños al compilar.

## Cómo funciona la cotización

1. `src/scripts/configurator.ts` lee el formulario y actualiza la escena (`src/scripts/scene.ts`): charola a escala, cotas y cajas.
2. `src/scripts/quote-store.ts` guarda la lista en `localStorage`. No se envía a ningún lado hasta que la persona toca WhatsApp o correo.
3. `src/scripts/quote-ui.ts` dibuja la lista en el panel lateral y en `/cotizacion/`.

Enlaces directos: `/catalogo/?tamano=mediana&color=azul&cajas=3`. Tamaños: `chica`, `mediana`, `grande`. Colores: `rojo`, `azul`, `negro`, `cafe`, `gris`, `blanco`, `beige`, `especial`.

**Solicitudes:** `src/scripts/lead.ts` es el punto único por el que pasa cada cotización. Le da una referencia `PM-XXXXX`, la mide y la entrega a los conectores de `src/integrations/index.ts`, donde hoy no hay ninguno activo.

**CRM:** `integrations/crm/` es código para el servidor del CRM, no para el sitio: lee los mensajes de WhatsApp y correo, guarda solicitudes sin duplicarlas y recibe envíos firmados. Contrato en [docs/CRM-INTEGRATION.md](docs/CRM-INTEGRATION.md) y conexión en [docs/CRM-CONEXION.md](docs/CRM-CONEXION.md). Si cambias `quoteMessage`, corre `npm test`: el lector depende de ese formato.

**Google Analytics** (`G-B2K4V624GN`), solo en la versión completa, en polymarts.com y si la persona acepta: `quote_start`, `product_view`, `add_to_quote`, `whatsapp_click`, `email_click`, `phone_click`, `quote_copy`, `catalog_download`, `catalog_open`. Miden intención, no cotizaciones recibidas; ver [docs/LANZAMIENTO.md](docs/LANZAMIENTO.md).

**SEO:** los textos de cada tamaño están en `src/data/size-pages.ts`. Toda página nueva en `src/pages` entra sola a `/sitemap.xml`; agrégala a `LANDINGS` en `src/data/site.ts` para enlazarla desde el pie. `npm run test:seo` revisa títulos, enlaces, datos estructurados y contenido repetido.

**Contenido complementario al Catálogo 2027:** factura por WhatsApp (sitio original), y el paquete sugerido para cada tipo de operación (`pkg` en `src/data/site.ts`, propuesta del sitio).

## Publicación

`.github/workflows/deploy.yml` prueba cada cambio en `main`, pero **solo publica a mano**: Actions → Publicar sitio → Run workflow → versión → `PUBLICAR`. La `informativa` no capta datos ni usa Analytics; la `completa` se detiene si faltan los datos legales. Pasos en [docs/LANZAMIENTO.md](docs/LANZAMIENTO.md).

**Privacidad:** el nombre y el domicilio del aviso son secretos de GitHub, nunca texto del repositorio: [docs/AVISO-PRIVACIDAD.md](docs/AVISO-PRIVACIDAD.md). Un dato nuevo para Analytics debe agregarse a `src/lib/analytics.ts`; lo demás se descarta.

El dominio está en `public/CNAME`. Para volver atrás, revierte el commit de integración en `main`; la landing original está en el historial (`3a47e17`).

## Pendientes

- Domicilio para notificaciones y revisión legal del aviso de privacidad.
- Fotos propias de los tamaños chica y grande; hoy se usa la mediana ajustada a cada medida y así se indica.
- Exportar los TIFF del proveedor a JPEG de menos de 10 MB para poder usarlos.

## Limitaciones

- WhatsApp no permite adjuntar imágenes desde un enlace; por eso existe el botón para guardar la imagen.
- GitHub Pages no permite configurar encabezados como CSP o HSTS. Haría falta otro hosting o un proxy.
- `npm audit` reporta avisos en `svgo`, dependencia interna de Astro. Solo interviene al compilar y no llega al sitio.

# PolyMart

Sitio de [polymarts.com](https://polymarts.com): catálogo interactivo de charolas con lista de cotización por WhatsApp. Es un sitio estático hecho con [Astro](https://astro.build); no tiene servidor, base de datos ni variables de entorno.

## Uso local

Requiere Node 22 o posterior.

```bash
npm install
npm run dev        # http://localhost:4321
npm test           # reglas de precios, piezas y mensaje de WhatsApp
npm run check      # tipos
npm run build      # genera dist/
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

Guárdalo como `public/catalogo/PolyMart-Catalogo-Charolas-2026.pdf`. El botón de descarga aparece solo en el siguiente build. Hoy falta el archivo.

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

**HubSpot:** `/cotizacion/` ofrece el mismo formulario que usaba el sitio anterior y lo carga solo si la persona lo pide. Si no abre en 10 segundos, muestra WhatsApp y correo.

**Google Analytics** (`G-B2K4V624GN`), solo en producción: `quote_start`, `product_view`, `add_to_quote`, `quote_submit`, `quote_success`, `whatsapp_click`, `email_click`, `phone_click`, `catalog_download`.

## Publicación

`.github/workflows/deploy.yml` publica al llegar cambios a `main`. Antes del primer despliegue, en GitHub: **Settings → Pages → Source → GitHub Actions**. Sin ese cambio, Pages intentará servir el código fuente y el sitio no se verá.

El dominio está en `public/CNAME`. Para volver atrás, revierte el commit de integración en `main`; la landing original está en el historial (`1623535`).

## Pendientes

- Adjuntar el PDF del Catálogo 2026.
- Probar HubSpot en vivo: no fue posible desde el entorno de desarrollo.
- Aviso de privacidad: faltan los datos legales de PolyMart.
- Fotos propias de los tamaños chica y grande; hoy se usa la mediana ajustada a cada medida y así se indica.
- Exportar los TIFF del proveedor a JPEG de menos de 10 MB para poder usarlos.

## Limitaciones

- WhatsApp no permite adjuntar imágenes desde un enlace; por eso existe el botón para guardar la imagen.
- GitHub Pages no permite configurar encabezados como CSP o HSTS. Haría falta otro hosting o un proxy.
- `npm audit` reporta avisos en `svgo`, dependencia interna de Astro. Solo interviene al compilar y no llega al sitio.

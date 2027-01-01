# Procedencia de las imágenes

## En uso

Provienen del Drive de PolyMart y del PDF del Catálogo 2026. Los archivos recibidos están en `originals/`.

| Imagen en el sitio | Archivo de Drive | Tratamiento |
|---|---|---|
| `trays/rojo` | `Charola_Mediana.jpg` | Perspectiva y recorte |
| `trays/azul`, `negro`, `beige` | `Charola_Mediana_[Color].jpg` | Perspectiva y recorte |
| `trays/cafe` | `Charola_Mediana_Café.jpg` | Además, tono ajustado al café de las fotos en servicio |
| `trays/blanco` | `Charola_Mediana_Blanca.jpg` | Además, exposición corregida: salía gris medio |
| `trays/gris` | `Charola_Mediana_Blanca.jpg` | Tono igualado al de `IMG_7287.JPG` |
| `photos/textura-cafe` | `IMG_7446.HEIC` | Recorte |
| `photos/textura-gris` | `IMG_7447.HEIC` | Recorte |
| `photos/azul-mesa` | `5ea23e60-….JPG` | Recorte que deja fuera una marca grabada en el borde |
| `photos/servicio-rojo`, `servicio-cafe`, `barra-cafe` | Fotos dentro del PDF del Catálogo 2026 | Extraídas a su tamaño original |
| `photos/catalogo-portada` | Página 1 del PDF 2027 | Conversión a imagen |
| `brand/*` | Logo que ya estaba en el repositorio | Símbolo y nombre separados; versión clara para fondos oscuros |

**Gris:** `Charola_Mediana_Gris.jpg` se ve casi negra y se confunde con la negra. La foto sin retoque de una charola gris (`IMG_7287.JPG`) es gris claro, así que el tono se tomó de ahí. El Catálogo 2026 también lo muestra claro.

**Azul:** el impreso es más oscuro (`#2B50BD`). Se conserva el de las fotos (`#4657E1`) porque se acerca más a la foto real de la charola azul (`#4C5DD0`).

**Tamaños:** solo hay fotos de la mediana. Chica y grande la muestran ajustada a su proporción, y el sitio lo aclara.

Las cajas del configurador son dibujos.

## No usar

- `assets/images/dnq_np_*`: nombres de Mercado Libre, sin origen confirmado. Estaban en el sitio anterior; se conservan en el repositorio pero no se publican.
- En Drive, `+ imágenes`: archivos con nombres de Mercado Libre, eBay, Amazon y Unsplash, y `OIG*.jpeg` (generadas con IA).
- `IMG_7476`, `7477` y `7478`: charolas naranjas con otra textura, en un restaurante. No corresponden a los colores del catálogo.
- `IMG_7288` y `2751521e-….JPG`: empaque a la vista y anotaciones con plumón.

## Pendiente

TIFF del proveedor: uso autorizado por PolyMart, pero superan el límite de descarga de 10 MB. Exportarlos a JPEG para incorporarlos.

/** Misma dirección que el sitemap del sitio anterior. Incluye toda página nueva en src/pages,
 * salvo la 404 y el aviso de privacidad, que llevan noindex. */
import type { APIRoute } from 'astro';
import { PRODUCTS_3D, productPath } from '../data/3d/products';
import { SIZE_PAGES } from '../data/size-pages';

const files = Object.keys(import.meta.glob('./**/*.astro')).filter((f) => !f.includes('[') && !/404|aviso-de-privacidad/.test(f));
const paths = [...files.map((f) => f.slice(1).replace(/index\.astro$/, '')), ...SIZE_PAGES.map((p) => p.path), ...PRODUCTS_3D.map(productPath)].sort();

export const GET: APIRoute = ({ site }) => new Response(
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${new URL(p, site)}</loc></url>`).join('\n')}\n</urlset>\n`,
  { headers: { 'content-type': 'application/xml' } });

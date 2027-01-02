/** Catálogo público en JSON para sincronizar claves y nombres con el CRM. Sin precios ni costos. */
import type { APIRoute } from 'astro';
import { CATALOG_3D_VERSION, CATEGORIES, COLORS_3D, PRODUCTS_3D, SERVICES_3D, productPath } from '../../data/3d/products';
export const GET: APIRoute = ({ site }) => new Response(JSON.stringify({
  schema: 'polymart.3d-catalog', version: '1.0', catalogVersion: CATALOG_3D_VERSION, priceType: 'to_be_quoted',
  categories: CATEGORIES.map(({ id, name }) => ({ id, name })), colors: COLORS_3D.map(({ id, name }) => ({ id, name })), services: SERVICES_3D.map(({ id, name }) => ({ id, name })),
  products: PRODUCTS_3D.map((p) => ({ sku: p.sku, name: p.name, category: p.category, description: p.lead, sizeMm: p.size, includes: p.includes, options: p.options ?? [], customText: p.custom ? { label: p.custom.label, max: p.custom.max } : null, limits: p.limits, rights: p.rights, stage: 'diseno_digital', url: new URL(productPath(p), site).href })),
}, null, 1), { headers: { 'content-type': 'application/json' } });

// Revisa el sitio ya publicado, en la versión de PUBLIC_MODO_SITIO (completa si no se indica).
// Uso: node scripts/verify-live.mjs
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SITE = 'https://polymarts.com';
const PDFS = ['/catalogo/PolyMart-Catalogo-Charolas-2027.pdf', '/catalogo/PolyMart-Catalogo-2027-WhatsApp.pdf', '/catalogo/PolyMart-Catalogo-Charolas-2026.pdf'];

/** Devuelve { errors, warnings }. `get` permite probarlo sin internet. */
export async function verify(get = fetch, mode = process.env.PUBLIC_MODO_SITIO) {
  const informative = mode === 'informativa';
  const errors = [], warnings = [];
  const check = async (name, fn, list = errors) => { try { const bad = await fn(); if (bad) list.push(`${name}: ${bad}`); } catch (e) { list.push(`${name}: ${e.cause?.code ?? e.message}`); } };
  const page = async (path) => { const r = await get(SITE + path, { redirect: 'manual' }); return { status: r.status, type: r.headers.get('content-type') ?? '', body: await r.text() }; };
  let paths = [];
  await check('sitemap.xml', async () => {
    const r = await page('/sitemap.xml'); if (r.status !== 200) return r.status;
    paths = [...r.body.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    return paths.length < 16 ? `${paths.length} direcciones` : paths.some((u) => !u.startsWith(`${SITE}/`)) && 'direcciones de otro dominio';
  });
  await Promise.all(paths.map((u) => check(u, async () => {
    const r = await page(u.replace(SITE, '')); if (r.status !== 200) return r.status;
    return !r.body.includes(`rel="canonical" href="${u}"`) ? 'canónica incorrecta' : /content="noindex"/.test(r.body) ? 'tiene noindex' : r.body.includes('googletagmanager.com/gtag/js?id=') ? 'carga Analytics sin permiso' : r.body.includes('data-consent') === informative && 'no corresponde a la versión elegida';
  })));
  await Promise.all([
    check('robots.txt', async () => { const r = await page('/robots.txt'); return r.status !== 200 ? r.status : !r.body.includes(`Sitemap: ${SITE}/sitemap.xml`) && 'no apunta al sitemap'; }),
    check('aviso de privacidad', async () => { const r = await page('/aviso-de-privacidad/'); return r.status !== 200 ? r.status : !r.body.includes(`data-legal="${informative ? 'provisional' : 'completo'}"`) && 'no corresponde a la versión elegida'; }),
    check('página 404', async () => { const r = await page('/no-existe-esta-pagina/'); return r.status !== 404 && r.status; }),
    check('Gracias.html', async () => { const r = await page('/Gracias.html'); return !(r.status === 200 && /url=\/cotizacion\//.test(r.body)) && 'no lleva a cotización'; }),
    ...PDFS.map((pdf) => check(`catálogo PDF ${pdf}`, async () => { const r = await get(SITE + pdf); return !(r.ok && /pdf/.test(r.headers.get('content-type') ?? '')) ? r.status : !Buffer.from(await r.arrayBuffer()).equals(readFileSync(`public${pdf}`)) && 'distinto al del repositorio'; })),
    check('HTTP a HTTPS', async () => { const r = await get('http://polymarts.com/', { redirect: 'manual' }); return !(r.status === 301 && r.headers.get('location')?.startsWith(SITE)) && `no redirige (${r.status}). Activa Enforce HTTPS`; }),
    check('www', async () => { const r = await get('https://www.polymarts.com/', { redirect: 'manual' }); return !(r.status === 301 && r.headers.get('location')?.startsWith(SITE)) && `no redirige (${r.status})`; }, warnings),
  ]);
  return { errors, warnings };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // GitHub Pages puede tardar unos minutos en servir la versión nueva.
  let r; for (let i = 0; i < 10; i++) { r = await verify(); if (!r.errors.length) break; if (i < 9) await new Promise((ok) => setTimeout(ok, 20000)); }
  r.warnings.forEach((w) => console.warn(`Aviso. ${w}`)); r.errors.forEach((e) => console.error(`Falla. ${e}`));
  if (r.errors.length) process.exit(1);
  console.log('Sitio publicado y verificado.');
}

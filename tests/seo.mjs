// Revisión SEO del sitio compilado. Uso: npm run build && npm run test:seo
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { verify } from '../scripts/verify-live.mjs';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const SITE = 'https://polymarts.com';
const all = readdirSync('dist', { recursive: true }).map(String);
// El aviso de privacidad lleva noindex y tiene su propia prueba.
const NOTICE = '/aviso-de-privacidad/', notice = readFileSync(`dist${NOTICE}index.html`, 'utf8');
const paths = all.filter((f) => f.endsWith('index.html') && !f.includes('aviso-de-privacidad')).map((f) => `/${f.replace(/index\.html$/, '')}`).sort();
const html = Object.fromEntries(paths.map((p) => [p, readFileSync(`dist${p}index.html`, 'utf8')]));
const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const strip = (s) => decode(s.replace(/<(script|style|svg)[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const main = (h) => h.match(/<main[\s\S]*<\/main>/)[0];
const title = (h) => decode(h.match(/<title>(.*?)<\/title>/)[1]), desc = (h) => decode(h.match(/name="description" content="(.*?)"/)[1]);
const ld = (h) => JSON.parse(h.match(/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
const LANDINGS = ['/productos/charola-chica-10x14/', '/productos/charola-mediana-12x16/', '/productos/charola-grande-14x18/', '/soluciones/restaurantes-y-cafeterias/', '/soluciones/comedores-industriales/', '/charolas-por-mayoreo/', '/charolas-monterrey/'];

test('títulos, descripciones y H1 únicos y de largo razonable', () => {
  for (const [name, get, min, max] of [['título', title, 20, 70], ['descripción', desc, 90, 165], ['H1', (h) => { const m = [...h.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)]; assert.equal(m.length, 1); return strip(m[0][1]); }, 10, 80]]) {
    const values = paths.map((p) => [p, get(html[p])]);
    assert.equal(new Set(values.map((v) => v[1])).size, paths.length, `${name} repetido`);
    for (const [p, v] of values) assert.ok(v.length >= min && v.length <= max, `${p} ${name}: ${v.length} caracteres. ${v}`);
  }
});

test('encabezados sin saltos de nivel', () => {
  for (const p of paths) { let last = 0; for (const [, n] of main(html[p]).matchAll(/<h([1-6])[ >]/g)) { assert.ok(n - last <= 1, `${p}: h${last} → h${n}`); last = +n; } }
});

test('canónica, idioma, vista previa y sitemap coinciden con las páginas', () => {
  for (const p of paths) {
    assert.ok(html[p].includes(`<link rel="canonical" href="${SITE}${p}"`), p); assert.ok(!/name="robots"[^>]*noindex/.test(html[p]), p);
    assert.ok(html[p].includes('<html lang="es-MX"') && html[p].includes(`property="og:url" content="${SITE}${p}"`), p);
  }
  const map = [...readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].replace(SITE, '')).sort();
  assert.deepEqual(map, paths);
  assert.ok(readFileSync('dist/404.html', 'utf8').includes('content="noindex"'));
  assert.match(readFileSync('dist/Gracias.html', 'utf8'), /canonical" href="https:\/\/polymarts\.com\/cotizacion\/".*url=\/cotizacion\//);
  assert.equal(readFileSync('dist/CNAME', 'utf8').trim(), 'polymarts.com');
});

test('enlaces internos válidos y ninguna página huérfana', () => {
  const inbound = Object.fromEntries(paths.map((p) => [p, new Set()])), body = structuredClone(inbound);
  const files = { ...html, '/404': readFileSync('dist/404.html', 'utf8'), [NOTICE]: notice };
  for (const [from, h] of Object.entries(files)) for (const [, href] of h.matchAll(/<a[^>]*href="(\/[^"]*|#[^"]*)"/g)) {
    const [file, hash] = decode(href).replace(/\?[^#]*/, '').split('#'), to = file || from;
    assert.ok(existsSync(`dist${to}${to.endsWith('/') ? 'index.html' : to === '/404' ? '.html' : ''}`), `${from} → ${href}`);
    if (hash) assert.ok(files[to].includes(`id="${hash}"`), `${from} → ${href}`);
    if (to !== from && inbound[to]) { inbound[to].add(from); if (main(h).includes(`href="${href}"`)) body[to].add(from); }
  }
  for (const p of LANDINGS) { assert.equal(inbound[p].size, paths.length + 1, `${p} falta en el pie`); assert.ok(body[p].size >= 2, `${p}: pocos enlaces en contenido`); }
  for (const p of paths) assert.ok(inbound[p].size > 0, p);
});

test('imágenes con alternativa, medidas y tamaño reservado', () => {
  for (const p of paths) for (const [img] of html[p].matchAll(/<img[^>]*src=[^>]*>/g)) { assert.match(img, / alt(=|[ >])/, `${p}: ${img.slice(0, 120)}`); assert.match(img, /width=/, `${p}: ${img.slice(0, 120)}`); }
});

test('datos estructurados sin información inventada', () => {
  for (const p of paths) {
    const graph = ld(html[p]), text = JSON.stringify(graph);
    assert.doesNotMatch(text, /"(offers|price|lowPrice|availability|aggregateRating|review|brand|manufacturer|award|streetAddress|gtin|mpn|sku)"/, p);
    assert.ok(graph.some((x) => x['@type'] === 'Organization') && !graph.some((x) => /LocalBusiness|Store/.test(x['@type'])), p);
    assert.ok(!graph.some((x) => x['@type'] === 'Product'), p);
    const page = graph.find((x) => x['@type'] === 'WebPage' && x['@id'] === SITE + p + '#webpage');
    if (/^\/productos\/charola/.test(p)) {
      assert.ok(page, p);
      assert.equal(page.url, SITE + p);
      assert.ok(existsSync(`dist${page.primaryImageOfPage.url.replace(SITE, '')}`), p);
      const sizes = { 'charola-chica-10x14': [25, 35.5], 'charola-mediana-12x16': [30, 41], 'charola-grande-14x18': [35.5, 46] };
      for (const v of sizes[p.split('/')[2]]) assert.ok(strip(main(html[p])).includes(String(v)), p);
    }
    if (p !== '/') assert.ok(graph.some((x) => x['@type'] === 'BreadcrumbList'), p);
  }
});

test('robots.txt permite a los buscadores y asistentes', () => {
  const txt = readFileSync('dist/robots.txt', 'utf8'), rules = txt.split('\n').filter((l) => l.trim() && !l.startsWith('#'));
  assert.deepEqual(rules, ['User-agent: *', 'Allow: /', `Sitemap: ${SITE}/sitemap.xml`]);
  for (const bot of ['Googlebot', 'Google-Extended', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User']) assert.ok(txt.includes(bot), bot);
  for (const p of paths) assert.ok(!/<meta[^>]*(nosnippet|max-snippet:0|noai)/.test(html[p]), p);
});

test('páginas nuevas con contenido propio en HTML', () => {
  const shingles = (p) => { const w = strip(main(html[p]).replace(/<article data-package[\s\S]*?<\/article>/g, '')).toLowerCase().split(' '); return new Set(w.slice(0, -6).map((_, i) => w.slice(i, i + 6).join(' '))); };
  const sets = Object.fromEntries(LANDINGS.map((p) => [p, shingles(p)]));
  for (const p of LANDINGS) assert.ok(strip(main(html[p])).split(' ').length >= 300, `${p}: poco contenido`);
  LANDINGS.forEach((a, i) => LANDINGS.slice(i + 1).forEach((b) => { const same = [...sets[a]].filter((x) => sets[b].has(x)).length / Math.min(sets[a].size, sets[b].size); assert.ok(same < 0.45, `${a} y ${b}: ${Math.round(same * 100)} % igual`); }));
});

test('sin HubSpot, sin afirmar fabricación y sin datos privados', () => {
  const text = all.filter((f) => /\.(html|js|css|xml|txt)$/.test(f)).map((f) => readFileSync(`dist/${f}`, 'utf8')).join('\n');
  assert.doesNotMatch(text, /hubspot|hsforms|hs-form|49454233|quote_submit|quote_success|generate_lead/i);
  assert.doesNotMatch(text, /fabric(a|amos|ante|ado|ación)\b|certificad|garantiza|envíos? a todo|chatgpt\.site/i);
  assert.doesNotMatch(text, /\bRFC\b|\bCURP\b|\bCLABE\b|\b[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}\b|(?<![\d.])\d{4}([ -]?)\d{4}\1\d{4}\1\d{4}\b/);
});

const INFO = process.env.PUBLIC_MODO_SITIO === 'informativa', STATUS = INFO ? 'provisional' : process.env.AVISO_DOMICILIO ? 'completo' : 'borrador';

test('aviso de privacidad: completo, enlazado, sin indexar y sin datos personales en el repositorio', () => {
  assert.ok(notice.includes('name="robots" content="noindex"') && !notice.includes('rel="canonical"')); assert.ok(!readFileSync('dist/sitemap.xml', 'utf8').includes(NOTICE)); assert.ok(!/Disallow: .*aviso/.test(readFileSync('dist/robots.txt', 'utf8')));
  for (const p of paths) assert.ok(html[p].includes(`href="${NOTICE}"`), p);
  for (const w of ['WhatsApp', 'Gmail', 'Google Analytics', 'Tu navegador', 'GitHub', '20 días hábiles', '15 días hábiles', 'Secretaría Anticorrupción y Buen Gobierno', 'retirar tu consentimiento', 'domicilio para recibir notificaciones']) assert.ok(strip(notice).includes(w), w);
  assert.ok(notice.includes(`data-legal="${STATUS}"`));
  if (STATUS !== 'completo') assert.ok(strip(notice).includes('ubicación comercial en Monterrey, Nuevo León, México') && /Pendiente: nombre legal y domicilio/.test(strip(notice)));
  assert.doesNotMatch(strip(notice), /cumple con (todos|la ley)|conforme a la ley/i);
});

test('Analytics no viene en el HTML: se carga solo después de aceptar', () => {
  for (const h of [...Object.values(html), notice]) { assert.doesNotMatch(h, /<script[^>]+googletagmanager/); assert.equal(/data-consent hidden/.test(h), !INFO); }
});

test('la revisión del sitio publicado aprueba este build y detecta fallas', async () => {
  const TYPE = { xml: 'application/xml', pdf: 'application/pdf', txt: 'text/plain' };
  const fake = (change = {}) => async (u) => {
    const { protocol, host, pathname: path } = new URL(u);
    if (protocol === 'http:' || host !== 'polymarts.com') return new Response(null, { status: 301, headers: { location: `${SITE}/` } });
    const f = `dist${path}${path.endsWith('/') ? 'index.html' : ''}`; if (path in change) return change[path];
    if (!existsSync(f)) return new Response('', { status: 404 });
    const b = path === NOTICE ? notice.replace('data-legal="borrador"', 'data-legal="completo"') : readFileSync(f);
    return new Response(b, { headers: { 'content-type': TYPE[f.split('.').pop()] ?? 'text/html' } });
  };
  assert.deepEqual(await verify(fake()), { errors: [], warnings: [] });
  const bad = await verify(fake({ [NOTICE]: new Response('data-legal="borrador"'), '/robots.txt': new Response('', { status: 404 }), '/catalogo/PolyMart-Catalogo-Charolas-2027.pdf': new Response('x', { headers: { 'content-type': 'application/pdf' } }) }));
  assert.equal(bad.errors.length, 3);
});

test('versión informativa: sin Analytics, campos personales ni conectores', () => {
  const text = readdirSync('dist', { recursive: true }).filter((f) => /\.(html|js)$/.test(f)).map((f) => readFileSync(`dist/${f}`, 'utf8')).join('\n');
  // Ninguna versión envía solicitudes a un sistema externo mientras no exista la dirección del CRM.
  assert.doesNotMatch(text, /idempotency-key/i);
  for (const re of [/googletagmanager/, /G-B2K4V624GN/, /name="company"/, /data-forget/, /Comparte tus datos fiscales/, /Nombre%20y%20puesto/]) assert.equal(re.test(text), !INFO, String(re));
  for (const re of [/wa\.me\/52/, /mailto:/, /PolyMart-Catalogo-Charolas-2027\.pdf/, /data-wa/]) assert.match(text, re);
  const run = (env) => spawnSync('node', ['scripts/check-release.mjs', '--dist'], { encoding: 'utf8', env: { PATH: process.env.PATH, CONFIRMAR: 'PUBLICAR', ...env } });
  assert.equal(run({ PUBLIC_MODO_SITIO: 'informativa' }).status, INFO ? 0 : 1);
  for (const env of [{ PUBLIC_MODO_SITIO: 'completa' }, {}, { PUBLIC_MODO_SITIO: 'informativa', CONFIRMAR: 'si' }]) assert.equal(run(env).status, 1);
});

test('el workflow solo publica a mano, desde main y con datos legales', () => {
  const yml = readFileSync('.github/workflows/deploy.yml', 'utf8'), jobs = Object.fromEntries(yml.split('\njobs:\n')[1].split(/^  (?=\w+:$)/m).filter(Boolean).map((j) => [j.match(/^\w+/)[0], j]));
  assert.deepEqual(Object.keys(jobs), ['probar', 'compilar', 'publicar', 'verificar']);
  for (const [name, j] of Object.entries(jobs)) { assert.match(j, /if: github\.ref == 'refs\/heads\/main'/); if (name !== 'probar') assert.match(j, /&& github\.event_name == 'workflow_dispatch'/); }
  assert.doesNotMatch(jobs.probar, /secrets\.|upload|deploy-pages/); assert.ok(jobs.compilar.indexOf('check-release.mjs\n') < jobs.compilar.indexOf('npm run build')); assert.match(jobs.compilar, /check-release\.mjs --dist/);
  assert.match(yml, /options: \[informativa, completa\], default: informativa/); for (const m of jobs.compilar.matchAll(/\$\{\{([^}]*secrets\.[^}]*)\}\}/g)) assert.match(m[1], /inputs\.version == 'completa' &&/);
  assert.match(jobs.publicar, /needs: compilar/); assert.doesNotMatch(yml.replace(/env:[\s\S]*?run:/g, ''), /secrets\.|inputs\./); assert.match(yml, /^permissions: \{\}$/m); assert.doesNotMatch(yml, /pull_request|schedule/);
  assert.deepEqual(readdirSync('.github/workflows'), ['deploy.yml']);
});

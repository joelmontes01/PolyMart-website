// Revisión SEO del sitio compilado. Uso: npm run build && npm run test:seo
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const SITE = 'https://polymarts.com';
const all = readdirSync('dist', { recursive: true }).map(String);
const paths = all.filter((f) => f.endsWith('index.html')).map((f) => `/${f.replace(/index\.html$/, '')}`).sort();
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
  const files = { ...html, '/404': readFileSync('dist/404.html', 'utf8') };
  for (const [from, h] of Object.entries(files)) for (const [, href] of h.matchAll(/<a[^>]*href="(\/[^"]*|#[^"]*)"/g)) {
    const [file, hash] = decode(href).replace(/\?[^#]*/, '').split('#'), to = file || from;
    assert.ok(existsSync(`dist${to}${to.endsWith('/') ? 'index.html' : to === '/404' ? '.html' : ''}`), `${from} → ${href}`);
    if (hash) assert.ok(files[to].includes(`id="${hash}"`), `${from} → ${href}`);
    if (to !== from && inbound[to]) { inbound[to].add(from); if (main(h).includes(`href="${href}"`)) body[to].add(from); }
  }
  for (const p of LANDINGS) { assert.equal(inbound[p].size, paths.length, `${p} falta en el pie`); assert.ok(body[p].size >= 2, `${p}: pocos enlaces en contenido`); }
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
    const product = graph.find((x) => x['@type'] === 'Product');
    assert.equal(!!product, /^\/productos\/charola/.test(p), p);
    if (product) { assert.ok(existsSync(`dist${product.image.replace(SITE, '')}`)); assert.equal(product.url, SITE + p); for (const v of [product.width.value, product.depth.value]) assert.ok(strip(main(html[p])).includes(String(v))); }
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
  assert.doesNotMatch(text, /\bRFC\b|BANCO|CLABE|DATO-RETIRADO/);
});

test('el workflow solo publica desde main', () => {
  const yml = readFileSync('.github/workflows/deploy.yml', 'utf8');
  assert.equal(yml.match(/if: github\.ref == 'refs\/heads\/main'/g).length, 2);
  assert.match(yml, /push: \{ branches: \[main\] \}/); assert.match(yml, /^permissions: \{\}$/m); assert.doesNotMatch(yml, /pull_request|schedule|secrets\./);
  assert.deepEqual(readdirSync('.github/workflows'), ['deploy.yml']);
});

// Pruebas de navegador sobre el build. Uso: npm run build && npm run test:e2e
// Necesita Playwright con Chromium (npx -y playwright install chromium).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { normalize } from 'node:path';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';

const load = () => { try { return createRequire(import.meta.url)('playwright'); } catch { return createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright'); } };
const { chromium } = load();
// Servidor estático mínimo que se comporta como GitHub Pages (404.html incluido).
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', xml: 'application/xml', pdf: 'application/pdf' };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname), file = normalize(`dist${path}${path.endsWith('/') ? 'index.html' : ''}`);
  const ok = file.startsWith('dist') && existsSync(file) && statSync(file).isFile();
  res.writeHead(ok ? 200 : 404, { 'content-type': TYPES[(ok ? file : '.html').split('.').pop()] ?? 'application/octet-stream' });
  res.end(readFileSync(ok ? file : 'dist/404.html'));
});
await new Promise((r) => server.listen(0, r));
const URL_ = `http://localhost:${server.address().port}`;
const browser = await chromium.launch();
let failed = 0;

async function open(path, viewport = { width: 1280, height: 860 }, extra = {}) {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'], ...extra });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('response', (r) => { if (r.url().startsWith(URL_) && r.status() >= 400) page.errors.push(`${r.status()} ${r.url()}`); });
  await page.route(/googletagmanager/, (r) => r.abort());
  await page.goto(URL_ + path);
  return page;
}
const t = async (name, fn) => {
  const start = Date.now();
  try { await fn(); console.log(`✓ ${name} (${Date.now() - start} ms)`); }
  catch (e) { failed++; console.log(`✗ ${name}\n  ${String(e.stack).split('\n').slice(0, 5).join('\n  ')}`); }
};
const pages = readdirSync('dist', { recursive: true }).filter((f) => f.endsWith('index.html')).map((f) => '/' + f.replace('index.html', ''));
const pick = (p, name, value) => p.locator(`[data-configurator] [name=${name}][value="${value}"]`).check({ force: true });
const out = (p, k) => p.locator(`[data-summary] [data-o="${k}"]`).innerText();
const wa = async (p, root = '#quote-drawer') => new URL(await p.locator(`${root} [data-wa]`).getAttribute('href'));

const all = [
  ['21 combinaciones: imagen, medidas y piezas', async () => {
    const p = await open('/catalogo/'); const seen = new Set();
    for (const [size, per, w, h] of [['chica', 24, 14, 10], ['mediana', 24, 16, 12], ['grande', 12, 18, 14]]) {
      await pick(p, 'size', size);
      for (const color of ['rojo', 'azul', 'negro', 'cafe', 'gris', 'blanco', 'beige']) {
        await pick(p, 'color', color);
        await p.waitForFunction((c) => { const s = document.querySelector('[data-scene]'); return s.dataset.shown === c; }, color);
        assert.equal(await out(p, 'pieces'), String(per));
        seen.add(await p.evaluate(() => { const l = [...document.querySelectorAll('[data-s^=img][href]')].at(-1); return l.getAttribute('href'); }));
      }
      const label = await p.locator('[data-scene]').getAttribute('aria-label'); assert.match(label, new RegExp(size));
      const m = await p.locator('[data-s=tray]').evaluate((n) => n.style.transform.match(/scale\(([\d.]+), ([\d.]+)/).slice(1).map(Number));
      assert.ok(Math.abs(m[0] * 16 - w) < .01 && Math.abs(m[1] * 12 - h) < .01, `escala ${size}`);
      assert.match(await p.locator('[data-s=dim-w] text').textContent(), new RegExp(`^${w}”`));
    }
    assert.equal(seen.size, 7); assert.deepEqual(p.errors, []);
  }],
  ['cantidades: botones, escritura, límites y cajas dibujadas', async () => {
    const p = await open('/catalogo/'); const input = p.locator('[name=boxes]').first();
    await p.locator('[data-inc]').click({ clickCount: 2 }); assert.equal(await input.inputValue(), '3'); assert.equal(await out(p, 'pieces'), '72'); assert.equal(await out(p, 'price'), '$5,220 MXN');
    assert.equal(await p.locator('[data-s=boxes] > g').count(), 3);
    await input.fill('5000'); await input.blur(); assert.equal(await input.inputValue(), '999'); assert.ok(await p.locator('[data-inc]').isDisabled());
    assert.match(await p.locator('[data-s=more-text]').textContent(), /975 cajas más/);
    await input.fill('-3'); await input.blur(); assert.equal(await input.inputValue(), '1');
    await input.fill(''); await input.blur(); assert.equal(await input.inputValue(), '1'); assert.ok(await p.locator('[data-dec]').isDisabled());
  }],
  ['color especial: mínimo 504, requiere nombre y recupera la cantidad', async () => {
    const p = await open('/catalogo/'); await p.locator('[data-boxes="5"]').click();
    await pick(p, 'color', 'especial'); assert.equal(await p.locator('[name=boxes]').first().inputValue(), '21'); assert.equal(await out(p, 'pieces'), '504'); assert.equal(await out(p, 'price'), 'Por cotizar');
    await pick(p, 'size', 'grande'); assert.equal(await p.locator('[name=boxes]').first().inputValue(), '42');
    await p.locator('[data-summary] button').click(); assert.ok(await p.locator('[data-custom-error]').isVisible()); assert.ok(await p.locator('[data-quote-count]').isHidden());
    await p.locator('[name=custom]').fill('Verde <b>bosque</b>'); await p.locator('[data-summary] button').click();
    await p.locator('.list-btn').click(); assert.match(await p.locator('#quote-drawer .q-line').innerText(), /Verde <b>bosque<\/b>/);
    assert.match((await wa(p)).searchParams.get('text'), /504 piezas\nPrecio por cotizar, sujeto a confirmación/);
    await p.locator('#quote-drawer .top button').click(); await pick(p, 'color', 'azul'); assert.equal(await p.locator('[name=boxes]').first().inputValue(), '5');
  }],
  ['lista: sumar, editar, cambiar color, eliminar, deshacer y persistir', async () => {
    const p = await open('/catalogo/'); const add = p.locator('[data-summary] button');
    await add.click(); await add.click(); await pick(p, 'color', 'azul'); await add.click(); assert.equal(await p.locator('[data-quote-count]').innerText(), '3');
    await p.locator('.list-btn').click(); const lines = p.locator('#quote-drawer .q-line'); assert.equal(await lines.count(), 2);
    await lines.nth(1).locator('[data-act=inc]').click(); assert.equal(await p.locator('#quote-drawer [data-t-pieces]').innerText(), '96');
    assert.equal(await p.evaluate(() => document.activeElement.dataset.act), 'inc');
    await lines.nth(1).locator('select').selectOption('rojo'); assert.equal(await lines.count(), 1); assert.equal(await lines.locator('input').inputValue(), '4');
    await lines.locator('[data-act=remove]').click(); assert.ok(await p.locator('#quote-drawer [data-empty]').isVisible());
    await p.locator('#toast button').click(); assert.equal(await lines.count(), 1);
    await p.goto(URL_ + '/cotizacion/'); assert.equal(await p.locator('main .q-line').count(), 1); assert.equal(await p.locator('main [data-t-estimate]').innerText(), '$6,960 MXN');
    assert.deepEqual(p.errors, []);
  }],
  ['WhatsApp: número, detalle, totales y datos del cliente', async () => {
    const p = await open('/catalogo/?tamano=grande&color=beige&cajas=4'); assert.equal(await out(p, 'pieces'), '48');
    await p.locator('[data-summary] button').click(); await p.locator('.list-btn').click();
    await p.locator('#quote-drawer summary').click(); await p.locator('#quote-drawer [name=name]').fill('Ana & Luis'); await p.locator('#quote-drawer [name=notes]').fill('¿Entrega el lunes?');
    const u = await wa(p); assert.equal(u.origin + u.pathname, 'https://wa.me/528116835087');
    const m = u.searchParams.get('text'); for (const s of ['Charola grande · Beige / crema', '14 × 18” (35.5 × 46 cm)', '4 cajas de 12 = 48 piezas', '$4,408 MXN', 'Total: 4 cajas, 48 piezas', 'Nombre: Ana & Luis', 'Notas: ¿Entrega el lunes?']) assert.ok(m.includes(s), s);
    await p.locator('#quote-drawer [data-copy]').click(); await p.waitForFunction(() => document.querySelector('#toast span').textContent === 'Selección copiada'); assert.match(await p.evaluate(() => navigator.clipboard.readText()), /48 piezas/);
    assert.match(await p.locator('#quote-drawer [data-mail]').getAttribute('href'), /^mailto:polymarts\.mty@gmail\.com\?subject=/);
  }],
  ['PDF oficial: se descarga completo desde el catálogo y el pie', async () => {
    const p = await open('/catalogo/'); const file = 'PolyMart-Catalogo-Charolas-2026.pdf';
    for (const a of ['#pdf a[download]', 'footer a[download]']) { const [d] = await Promise.all([p.waitForEvent('download'), p.locator(a).click()]); assert.equal(d.suggestedFilename(), file); assert.ok(readFileSync(await d.path()).equals(readFileSync(`public/catalogo/${file}`))); }
    const r = await p.request.get(`${URL_}/catalogo/${file}`); assert.equal(r.headers()['content-type'], 'application/pdf'); assert.equal((await r.body()).subarray(0, 5).toString(), '%PDF-');
  }],
  ['paquetes: agregan sus cajas en el color elegido', async () => {
    const p = await open('/soluciones/paquetes/'); assert.equal(await p.locator('[data-package]').count(), 8);
    const card = p.locator('#operacion-total'); await card.locator('[value=negro]').check({ force: true }); await card.locator('button').click(); await p.locator('.list-btn').click();
    assert.equal(await p.locator('#quote-drawer .q-line').count(), 3); assert.equal(await p.locator('#quote-drawer [data-t-estimate]').innerText(), '$4,234 MXN');
    assert.equal(await p.locator('#quote-drawer select').first().inputValue(), 'negro');
  }],
  ['guardar imagen genera un PNG de la configuración', async () => {
    const p = await open('/catalogo/?tamano=chica&color=azul&cajas=9'); await p.waitForFunction(() => document.querySelector('[data-scene]').dataset.shown === 'azul');
    const [d] = await Promise.all([p.waitForEvent('download'), p.locator('[data-share]').click()]); assert.equal(d.suggestedFilename(), 'polymart-chica-azul-9-cajas.png');
    const buf = readFileSync(await d.path()); assert.equal(buf.readUInt32BE(16), 1600); assert.ok(buf.length > 60000); if (process.env.SAVE_PNG) await d.saveAs(process.env.SAVE_PNG);
  }],
  ['celular: imagen fija, barra inferior y lista a pantalla completa', async () => {
    const p = await open('/catalogo/', { width: 390, height: 844 }, { hasTouch: true, isMobile: true });
    await p.evaluate(() => document.querySelector('.sizes').scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
    assert.equal(Math.round((await p.locator('[data-stage]').boundingBox()).y), 68); assert.match(await p.locator('[data-bar]').getAttribute('class'), /show/);
    await p.locator('[data-add]').tap(); await p.locator('#toast button').tap(); await p.waitForTimeout(600);
    const b = await p.locator('#quote-drawer').boundingBox(); assert.equal(Math.round(b.width), 390); assert.ok(await p.locator('#quote-drawer [data-wa]').isVisible());
  }],
  ['menú móvil abre y cierra con Escape', async () => {
    const p = await open('/', { width: 360, height: 740 }); await p.locator('.menu-btn').click(); assert.ok(await p.locator('#menu a').first().isVisible()); await p.keyboard.press('Escape'); assert.ok(await p.locator('#menu').isHidden());
  }],
  ['teclado: se configura y agrega sin ratón', async () => {
    const p = await open('/catalogo/'); await p.locator('[name=size]:checked').focus(); await p.keyboard.press('ArrowRight'); assert.equal(await out(p, 'pieces'), '12');
    await p.keyboard.press('Tab'); await p.keyboard.press('ArrowRight'); assert.equal(await p.locator('[data-o=color]').innerText(), 'Azul');
    await p.locator('[data-summary] button').focus(); await p.keyboard.press('Enter'); assert.equal(await p.locator('[data-quote-count]').innerText(), '1');
  }],
  ['referencia: igual al repetir, revisión al editar, nueva al empezar otra lista', async () => {
    const p = await open('/catalogo/'); await p.addInitScript(() => { window.open = () => null; }); await p.context().route('https://wa.me/**', (r) => r.fulfill({ body: 'ok' }));
    const id = () => p.evaluate(() => JSON.parse(localStorage.getItem('polymart-cotizacion-v1')).identity), send = async () => { const [w] = await Promise.all([p.context().waitForEvent('page'), p.locator('#quote-drawer [data-wa]').click()]); await w.close(); };
    await p.locator('[data-summary] button').click(); await p.locator('[data-open-quote]').first().click();
    const text = async () => new URL(await p.locator('#quote-drawer [data-wa]').getAttribute('href')).searchParams.get('text');
    const a = await id(); assert.match(a.reference, /^PM-[2-9A-HJKMNP-Z]{5}$/); assert.equal(a.revision, 0); assert.ok((await text()).includes(`Solicitud ${a.reference}`)); assert.equal(await p.locator('#quote-drawer [data-ref]').innerText(), a.reference);
    await send(); await send(); assert.equal((await id()).revision, 1);
    await p.locator('#quote-drawer [data-act=inc]').click(); await send(); const b = await id(); assert.deepEqual([b.revision, b.reference, b.id], [2, a.reference, a.id]);
    await p.locator('#quote-drawer [data-clear]').click(); await p.locator('.toast button').click(); assert.equal((await id()).reference, a.reference);
    await p.reload(); assert.equal((await id()).reference, a.reference);
    await p.locator('[data-open-quote]').first().click(); await p.locator('#quote-drawer [data-clear]').click(); await p.keyboard.press('Escape'); await p.locator('[data-summary] button').click(); const c = await id(); assert.notEqual(c.reference, a.reference); assert.equal(c.revision, 0);
  }],
  ['Analytics: solo en el dominio real, sin datos personales y sin otros servicios', async () => {
    const local = await open('/'); assert.equal(await local.evaluate(() => typeof window.pm), 'undefined');
    const ctx = await browser.newContext(), p = await ctx.newPage(), outside = [];
    await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host === 'polymarts.com') { const f = `dist${u.pathname}${u.pathname.endsWith('/') ? 'index.html' : ''}`; return r.fulfill({ body: readFileSync(f), contentType: TYPES[f.split('.').pop()] }); } outside.push(u.host); return r.fulfill({ body: '' }); });
    await p.goto('https://polymarts.com/cotizacion/'); await p.evaluate(() => { localStorage.setItem('polymart-cotizacion-v1', JSON.stringify({ lines: [{ size: 'mediana', color: 'especial', custom: 'Verde secreto', boxes: 21 }], contact: { name: 'Persona Ejemplo', company: 'Empresa Ficticia', notes: 'Nota privada' } })); }); await p.reload();
    await p.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); }, true));
    for (const s of ['main [data-wa]', 'main [data-mail]', '[data-where=cotizacion-contacto]', '[data-where=cotizacion-empresa]', '[data-where=cotizacion]']) await p.locator(s).first().click();
    const ev = await p.evaluate(() => dataLayer.map((x) => [...x]).filter((x) => x[0] === 'event').map((x) => [x[1], x[2]]));
    assert.deepEqual(ev.map(([n, d]) => [n, d.location, d.with_list]), [['whatsapp_click', 'cotizacion', true], ['email_click', 'cotizacion', true], ['whatsapp_click', 'cotizacion-contacto', false], ['email_click', 'cotizacion-empresa', false], ['phone_click', 'cotizacion', false]]);
    assert.match(ev[0][1].quote_ref, /^PM-/); assert.deepEqual([ev[0][1].boxes, ev[0][1].pieces], [21, 504]);
    assert.doesNotMatch(JSON.stringify(await p.evaluate(() => dataLayer.map((x) => [...x]))), /Ejemplo|Ficticia|privada|secreto/); assert.deepEqual([...new Set(outside)], ['www.googletagmanager.com']);
  }],
  ['cotización de empresa por correo y dirección antigua', async () => {
    const p = await open('/cotizacion/'); const u = new URL(await p.locator('[data-where=cotizacion-empresa]').getAttribute('href')); assert.equal(u.protocol + u.pathname, 'mailto:polymarts.mty@gmail.com'); for (const f of ['Empresa:', 'Número de piezas', 'Fecha', 'factura']) assert.ok(u.searchParams.get('body').includes(f), f);
    await p.goto(URL_ + '/Gracias.html'); await p.waitForURL('**/cotizacion/'); for (const h of ['faq', 'contactanos']) { await p.goto(`${URL_}/#${h}`); assert.equal(await p.locator(`#${h}`).count(), 1); }
  }],
  ['almacenamiento corrupto y movimiento reducido', async () => {
    const p = await open('/catalogo/', undefined, { reducedMotion: 'reduce' }); await p.evaluate(() => localStorage.setItem('polymart-cotizacion-v1', '{"lines":[{"size":"x"}],"contact":5}')); await p.reload(); await p.locator('[data-summary] button').click(); assert.equal(await p.locator('[data-quote-count]').innerText(), '1');
    await p.goto(URL_ + '/'); assert.equal(await p.evaluate(() => [...document.querySelectorAll('[data-reveal]')].filter((n) => getComputedStyle(n).opacity !== '1').length), 0); assert.deepEqual(p.errors, []);
  }],
  ...[320, 390, 768, 1440].map((width) => [`sin desbordamiento ni errores a ${width} px en ${pages.length} páginas`, async () => {
    const p = await open('/', { width, height: 800 });
    for (const path of pages) { await p.goto(URL_ + path); const [s, c] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(s <= c, `${path}: ${s} > ${c}`); assert.equal(await p.locator('h1').count(), 1, path); }
    assert.deepEqual(p.errors, []);
  }]),
  ['enlaces, anclas, metadatos e información privada', async () => {
    const html = Object.fromEntries(pages.map((p) => [p, readFileSync(`dist${p}index.html`, 'utf8')])); const titles = new Set(), descs = new Set();
    for (const [path, h] of Object.entries(html)) {
      for (const [, href] of h.matchAll(/href="(\/[^"]*)"/g)) { const [file, hash] = href.replace(/\?[^#]*/, '').split('#'); const target = file.endsWith('/') ? `${file}index.html` : file; assert.ok(existsSync('dist' + target), `${path} → ${href}`); if (hash) assert.ok(html[file].includes(`id="${hash}"`), `${path} → ${href}`); }
      titles.add(h.match(/<title>(.*?)</)[1]); descs.add(h.match(/name="description" content="(.*?)"/)[1]);
      assert.ok(h.includes(`rel="canonical" href="https://polymarts.com${path}"`), path);
      JSON.parse(h.match(/ld\+json">(.*?)<\/script>/s)[1]);
    }
    assert.equal(titles.size, pages.length); assert.equal(descs.size, pages.length); assert.ok(existsSync('dist/og/polymart.jpg') && existsSync('dist/CNAME'));
    const text = readdirSync('dist', { recursive: true }).filter((f) => /\.(html|js|css|xml|txt)$/.test(f)).map((f) => readFileSync(`dist/${f}`, 'utf8')).join('\n');
    assert.doesNotMatch(text, /\bRFC\b|BANCO|CLABE|DATO-RETIRADO|DATO-RETIRADO|DATO-RETIRADO|DATO-RETIRADO|fabrica(mos)?\b/i);
  }],
];
const only = process.argv[2];
const queue = all.filter(([n]) => !only || n.includes(only)); 
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await t(...queue.shift()); }));
await browser.close(); server.close();
console.log(failed ? `\n${failed} con fallas` : '\nTodo correcto'); process.exit(failed ? 1 : 0);

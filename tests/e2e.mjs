// Pruebas de navegador sobre el build. Uso: npm run build && npm run test:e2e
// Reconoce sola si dist/ tiene la versión informativa o la completa.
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
const INFO = readFileSync('dist/aviso-de-privacidad/index.html', 'utf8').includes('data-legal="provisional"');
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
// El mensaje se arma al hacer clic: se captura la dirección que se abriría.
const click = (p, sel) => p.locator(sel).evaluate((n) => { const real = window.open; let url; window.open = (u) => { url = u; return {}; }; n.click(); window.open = real; return url; });
const wa = async (p, root = '#quote-drawer') => new URL(await click(p, `${root} [data-wa]`));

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
  ['color especial: combina tamaños y requiere 504 piezas del mismo color', async () => {
    const p = await open('/catalogo/'); const input = p.locator('[name=boxes]').first();
    await p.locator('[data-boxes="5"]').click();
    await pick(p, 'color', 'especial'); assert.equal(await input.inputValue(), '5'); assert.equal(await out(p, 'price'), 'Por cotizar');
    await p.locator('[data-summary] button').click(); assert.ok(await p.locator('[data-custom-error]').isVisible()); assert.ok(await p.locator('[data-quote-count]').isHidden());
    await pick(p, 'size', 'chica'); await input.fill('10'); await input.blur();
    await p.locator('[name=custom]').fill('Verde <b>bosque</b>'); await p.locator('[data-summary] button').click();
    await p.locator('.list-btn').click();
    const drawer = p.locator('#quote-drawer');
    assert.match(await drawer.locator('.q-line').innerText(), /Verde <b>bosque<\/b>/);
    assert.match(await drawer.locator('[data-special-warning]').innerText(), /264 piezas/);
    assert.equal(await drawer.locator('[data-wa]').getAttribute('href'), null);
    assert.ok(await drawer.locator('[data-copy]').isDisabled());
    await drawer.locator('.top button').click();
    await pick(p, 'size', 'mediana'); await input.fill('11'); await input.blur();
    await p.locator('[name=custom]').fill('verde <b>bosque</b>'); await p.locator('[data-summary] button').click();
    await p.locator('.list-btn').click();
    assert.ok(await drawer.locator('[data-special-warning]').isHidden());
    assert.match((await wa(p)).searchParams.get('text'), /Total: 21 cajas, 504 piezas/);
    await drawer.locator('.top button').click(); await pick(p, 'color', 'azul'); assert.equal(await input.inputValue(), '5');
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
    if (!INFO) { await p.locator('#quote-drawer summary').click(); await p.locator('#quote-drawer [name=name]').fill('Ana & Luis'); await p.locator('#quote-drawer [name=notes]').fill('¿Entrega el lunes?'); }
    const u = await wa(p); assert.equal(u.origin + u.pathname, 'https://wa.me/528125831960');
    const m = u.searchParams.get('text'); for (const s of ['Charola grande · Beige / crema', '14 × 18” (35.5 × 46 cm)', '4 cajas de 12 = 48 piezas', '$4,408 MXN', 'Total: 4 cajas, 48 piezas', ...(INFO ? [] : ['Nombre: Ana & Luis', 'Notas: ¿Entrega el lunes?'])]) assert.ok(m.includes(s), s);
    await p.locator('#quote-drawer [data-copy]').click(); await p.waitForFunction(() => document.querySelector('#toast span').textContent === 'Selección copiada'); assert.match(await p.evaluate(() => navigator.clipboard.readText()), /48 piezas/);
    for (const [k, v] of [['wa', 'https://wa.me/528125831960'], ['mail', 'mailto:polymarts.mty@gmail.com']]) assert.equal(await p.locator(`#quote-drawer [data-${k}]`).getAttribute('href'), v);
    const cdp = await p.context().newCDPSession(p), sent = []; await cdp.send('Page.enable'); for (const e of ['Page.frameRequestedNavigation', 'Page.frameScheduledNavigation']) cdp.on(e, (x) => sent.push(x.url));
    await p.locator('#quote-drawer [data-mail]').click(); await p.waitForTimeout(400); const mail = new URL(sent.find((x) => x.startsWith('mailto:'))); assert.match(mail.searchParams.get('subject'), /PM-/); assert.match(mail.searchParams.get('body'), INFO ? /48 piezas/ : /48 piezas[\s\S]*Ana & Luis/);
  }],
  ['PDF oficial: se descarga completo desde el catálogo y el pie', async () => {
    const p = await open('/catalogo/'); const file = 'PolyMart-Catalogo-Charolas-2027.pdf';
    for (const a of ['#pdf a[download][data-where="catalogo"]', 'footer a[download]']) { const [d] = await Promise.all([p.waitForEvent('download'), p.locator(a).click()]); assert.equal(d.suggestedFilename(), file); assert.ok(readFileSync(await d.path()).equals(readFileSync(`public/catalogo/${file}`))); }
    const r = await p.request.get(`${URL_}/catalogo/${file}`); assert.equal(r.headers()['content-type'], 'application/pdf'); assert.equal((await r.body()).subarray(0, 5).toString(), '%PDF-');
    const mobile = 'PolyMart-Catalogo-2027-WhatsApp.pdf';
    const [d] = await Promise.all([p.waitForEvent('download'), p.locator('#pdf a[download][data-where="catalogo-whatsapp"]').click()]);
    assert.equal(d.suggestedFilename(), mobile);
    assert.ok(readFileSync(await d.path()).equals(readFileSync(`public/catalogo/${mobile}`)));
    const legacy = await p.request.get(`${URL_}/catalogo/PolyMart-Catalogo-Charolas-2026.pdf`);
    assert.ok((await legacy.body()).equals(readFileSync(`public/catalogo/${file}`)));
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
    const p = await open('/catalogo/'); await p.context().route('https://wa.me/**', (r) => r.fulfill({ body: 'ok' }));
    const id = () => p.evaluate(() => JSON.parse(localStorage.getItem('polymart-cotizacion-v1')).identity), send = async () => { const [w] = await Promise.all([p.context().waitForEvent('page'), p.locator('#quote-drawer [data-wa]').click()]); await w.close(); };
    await p.locator('[data-summary] button').click(); await p.locator('[data-open-quote]').first().click();
    let opened = ''; p.context().on('page', async (w) => { opened = w.url(); }); await p.context().route('https://wa.me/**', (r) => { opened = r.request().url(); return r.fulfill({ body: 'ok' }); }); const text = async () => new URL(opened).searchParams.get('text');
    const a = await id(); assert.match(a.reference, /^PM-[2-9A-HJKMNP-Z]{5}$/); assert.equal(a.revision, 0); assert.equal(await p.locator('#quote-drawer [data-ref]').innerText(), a.reference);
    await send(); assert.ok((await text()).includes(`Solicitud ${a.reference}`)); await send(); assert.equal((await id()).revision, 1);
    await p.locator('#quote-drawer [data-act=inc]').click(); await send(); const b = await id(); assert.deepEqual([b.revision, b.reference, b.id], [2, a.reference, a.id]);
    await p.locator('#quote-drawer [data-clear]').click(); await p.locator('.toast button').click(); assert.equal((await id()).reference, a.reference);
    await p.reload(); assert.equal((await id()).reference, a.reference);
    await p.locator('[data-open-quote]').first().click(); await p.locator('#quote-drawer [data-clear]').click(); await p.keyboard.press('Escape'); await p.locator('[data-summary] button').click(); const c = await id(); assert.notEqual(c.reference, a.reference); assert.equal(c.revision, 0);
  }],
  ['Analytics: solo al aceptar, sin datos personales ni parámetros, y se puede retirar', async () => {
    const real = async (init) => { const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } }), outside = []; if (init) await ctx.addInitScript(init);
      await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host === 'polymarts.com') { const f = `dist${u.pathname}${u.pathname.endsWith('/') ? 'index.html' : ''}`; return r.fulfill({ body: readFileSync(f), contentType: TYPES[f.split('.').pop()] }); } if (u.host !== 'wa.me') outside.push(u.host); return r.fulfill({ body: '' }); }); return { ctx, outside, p: await ctx.newPage() }; };
    const HOME = 'https://polymarts.com/cotizacion/', layer = (p) => p.evaluate(() => (window.dataLayer ?? []).map((x) => [...x]));
    // Sin respuesta y al rechazar: nada de Google, y el rechazo se recuerda.
    const a = await real(); await a.p.goto(HOME); assert.ok(await a.p.locator('[data-consent]').isVisible()); await a.p.locator('[data-where=cotizacion]').evaluate((n) => { n.addEventListener('click', (e) => e.preventDefault()); n.click(); });
    const [no, si] = await Promise.all(['no', 'si'].map((v) => a.p.locator(`[data-consent] [data-measure=${v}]`).boundingBox())); assert.deepEqual([no.width, no.height], [si.width, si.height]);
    await a.p.locator('[data-consent] [data-measure=no]').click(); await a.p.goto('https://polymarts.com/catalogo/'); assert.ok(await a.p.locator('[data-consent]').isHidden()); await a.p.locator('[data-summary] button').click(); assert.equal(await a.p.locator('[data-quote-count]').innerText(), '1');
    assert.deepEqual([a.outside, await layer(a.p), await a.p.evaluate(() => [typeof window.pm, document.cookie])], [[], [], ['undefined', '']]);
    const g = await real(() => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true })); await g.p.goto(HOME); assert.ok(await g.p.locator('[data-consent]').isHidden()); assert.deepEqual(g.outside, []);
    // Al aceptar, con datos ficticios en la lista y un observador que imita la medición mejorada de Google.
    const { p, outside, ctx } = await real(); await p.goto(HOME);
    await p.evaluate(() => localStorage.setItem('polymart-cotizacion-v1', JSON.stringify({ lines: [{ size: 'mediana', color: 'especial', custom: 'Verde secreto', boxes: 21 }], contact: { name: 'Persona Ejemplo', company: 'Empresa Ficticia', notes: 'Nota privada 8100000000 persona@ejemplo.mx' } })));
    await p.goto(`${HOME}?nombre=Persona&correo=persona@ejemplo.mx#dato`); const ref = await p.evaluate(() => JSON.parse(localStorage.getItem('polymart-cotizacion-v1')).identity.reference);
    await p.locator('[data-consent] [data-measure=si]').click(); assert.ok(await p.locator('[data-consent]').isHidden());
    await p.evaluate(() => { window.seen = []; for (const t of ['click', 'auxclick']) document.addEventListener(t, (e) => { const l = e.target.closest('a'); if (l) seen.push([l.href, l.id, l.className, l.textContent]); }, true); });
    await p.evaluate(() => { window.open = () => ({}); document.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); }); });
    for (const s of ['main [data-wa]', 'main [data-mail]', '[data-where=cotizacion-contacto]', '[data-where=cotizacion-empresa]', '[data-where=cotizacion]']) await p.locator(s).first().click();
    const all = await layer(p), ev = all.filter((x) => x[0] === 'event').map((x) => [x[1], x[2]]);
    assert.deepEqual(ev, [['whatsapp_click', { location: 'cotizacion', with_list: true, boxes: 21, pieces: 504 }], ['email_click', { location: 'cotizacion', with_list: true, boxes: 21, pieces: 504 }], ['whatsapp_click', { location: 'cotizacion-contacto', with_list: false }], ['email_click', { location: 'cotizacion-empresa', with_list: false }], ['phone_click', { location: 'cotizacion', with_list: false }]]);
    const cfg = all.find((x) => x[0] === 'config')[2]; assert.equal(cfg.page_location, HOME); assert.equal(all.find((x) => x[0] === 'consent')[2].ad_storage, 'denied');
    const seen = await p.evaluate(() => seen); assert.equal(seen.length, 5); assert.doesNotMatch(decodeURIComponent(JSON.stringify([all, seen])), new RegExp(`Persona|Ficticia|privada|secreto|8100000000|ejemplo\\.mx|${ref}`)); assert.deepEqual([...new Set(outside)], ['www.googletagmanager.com']);
    // Retirar el permiso desde el aviso borra las cookies y detiene los eventos.
    await ctx.addCookies(['_ga', '_ga_B2K4V624GN'].map((name) => ({ name, value: 'x', domain: '.polymarts.com', path: '/' }))); await p.goto('https://polymarts.com/aviso-de-privacidad/'); assert.match(await p.locator('[data-state]').innerText(), /aceptada/);
    await p.locator('[data-privacy] [data-measure=no]').click(); assert.match(await p.locator('[data-state]').innerText(), /rechazada/); assert.deepEqual(await p.evaluate(() => [typeof window.pm, window['ga-disable-G-B2K4V624GN'], document.cookie]), ['undefined', true, '']);
    await p.locator('[data-wipe]').click(); assert.doesNotMatch(await p.evaluate(() => JSON.stringify({ ...localStorage })), new RegExp(`Persona|secreto|${ref}`));
  }],
  ['datos opcionales: se borran del navegador sin perder la lista', async () => {
    const p = await open('/catalogo/'); await p.locator('[data-summary] button').click(); await p.locator('.list-btn').click(); await p.locator('#quote-drawer summary').click(); await p.locator('#quote-drawer [name=name]').fill('Persona Ejemplo'); await p.locator('#quote-drawer [data-forget]').click();
    assert.equal(await p.locator('#quote-drawer [name=name]').inputValue(), ''); assert.doesNotMatch(await p.evaluate(() => JSON.stringify({ ...localStorage })), /Ejemplo/); assert.equal(await p.locator('#quote-drawer .q-line').count(), 1);
  }],
  ['celular: el aviso de medición no tapa la barra del configurador', async () => {
    const p = await open('/catalogo/', { width: 390, height: 844 }, { hasTouch: true, isMobile: true }); await p.evaluate(() => document.querySelector('.sizes').scrollIntoView({ block: 'center' })); await p.waitForTimeout(600);
    const [c, b] = await Promise.all(['[data-consent]', '[data-bar]'].map((s) => p.locator(s).boundingBox())); assert.ok(c.y + c.height <= b.y, `${c.y + c.height} > ${b.y}`); await p.locator('[data-add]').tap(); assert.equal(await p.locator('[data-quote-count]').innerText(), '1');
  }],
  ['informativa: no pide ni guarda datos personales y no contacta a nadie', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } }), outside = [], p = await ctx.newPage();
    await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host === 'polymarts.com' && r.request().method() === 'GET') { const f = `dist${u.pathname}${u.pathname.endsWith('/') ? 'index.html' : ''}`; return r.fulfill({ body: readFileSync(f), contentType: TYPES[f.split('.').pop()] }); } outside.push(u.host); return r.fulfill({ body: '' }); });
    await p.goto('https://polymarts.com/cotizacion/');
    // Datos que hubiera dejado una versión anterior: no se muestran ni se envían.
    await p.evaluate(() => { localStorage.setItem('polymart-medicion', 'si'); localStorage.setItem('polymart-cotizacion-v1', JSON.stringify({ lines: [{ size: 'mediana', color: 'azul', boxes: 3 }], contact: { name: 'Persona Ejemplo', notes: 'Nota ficticia' } })); });
    for (const path of pages) { await p.goto(`https://polymarts.com${path}`); assert.equal(await p.locator('[data-consent], input:not([type=radio]):not([type=number]):not([type=checkbox]):not([name=custom]):not([type=search]), textarea').count(), 0, path); }
    await p.goto('https://polymarts.com/cotizacion/'); await p.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('a[href^=mailto], a[href^=tel]')) e.preventDefault(); }));
    const ref = await p.locator('main [data-ref]').innerText(), m = (await wa(p, 'main')).searchParams.get('text'); assert.match(m, /Solicitud PM-[\s\S]*72 piezas/); assert.doesNotMatch(m, /Persona|ficticia/);
    assert.deepEqual([outside, await p.evaluate(() => [typeof window.dataLayer, typeof window.pm, document.cookie])], [[], ['undefined', 'undefined', '']]);
    await p.goto('https://polymarts.com/aviso-de-privacidad/'); await p.locator('[data-wipe]').click(); assert.match(await p.locator('[data-wiped]').innerText(), /Listo/); assert.doesNotMatch(await p.evaluate(() => JSON.stringify({ ...localStorage })), new RegExp(`Persona|mediana|${ref}`));
  }],
  ['cotización de empresa por correo y dirección antigua', async () => {
    const p = await open('/cotizacion/'); const u = new URL(await p.locator('[data-where=cotizacion-empresa]').getAttribute('href')); assert.equal(u.protocol + u.pathname, 'mailto:polymarts.mty@gmail.com'); for (const f of ['Número de piezas', 'Fecha', 'factura']) assert.ok(u.searchParams.get('body').includes(f), f); for (const f of ['Empresa:', 'Nombre y puesto:', 'Teléfono:']) assert.equal(u.searchParams.get('body').includes(f), !INFO, f);
    await p.goto(URL_ + '/Gracias.html'); await p.waitForURL('**/cotizacion/'); for (const h of ['faq', 'contactanos']) { await p.goto(`${URL_}/#${h}`); assert.equal(await p.locator(`#${h}`).count(), 1); }
  }],
  ['almacenamiento corrupto y movimiento reducido', async () => {
    const p = await open('/catalogo/', undefined, { reducedMotion: 'reduce' }); await p.evaluate(() => localStorage.setItem('polymart-cotizacion-v1', '{"lines":[{"size":"x"}],"contact":5}')); await p.reload(); await p.locator('[data-summary] button').click(); assert.equal(await p.locator('[data-quote-count]').innerText(), '1');
    await p.goto(URL_ + '/'); assert.equal(await p.evaluate(() => [...document.querySelectorAll('[data-reveal]')].filter((n) => getComputedStyle(n).opacity !== '1').length), 0); assert.deepEqual(p.errors, []);
  }],
  ['3D: buscar, filtrar, agregar con variantes y enviar sin mezclar con charolas', async () => {
    const p = await open('/3d/catalogo/'); await p.route(/wa\.me/, (r) => r.fulfill({ body: 'ok' })); await p.context().route(/wa\.me|whatsapp/, (r) => r.fulfill({ body: 'ok' }));
    const shown = () => p.locator('[data-card]:visible').count(), total = await shown(); assert.ok(total >= 20);
    await p.locator('[data-filter=oficina]').click(); const office = await shown(); assert.ok(office > 0 && office < total); assert.match(p.url(), /categoria=oficina/);
    await p.locator('[data-filter=""]').click(); await p.locator('[type=search]').fill('MEDÁLLA'); assert.ok(await shown() > 0 && await shown() < total); await p.reload(); assert.ok(await shown() < total);
    await p.locator('[type=search]').fill('zzzz'); assert.ok(await p.locator('[data-none]').isVisible()); await p.locator('[data-reset]').click(); assert.equal(await shown(), total);
    await p.goto(URL_ + '/3d/producto/llavero-con-nombre/'); await p.locator('.colors label', { hasText: 'Gris' }).click(); assert.equal(await p.locator('[data-shot]:visible').getAttribute('data-shot'), 'gris');
    await p.locator('[name=custom]').fill('<b>Eva'); await p.locator('[data-q="1"]').click(); await p.locator('[data-form-3d] [type=submit]').click(); await p.locator('.list-btn').click();
    const d = p.locator('#drawer-3d'); assert.ok(await d.isVisible()); assert.equal(await d.locator('li').count(), 1); assert.match(await d.locator('li').innerText(), /Gris[\s\S]*<b>Eva/); assert.equal(await d.locator('li input').inputValue(), '2');
    await d.locator('[data-act=inc]').click(); await d.locator('[data-copy-3d]').click(); const msg = await p.evaluate(() => navigator.clipboard.readText()); assert.match(msg, /Ref\. 3D-[2-9A-Z]{5}/); assert.match(msg, /3 × /); assert.doesNotMatch(msg, /\$/);
    const [tab] = await Promise.all([p.waitForEvent('popup'), d.locator('[data-wa-3d]').click()]); assert.match(decodeURIComponent(tab.url()), /PolyMart 3D/); await tab.close();
    await d.locator('[data-act=remove]').click(); assert.ok(await d.locator('[data-empty-3d]').isVisible()); await p.locator('#toast button').first().click(); assert.equal(await d.locator('li').count(), 1);
    await p.goto(URL_ + '/catalogo/'); assert.ok(await p.locator('[data-quote-count]').isHidden()); assert.equal(await p.evaluate(() => localStorage.getItem('polymart-cotizacion-v1')?.includes('LL-01') ?? false), false);
    await p.goto(URL_ + '/aviso-de-privacidad/'); await p.locator('[data-wipe]').click(); assert.equal(await p.evaluate(() => localStorage.getItem('polymart-3d-lista-v1')), null); assert.deepEqual(p.errors, []);
  }],
  ['3D: proyecto a medida pide permiso de uso y no guarda la descripción', async () => {
    const p = await open('/3d/personalizados/'); await p.context().route(/wa\.me|whatsapp/, (r) => r.fulfill({ body: 'ok' }));
    await p.locator('[data-project] [value=whatsapp]').click(); assert.ok(await p.locator('[data-e=rights]').isVisible()); assert.equal(await p.locator('[data-e=description]').isVisible(), !INFO);
    if (!INFO) await p.locator('textarea[name=description]').fill('Base para lector de tarjetas'); await p.locator('[name=width]').fill('12.5'); await p.locator('[name=rights]').check();
    const [tab] = await Promise.all([p.waitForEvent('popup'), p.locator('[data-project] [value=whatsapp]').click()]); const text = new URL(tab.url()).searchParams.get('text'); assert.match(text, /ancho 12.5 cm/); assert.match(text, INFO ? /escríbela aquí/ : /lector de tarjetas/);
    assert.doesNotMatch(await p.evaluate(() => JSON.stringify({ ...localStorage })), /lector|12\.5/); assert.deepEqual(p.errors, []);
  }],
  ['3D: navegación entre tiendas, teclado y almacenamiento corrupto', async () => {
    const p = await open('/'); await p.locator('.stores a').filter({ hasText: '3D' }).first().click(); await p.waitForURL('**/3d/'); assert.equal(await p.locator('[data-open-3d]').count() > 0, true); assert.equal(await p.locator('#quote-drawer').count(), 0);
    await p.evaluate(() => localStorage.setItem('polymart-3d-lista-v1', '{"lines":[{"sku":"XX"},5],"identity":"x"}')); await p.reload(); await p.locator('[data-open-3d]').first().focus(); await p.keyboard.press('Enter'); assert.ok(await p.locator('[data-empty-3d]').isVisible()); await p.keyboard.press('Escape'); assert.ok(await p.locator('#drawer-3d').isHidden()); assert.deepEqual(p.errors, []);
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
      if (path !== '/aviso-de-privacidad/') assert.ok(h.includes(`rel="canonical" href="https://polymarts.com${path}"`), path);
      JSON.parse(h.match(/ld\+json">(.*?)<\/script>/s)[1]);
    }
    assert.equal(titles.size, pages.length); assert.equal(descs.size, pages.length); assert.ok(existsSync('dist/og/polymart.jpg') && existsSync('dist/CNAME'));
    const text = readdirSync('dist', { recursive: true }).filter((f) => /\.(html|js|css|xml|txt)$/.test(f)).map((f) => readFileSync(`dist/${f}`, 'utf8')).join('\n');
    assert.doesNotMatch(text, /\bRFC\b|\bCURP\b|\bCLABE\b|\b[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}\b|(?<![\d.])\d{4}([ -]?)\d{4}\1\d{4}\1\d{4}\b|fabrica(mos)?\b/);
  }],
];
const only = process.argv[2];
const ONLY_FULL = /^(Analytics:|datos opcionales:|celular: el aviso de medición)/;
const queue = all.filter(([n]) => (!only || n.includes(only)) && !(INFO ? ONLY_FULL : /^informativa:/).test(n)); 
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await t(...queue.shift()); }));
await browser.close(); server.close();
console.log(failed ? `\n${failed} con fallas` : '\nTodo correcto'); process.exit(failed ? 1 : 0);

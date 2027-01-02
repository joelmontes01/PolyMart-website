import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as Q from '../src/lib/quote-3d.ts';
import { CATEGORIES, COLORS_3D, PRODUCTS_3D } from '../src/data/3d/products.ts';

const Ajv = createRequire(import.meta.url)('ajv/dist/2020.js').default;
const ok = new Ajv({ strict: false }).compile(JSON.parse(readFileSync('docs/schemas/3d-request.v1.schema.json', 'utf8')));
const at = new Date('2027-01-23T16:00:00.000Z'), source = { site: 'polymarts.com', page: '/3d/catalogo/', placement: 'lista-3d' };
const line = (o = {}) => Q.normalizeLine({ sku: 'LL-01', color: 'negro', text: 'Sofía', qty: 2, ...o })!;

test('catálogo: claves y rutas únicas, derechos propios, imágenes completas y sin precios', () => {
  for (const key of ['sku', 'slug', 'name'] as const) assert.equal(new Set(PRODUCTS_3D.map((p) => p[key])).size, PRODUCTS_3D.length, key);
  assert.ok(PRODUCTS_3D.length >= 20);
  for (const p of PRODUCTS_3D) {
    assert.match(p.sku, /^[A-Z]{2}-\d{2}$/); assert.equal(p.rights.license, 'Diseño propio', p.sku); assert.ok(p.limits.length > 10, p.sku);
    assert.ok(p.size.every((n) => n > 0 && n <= 256), `${p.sku} no cabe en la cama de 256 mm`);
    for (const c of COLORS_3D.filter((c) => c.id !== 'otro')) assert.ok(existsSync(`src/assets/3d/productos/${p.sku}-${c.id}.webp`), `${p.sku}-${c.id}`);
  }
  assert.ok(CATEGORIES.every((c) => PRODUCTS_3D.some((p) => p.category === c.id)));
  assert.doesNotMatch(JSON.stringify(PRODUCTS_3D), /\$\s*\d|MXN|"(price|precio|cost)|costo|margen|garantiz|irrompible|resistente/i);
});

test('renglones: se validan, limpian y suman', () => {
  assert.equal(Q.normalizeLine({ sku: 'NO-99' }), null); assert.equal(Q.normalizeLine(null), null);
  assert.equal(line({ color: 'morado' }).color, PRODUCTS_3D.find((p) => p.sku === 'LL-01')!.cover); assert.equal(line({ qty: 1e9 }).qty, Q.MAX_QTY); assert.equal(line({ qty: 'x' }).qty, 1); assert.equal(line({ text: ' a\n b ' }).text, 'a b');
  assert.equal(Q.mergeLines([line()], [line({ text: 'SOFÍA', qty: 3 })])[0].qty, 5); assert.equal(Q.mergeLines([line()], [line({ text: 'Diego' })]).length, 2);
  assert.deepEqual(Q.normalizeLines3D('x'), []);
});

test('referencia propia y revisiones sin duplicar', () => {
  const a = Q.newIdentity3D(); assert.match(a.reference, Q.REFERENCE_3D);
  const b = Q.nextIdentity3D(a, [line()], at); assert.equal(b.revision, 1); assert.equal(Q.nextIdentity3D(b, [line()], at), b); assert.equal(Q.nextIdentity3D(b, [line({ qty: 9 })], at).revision, 2);
  assert.deepEqual(Q.normalizeIdentity3D(JSON.parse(JSON.stringify(b))), b); assert.equal(Q.normalizeIdentity3D({ ...b, reference: 'PM-AAAAA' }), null);
});

test('proyecto: pide permiso de uso y descripción', () => {
  const p = Q.normalizeProject({ service: 'otro', width: '12.34', height: -4, quantity: '0', rights: 'si' });
  assert.deepEqual([p.service, p.width, p.height, p.quantity, p.rights], ['diseno', 12.3, 0, 1, false]);
  assert.deepEqual(Object.keys(Q.projectErrors(p)), ['description', 'rights']); assert.deepEqual(Object.keys(Q.projectErrors({ ...p, rights: true }, false)), []);
  assert.match(Q.projectMessage(p, '3D-ABCDE'), /escríbela aquí/);
});

test('las solicitudes y los ejemplos cumplen el esquema', () => {
  const id = Q.nextIdentity3D(Q.newIdentity3D(), 1, at), project = Q.normalizeProject({ service: 'molde', description: 'Master para vela', quantity: 3, rights: true });
  for (const r of [Q.buildRequest(id, { lines: [line(), line({ sku: 'OF-01' })] }, 'whatsapp', source), Q.buildRequest(id, { project }, 'email', source)]) assert.ok(ok(JSON.parse(JSON.stringify(r))), JSON.stringify(ok.errors));
  assert.ok(!ok(Q.buildRequest(id, { lines: [] }, 'copy', source))); assert.ok(!ok(Q.buildRequest(id, { project: { ...project, rights: false } }, 'copy', source)));
  for (const f of ['catalogo', 'proyecto']) assert.ok(ok(JSON.parse(readFileSync(`docs/ejemplos/3d-request.${f}.json`, 'utf8'))), f);
});

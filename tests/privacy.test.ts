import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { decide, safeEvent, safeUrl } from '../src/lib/analytics.ts';
import { legalProblems, readLegal } from '../src/lib/legal.ts';

// Datos ficticios.
const NAME = 'Persona Ficticia Muestra', ADDRESS = 'Calle Inventada 100, Colonia Imaginaria, 64000 Monterrey, Nuevo León';

test('Analytics: solo eventos y datos de la lista cerrada', () => {
  assert.deepEqual(safeEvent('add_to_quote', { size: 'mediana', color: 'azul', boxes: 3 }), ['add_to_quote', { size: 'mediana', color: 'azul', boxes: 3 }]);
  assert.deepEqual(safeEvent('whatsapp_click', { location: 'producto-chica', with_list: true, boxes: 1, pieces: 24, quote_ref: 'PM-A2B3C', name: 'Ana', notes: 'x', phone: '8100000000' }), ['whatsapp_click', { location: 'producto-chica', with_list: true, boxes: 1, pieces: 24 }]);
  assert.deepEqual(safeEvent('product_view', { size: 'Ana López', color: 'ana@ejemplo.mx', location: 'https://wa.me/52?text=hola', package: 'PM-A2B3C', boxes: '8100000000', pieces: 8100000000 }), ['product_view', {}]);
  assert.equal(safeEvent('evento_nuevo', { size: 'chica' }), null);
  assert.equal(safeUrl('https://polymarts.com/catalogo/?nombre=Ana&tel=81#x'), 'https://polymarts.com/catalogo/'); assert.equal(safeUrl(''), '');
});

test('permiso: sin respuesta no se mide y GPC cuenta como rechazo', () => {
  assert.equal(decide(null, false), null); assert.equal(decide('otro', false), null); assert.equal(decide(null, true), 'no'); assert.equal(decide('si', true), 'si'); assert.equal(decide('no', false), 'no');
});

test('datos legales: completos, sin claves fiscales y sin repetir el valor', () => {
  assert.deepEqual(legalProblems({ name: NAME, address: ADDRESS }), []);
  assert.equal(legalProblems(readLegal({})).length, 2);
  for (const [name, address] of [[NAME, ''], ['Persona', ADDRESS], ['[Nombre legal]', ADDRESS], [NAME, 'Monterrey, Nuevo León'], [NAME, `Domicilio pendiente, ${ADDRESS}`], [NAME, `Apartado postal 5, ${ADDRESS}`], [NAME, `${ADDRESS}, XAXX010101000`]]) {
    const p = legalProblems({ name, address }); assert.ok(p.length, `${name} | ${address}`); for (const v of [name, address]) if (v) assert.ok(!p.join().includes(v));
  }
});

test('el candado detiene la publicación y no muestra los datos', () => {
  const run = (env: Record<string, string>) => { const r = spawnSync(process.execPath, ['scripts/check-release.mjs'], { env: { PATH: process.env.PATH!, ...env }, encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
  assert.equal(run({}).code, 1);
  assert.equal(run({ PUBLIC_MODO_SITIO: 'informativa', CONFIRMAR: 'PUBLICAR' }).code, 0);
  assert.equal(run({ PUBLIC_MODO_SITIO: 'informativa' }).code, 1);
  // Sin versión elegida no se publica, aunque los datos estén completos.
  assert.equal(run({ AVISO_NOMBRE: NAME, AVISO_DOMICILIO: ADDRESS, CONFIRMAR: 'PUBLICAR' }).code, 1);
  const full = { PUBLIC_MODO_SITIO: 'completa' };
  assert.equal(run({ ...full, AVISO_NOMBRE: NAME, CONFIRMAR: 'PUBLICAR' }).code, 1);
  assert.equal(run({ AVISO_NOMBRE: NAME, AVISO_DOMICILIO: ADDRESS, CONFIRMAR: 'publicar', ...full }).code, 1);
  const ok = run({ ...full, AVISO_NOMBRE: NAME, AVISO_DOMICILIO: ADDRESS, CONFIRMAR: 'PUBLICAR' }); assert.equal(ok.code, 0); assert.ok(!ok.out.includes('Ficticia') && !ok.out.includes('Inventada'));
});

test('ninguna imagen ni PDF del repositorio lleva autor o etiquetas de cuenta', () => {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter((f) => /\.(png|jpe?g|webp|pdf)$/i.test(f));
  assert.ok(files.length > 20);
  for (const f of files) assert.doesNotMatch(readFileSync(f).toString('latin1'), /<x:xmpmeta|dc:creator|pdf:Author|MSIP_Label|\/Author ?[(<]/, f);
});

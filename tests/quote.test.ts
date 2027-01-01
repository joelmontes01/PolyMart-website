import test from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, PACKAGES, SIZES, minBoxes, mxn } from '../src/lib/catalog.ts';
import * as q from '../src/lib/quote.ts';

const line = (size: any, color: any, boxes: number, custom?: string): q.Line => ({ size, color, boxes, ...(custom && { custom }) });

test('piezas por caja: 24, 24 y 12', () => {
  assert.deepEqual(SIZES.map((s) => q.linePieces(line(s.id, 'rojo', 3))), [72, 72, 36]);
});

test('el precio por caja coincide con todos los paquetes publicados', () => {
  for (const p of PACKAGES) assert.equal(q.totals(q.packageLines(p, 'azul')).estimate, p.price, p.name);
});

test('el precio por pieza del catálogo corresponde al de la caja', () => {
  for (const s of SIZES) assert.ok(Math.abs(s.boxPrice / s.piecesPerBox - Number(s.piecePrice.replace('~$', ''))) < 0.01, s.id);
});

test('datos oficiales del Catálogo 2027', () => {
  assert.deepEqual(SIZES.map((s) => [s.name, s.inches, s.cm, s.piecesPerBox, s.piecePrice]), [
    ['Chica', [10, 14], [25, 35.5], 24, '~$58'], ['Mediana', [12, 16], [30, 41], 24, '~$72.50'], ['Grande', [14, 18], [35.5, 46], 12, '~$91.83']]);
  assert.deepEqual(PACKAGES.map((p) => [p.name, p.price]), [
    ['Base Chico', 1392], ['Base Mediano', 1740], ['Base Grande', 1102], ['Operación Mixto', 3132], ['Rotación Alfa', 4582],
    ['Premium Operación Total', 4234], ['Premium Operación Extendida', 7366], ['Comedor Industrial', 26100]]);
});

test('color especial: una caja por renglón, mínimo 504 por color en la lista, sin precio', () => {
  assert.deepEqual(SIZES.map((s) => minBoxes(s.id, 'especial')), [1, 1, 1]);
  for (const s of SIZES) {
    const l = q.normalizeLine(line(s.id, 'especial', 1, 'verde'))!;
    assert.equal(q.linePieces(l), s.piecesPerBox);
    assert.equal(q.lineEstimate(l), null);
    assert.equal(q.specialRequirements([l])[0].missing, 504 - s.piecesPerBox);
  }
  const a = line('chica', 'especial', 10, 'Verde bosque');
  const b = line('mediana', 'especial', 11, '  verde   bosque  ');
  assert.deepEqual(q.specialRequirements([a, b]), []);
  const c = line('grande', 'especial', 42, 'Morado');
  assert.deepEqual(q.specialRequirements([a, c]).map(g => g.missing), [264]);
  assert.equal(q.specialRequirements([a, line('mediana', 'azul', 11)])[0].missing, 264);
  assert.equal(q.specialRequirements([line('grande', 'especial', 42)])[0].name, '');
  assert.deepEqual(q.specialRequirements([line('chica', 'especial', 21, 'Verde')]), []);
  assert.deepEqual(q.specialRequirements([line('grande', 'especial', 42, 'Verde')]), []);
});

test('configuraciones iguales se suman; distintas no', () => {
  let l = q.addLines([], [line('mediana', 'azul', 2)]);
  l = q.addLines(l, [line('mediana', 'azul', 3), line('mediana', 'rojo', 1)]);
  assert.deepEqual(l.map((x) => x.boxes), [5, 1]);
  l = q.updateLine(l, q.lineKey(l[1]), { color: 'azul' });
  assert.deepEqual(l, [line('mediana', 'azul', 6)]);
  assert.deepEqual(q.removeLine(l, q.lineKey(l[0])), []);
});

test('cantidades fuera de rango se corrigen', () => {
  for (const [v, want] of [[0, 1], [-4, 1], ['abc', 1], ['', 1], [2.9, 2], [5000, 999], [NaN, 1]] as const)
    assert.equal(q.clampBoxes(v, 'chica', 'rojo'), want);
});

test('datos guardados corruptos no rompen la lista', () => {
  for (const bad of [null, 'x', {}, [null, 1, { size: 'xl', color: 'rojo' }, { size: 'chica', color: 'verde' }]])
    assert.deepEqual(q.normalizeLines(bad), []);
});

test('mensaje de WhatsApp completo', () => {
  const m = q.quoteMessage([line('mediana', 'azul', 3), line('grande', 'especial', 42, 'Verde bosque')], { name: ' Ana  López ', notes: 'Entrega\nen Apodaca' });
  for (const part of ['1. Charola mediana · Azul', '12 × 16” (30 × 41 cm)', '3 cajas de 24 = 72 piezas', 'Referencia: $5,220 MXN',
    '2. Charola grande · Color especial: Verde bosque', '42 cajas de 12 = 504 piezas', 'sujeto a confirmación',
    'Total: 45 cajas, 576 piezas', '(sin colores especiales): $5,220 MXN', 'Nombre: Ana López', 'Notas: Entrega en Apodaca'])
    assert.ok(m.includes(part), part);
  assert.ok(!m.includes('Empresa'));
});

test('singular y formato', () => {
  assert.ok(q.quoteMessage([line('chica', 'rojo', 1)]).includes('Total: 1 caja, 24 piezas'));
  assert.equal(mxn(26100), '$26,100 MXN');
  assert.equal(COLORS.length, 7);
});

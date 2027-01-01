import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as L from '../src/lib/lead.ts';
import { createDispatcher, type LeadConnector } from '../src/lib/lead-dispatch.ts';
import type { Line } from '../src/lib/quote.ts';

const Ajv = createRequire(import.meta.url)('ajv/dist/2020.js').default;
const schemaOk = new Ajv({ strict: false }).compile(JSON.parse(readFileSync('docs/schemas/quote-request.v1.schema.json', 'utf8')));
const lines: Line[] = [{ size: 'mediana', color: 'azul', boxes: 3 }, { size: 'grande', color: 'especial', custom: 'Verde bosque', boxes: 42 }];
const contact = { name: ' Persona  Ejemplo ', company: 'Comedor Ficticio', notes: 'Nota\nde prueba' };
const at = new Date('2027-01-15T16:30:00.000Z');
const source = { site: 'polymarts.com', page: '/cotizacion/', placement: 'cotizacion' };
const make = (l = lines, c: object = contact) => L.buildLead(L.nextIdentity(L.newIdentity(), l, c, at), l, c, 'whatsapp', source);
const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };

test('la solicitud cumple la validación y el JSON Schema', () => {
  for (const lead of [make(), make([lines[0]], {}), make([lines[1]]), L.withoutContact(make())]) {
    assert.deepEqual(L.validateLead(lead), []);
    assert.ok(schemaOk(lead), JSON.stringify(schemaOk.errors));
  }
  const lead = make();
  assert.deepEqual(lead.totals, { boxes: 45, pieces: 576, estimate: 5220, hasUnpricedItems: true });
  assert.deepEqual([lead.contact, lead.notes, lead.createdAt], [{ name: 'Persona Ejemplo', company: 'Comedor Ficticio' }, 'Nota de prueba', '2027-01-15T16:30:00.000Z']);
  assert.equal(make([lines[1]]).totals.estimate, null);
});

test('datos inválidos se rechazan', () => {
  const bad: [string, (l: any) => void][] = [
    ['schema', (l) => { l.schema = 'otro'; }], ['version', (l) => { l.version = '2.0'; }], ['reference', (l) => { l.reference = 'PM-0O1IL'; }],
    ['revision', (l) => { l.revision = 0; }], ['createdAt', (l) => { l.createdAt = 'ayer'; }], ['channel', (l) => { l.channel = 'fax'; }],
    ['status', (l) => { l.status = 'received'; }], ['items', (l) => { l.items = []; }], ['color', (l) => { l.items[0].color = 'verde'; }],
    ['boxes', (l) => { l.items[1].boxes = 0; l.items[1].pieces = 0; }], ['estimate', (l) => { l.items[1].estimate = 10; }],
    ['notes', (l) => { l.notes = 'x'.repeat(401); }], ['source', (l) => { delete l.source; }], ['id', (l) => { l.id = '1'; }]];
  for (const [field, change] of bad) {
    const lead = structuredClone(make()); change(lead);
    assert.ok(L.validateLead(lead).some((e) => e.includes(field)), field);
    assert.ok(!schemaOk(lead), `schema: ${field}`);
  }
  // Coherencia aritmética: la revisa el validador, no el JSON Schema.
  const sum = structuredClone(make()); sum.totals.pieces = 1000;
  assert.ok(L.validateLead(sum).some((e) => e.startsWith('totals')));
  for (const junk of [null, 'x', [], {}, { items: [null] }]) assert.ok(L.validateLead(junk).length > 0);
});

test('misma lista, misma clave; si cambia, sube la revisión', () => {
  const a = L.nextIdentity(L.newIdentity(), lines, contact, at);
  assert.equal(L.nextIdentity(a, [...lines].reverse(), contact, new Date()), a);
  const b = L.nextIdentity(a, [{ ...lines[0], boxes: 4 }], contact, at);
  assert.deepEqual([a.revision, b.revision, a.reference === b.reference, a.id === b.id], [1, 2, true, true]);
  assert.equal(L.nextIdentity(b, [{ ...lines[0], boxes: 4 }], { ...contact, notes: 'otra' }, at).revision, 3);
});

test('referencias legibles, válidas y variadas', () => {
  const all = new Set(Array.from({ length: 2000 }, L.newReference));
  assert.ok(all.size > 1995); for (const r of all) assert.match(r, L.REFERENCE);
  assert.deepEqual(L.normalizeIdentity({ id: 'x', reference: 'PM-1' }), null);
  const ok = L.newIdentity(); assert.deepEqual(L.normalizeIdentity(JSON.parse(JSON.stringify(ok))), ok);
});

test('sin conectores no se entrega nada', async () => {
  assert.deepEqual(await createDispatcher([])(make()), []);
  assert.match(readFileSync('src/integrations/index.ts', 'utf8'), /!INFORMATIVA && endpoint\.startsWith\('https:\/\/'\) \? \[crm\(endpoint\)\] : \[\]/);
});

test('conectores: duplicados, fallas, tiempo agotado y datos personales', async () => {
  const got: Record<string, L.Lead[]> = { ok: [], full: [] }; let fail = true, tries = 0;
  const list: LeadConnector[] = [
    { name: 'ok', async send(l) { got.ok.push(l); } }, { name: 'full', includeContact: true, async send(l) { got.full.push(l); } },
    { name: 'falla', async send() { tries++; if (fail) throw new Error('503'); } }, { name: 'sincrono', send() { throw new Error('roto'); } },
    { name: 'lento', timeout: 20, send: () => new Promise(() => {}) }];
  const mem = store(), send = createDispatcher(list, mem), lead = make();
  const by = (r: any[]) => Object.fromEntries(r.map((x) => [x.connector, x.status]));
  const [first, second] = await Promise.all([send(lead), send(lead)]);
  assert.deepEqual(by(first), { ok: 'delivered', full: 'delivered', falla: 'failed', sincrono: 'failed', lento: 'failed' }); assert.deepEqual(by(second), by(first));
  assert.deepEqual([got.ok.length, got.full.length, tries], [1, 1, 1]);
  assert.deepEqual([got.ok[0].contact, got.ok[0].notes, got.full[0].contact?.name], [null, null, 'Persona Ejemplo']);
  fail = false;
  assert.deepEqual(by(await createDispatcher(list, mem)(lead)), { ok: 'duplicate', full: 'duplicate', falla: 'delivered', sincrono: 'failed', lento: 'failed' });
  assert.ok((await send({ ...lead, items: [] })).every((x) => x.status === 'invalid'));
  const broken = { getItem() { throw new Error(); }, setItem() { throw new Error(); } };
  assert.equal((await createDispatcher([list[0]], broken)(lead))[0].status, 'delivered');
});

test('los ejemplos de docs/CRM-INTEGRATION.md son válidos', () => {
  const doc = readFileSync('docs/CRM-INTEGRATION.md', 'utf8');
  const examples = [...doc.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1])).filter((x) => x.schema);
  assert.ok(examples.length >= 2);
  for (const e of examples) { assert.deepEqual(L.validateLead(e), []); assert.ok(schemaOk(e), JSON.stringify(schemaOk.errors)); }
});

test('el contrato admite colores especiales combinados entre tamaños', () => {
  const combined: Line[] = [{size: 'chica', color: 'especial', custom: 'Verde bosque', boxes: 10}, {size: 'mediana', color: 'especial', custom: 'verde bosque', boxes: 11}];
  const lead = make(combined);
  assert.equal(lead.catalogVersion, '2027');
  assert.ok(schemaOk(lead));
  assert.deepEqual(L.validateLead(lead), []);
  assert.ok(L.validateLead(make([combined[0]])).some((e) => e.includes('faltan')));
});

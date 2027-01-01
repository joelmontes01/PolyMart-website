/** Integración con el CRM: todo con datos ficticios, sin red y con SQLite en memoria. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { COLORS, SIZES, minBoxes, type ColorId } from '../src/lib/catalog.ts';
import { quoteMessage, totals, type Contact, type Line } from '../src/lib/quote.ts';
import * as L from '../src/lib/lead.ts';
import { createDispatcher } from '../src/lib/lead-dispatch.ts';
import { crm } from '../src/integrations/crm.ts';
import { contentKey, parseMessage, parseMessages, safeCell } from '../integrations/crm/parse-message.ts';
import { importRequest, saveLead, type Db } from '../integrations/crm/requests.ts';
import { MAX_BYTES, createGateway, createIngest, createLimiter, sign, verifySignature } from '../integrations/crm/receiver.ts';

const SITE = 'https://polymarts.com', SECRET = 'secreto-ficticio-solo-para-pruebas-0001', OLD = 'secreto-ficticio-anterior-pruebas-0000', REF = 'PM-7K2QX';
const lines: Line[] = [{ size: 'mediana', color: 'azul', boxes: 3 }, { size: 'grande', color: 'especial', custom: 'Verde bosque', boxes: 42 }];
const at = new Date('2027-01-15T16:30:00.000Z'), source = { site: 'polymarts.com', page: '/cotizacion/', placement: 'cotizacion' };
const make = (l = lines, c: Contact = {}, prev = L.newIdentity()) => { const i = L.nextIdentity(prev, l, c, at); return { i, lead: L.buildLead(i, l, c, 'whatsapp', source) }; };

/** Adaptador mínimo de SQLite a la interfaz de D1. */
function memory() {
  const sql = new DatabaseSync(':memory:'); sql.exec(readFileSync('integrations/crm/schema.sql', 'utf8'));
  const st = (q: string, v: any[] = []): any => ({ q, v, bind: (...x: any[]) => st(q, x), first: async () => sql.prepare(q).get(...v) ?? null, run: async () => sql.prepare(q).run(...v) });
  const db: Db = { prepare: (q) => st(q), async batch(list: any[]) {
    sql.exec('BEGIN'); try { const out = list.map(({ q, v }) => ({ meta: { changes: Number(sql.prepare(q).run(...v).changes) } })); sql.exec('COMMIT'); return out; } catch (e) { sql.exec('ROLLBACK'); throw e; }
  } };
  return { db, all: (q: string) => sql.prepare(q).all() as any[] };
}
const post = (body: string, headers: Record<string, string> = {}) => new Request('https://entrada.invalid/solicitudes', { method: 'POST', body, headers: { origin: SITE, 'content-type': 'application/json', ...headers } });

test('fase A: cada tamaño y color va del sitio al CRM sin cambios, por WhatsApp, correo y copia', () => {
  const colors: ColorId[] = [...COLORS.map((c) => c.id), 'especial'];
  for (const s of SIZES) for (const color of colors) for (const boxes of [color === "especial" ? 504 / s.piecesPerBox : minBoxes(s.id, color), 999]) {
    const l: Line[] = [{ size: s.id, color, ...(color === 'especial' && { custom: 'Verde bosque *mate*' }), boxes }], text = quoteMessage(l, {}, REF);
    for (const t of [text, text.replace(/\*/g, '').replace(/\n/g, '\r\n'), text.split('\n').map((r) => `> ${r}`).join('\n')]) {
      const p = parseMessage(t); assert.deepEqual([p.kind, p.reference, p.issues, p.ready, p.extra], ['lista', REF, [], true, []], t);
      assert.deepEqual([p.lines[0].size, p.lines[0].color, p.lines[0].boxes, p.totals.pieces], [s.id, color, boxes, totals(l).pieces]);
    }
  }
  const many = COLORS.map((c, i): Line => ({ size: SIZES[i % 3].id, color: c.id, boxes: i + 1 })), c = { name: 'Persona Ejemplo', company: 'Comedor Ficticio', notes: 'Nombre: no es otro campo' };
  const p = parseMessage(quoteMessage(many, c, REF)); assert.deepEqual([p.lines, p.contact, p.ready], [many, c, true]);
  assert.equal(p.contentKey, contentKey([...many].reverse()));
});

test('fase A: detecta mensajes alterados, incompletos o con texto agregado, y recalcula', () => {
  const text = quoteMessage(lines, {}, REF), has = (t: string, re: RegExp) => { const p = parseMessage(t); assert.equal(p.ready, false); assert.match(p.issues.join('\n'), re); return p; };
  assert.equal(has(text.replaceAll('$5,220', '$1'), /Se usa el recalculado/).totals.estimate, 5220);
  has(text.replace('= 72 piezas', '= 99 piezas'), /piezas no corresponden/); has(text.replace('*Total: 45', '*Total: 46'), /total de cajas/); has(text.replace('Azul', 'Morado'), /color no reconocido/);
  has(text.replace('42 cajas', '1 caja'), /faltan 492 piezas/); has(text.slice(0, 160), /falta el renglón|Falta el renglón/); has(text.replace(/\nSolicitud.*/, ''), /no trae referencia/);
  const more = parseMessage(`${text}\n\nPor favor entregar en la mañana`); assert.deepEqual([more.ready, more.extra], [true, ['Por favor entregar en la mañana']]);
  for (const junk of ['', ' ', '\u0000', 'x'.repeat(50_000), '1. Charola mediana · ', '<script>alert(1)</script>', '*'.repeat(20_000)]) assert.doesNotThrow(() => parseMessages(junk));
});

test('fase A: conversación con varias solicitudes, pistas de contacto y datos propios excluidos', () => {
  const a = quoteMessage([lines[0]], {}, REF), b = quoteMessage([lines[1]], {}, 'PM-3MXWT');
  const all = parseMessages(`[10:32 a.m., 15/1/2027] +52 81 5555 0101: ${a}\n[10:40 a.m., 15/1/2027] +52 81 5555 0101: ${b}`);
  assert.deepEqual(all.map((p) => [p.reference, p.lines.length, p.issues]), [[REF, 1, []], ['PM-3MXWT', 1, []]]); assert.deepEqual(all[0].hints.phones, ['8155550101']);
  const own = Object.fromEntries([...readFileSync('src/data/site.ts', 'utf8').matchAll(/^  (email|phoneDisplay): '(.+)',$/gm)].map((m) => [m[1], m[2]])); assert.equal(Object.keys(own).length, 2);
  const mail = parseMessages(`De: Persona Ejemplo <persona@ejemplo.invalid>\nPara: ${own.email}\n\n${a}\nPolyMart ${own.phoneDisplay}`)[0]; assert.deepEqual(mail.hints, { phones: [], emails: ['persona@ejemplo.invalid'] });
});

test('fase A: texto libre y correo de empresa solo sugieren y siempre piden confirmar', () => {
  const free = (t: string) => { const p = parseMessage(t); assert.equal(p.ready, false); return p; };
  assert.deepEqual(free('Hola, quiero 10 cajas medianas azules y 5 cajas grandes negras').lines, [{ size: 'mediana', color: 'azul', boxes: 10 }, { size: 'grande', color: 'negro', boxes: 5 }]);
  assert.deepEqual(free('Necesito 1,200 piezas de 12x16 en color café').lines, [{ size: 'mediana', color: 'cafe', boxes: 50 }]);
  assert.deepEqual(free('2 cajas de 24 piezas chicas rojas').lines, [{ size: 'chica', color: 'rojo', boxes: 2 }]);
  for (const [t, re] of [['100 piezas medianas azules', /redondeó a 5/], ['5 grandes negras', /cajas o piezas/], ['3 cajas medianas moradas', /Falta el color/], ['3 cajas medianas azul y rojo', /Varios colores/], ['3 cajas azules', /Falta el tamaño/], ['charolas chicas rojas', /Falta la cantidad/], ['Hola, ¿tienen charolas?', /No se encontraron/]] as [string, RegExp][]) assert.match(free(t).issues.join('\n'), re, t);
  const company = free(readFileSync('integrations/crm/ejemplos/correo-empresa.txt', 'utf8'));
  assert.deepEqual([company.kind, company.lines, company.contact.company, company.details.lugar], ['empresa', [{ size: 'mediana', color: 'gris', boxes: 20 }], 'Comedor Ficticio', 'Zona de ejemplo']);
});

test('ejemplos entregados: coinciden con lo que genera el código y son ficticios', () => {
  const dir = 'integrations/crm/ejemplos/', read = (f: string) => readFileSync(dir + f, 'utf8');
  for (const [f, expected] of Object.entries(JSON.parse(read('resultados.json')))) assert.deepEqual(JSON.parse(JSON.stringify(parseMessages(read(f)))), expected, f);
  for (const f of ['solicitud-r1.json', 'solicitud-r2.json']) assert.deepEqual(L.validateLead(JSON.parse(read(f))), []);
  for (const f of readdirSync(dir)) assert.doesNotMatch(read(f), /chatgpt\.site|https?:\/\/(?!polymarts\.com)/);
});

test('fase A: guardar, repetir, corregir y no tocar lo ya convertido', async () => {
  const { db, all } = memory(), p = parseMessage(quoteMessage(lines, { name: 'Persona Ejemplo' }, REF)), o = { channel: 'whatsapp' as const, now: at };
  const one = await importRequest(db, p, o); assert.equal(one.result, 'creada'); assert.deepEqual(await importRequest(db, p, o), { id: one.id, result: 'duplicada' });
  assert.deepEqual(all('SELECT status, origin, estimate, needs_review FROM solicitudes').map((r) => ({ ...r })), [{ status: 'recibida', origin: 'importada', estimate: 5220, needs_review: 0 }]);
  all(`UPDATE solicitudes SET status = 'convertida', quote_id = 'COT-FICTICIA-1'`);
  const changed = await importRequest(db, parseMessage(quoteMessage([lines[0]], {}, REF)), o); assert.deepEqual(changed, { id: one.id, result: 'revisar' });
  const [row] = all('SELECT * FROM solicitudes'); assert.deepEqual([row.status, row.boxes, row.needs_review, row.quote_id], ['convertida', 45, 1, 'COT-FICTICIA-1']);
  const free = parseMessage('10 cajas medianas azules'); assert.deepEqual([(await importRequest(db, free, o)).result, (await importRequest(db, free, o)).result, (await importRequest(db, free, { ...o, allowDuplicate: true })).result], ['creada', 'duplicada', 'creada']);
  await assert.rejects(importRequest(db, parseMessage('hola'), o));
  const results = await Promise.all(Array.from({ length: 10 }, () => importRequest(db, parseMessage(quoteMessage([lines[0]], {}, 'PM-3MXWT')), o))); assert.equal(results.filter((r) => r.result === 'creada').length, 1); assert.equal(new Set(results.map((r) => r.id)).size, 1);
});

test('fase B: revisiones, llegadas tardías, duplicados simultáneos y confirmación por mensaje', async () => {
  const { db, all } = memory(), a = make(), b = make([{ ...lines[0], boxes: 5 }], {}, a.i);
  assert.equal((await saveLead(db, b.lead, at)).result, 'creada'); await saveLead(db, a.lead, at);
  assert.deepEqual(all('SELECT revision, boxes FROM solicitudes').map((r) => ({ ...r })), [{ revision: 2, boxes: 5 }]); assert.equal(all('SELECT * FROM solicitud_eventos').length, 2);
  const many = await Promise.all(Array.from({ length: 10 }, () => saveLead(db, b.lead, at))); assert.ok(many.every((r) => r.result === 'duplicada')); assert.equal(all('SELECT * FROM solicitudes').length, 1);
  const got = await importRequest(db, parseMessage(quoteMessage([{ ...lines[0], boxes: 5 }], {}, a.i.reference)), { channel: 'whatsapp', now: at }); assert.deepEqual(got, { id: a.i.id, result: 'recibida' });
  const c = make([{ ...lines[0], boxes: 9 }], {}, b.i); assert.equal((await saveLead(db, c.lead, at)).result, 'revisar');
  const [row] = all('SELECT * FROM solicitudes'); assert.deepEqual([row.status, row.boxes, row.needs_review], ['recibida', 5, 1]);
  const cheap = structuredClone(make([lines[0]]).lead); cheap.items[0].boxPrice = 1; cheap.items[0].estimate = 3; cheap.totals.estimate = 3; assert.deepEqual(L.validateLead(cheap), []);
  await saveLead(db, cheap, at); const [low] = all(`SELECT * FROM solicitudes WHERE id = '${cheap.id}'`); assert.deepEqual([low.estimate, low.needs_review, JSON.parse(low.items)[0].boxPrice], [5220, 1, 1740]);
});

/** Sitio, entrada y CRM completos, conectados en memoria. */
function system(o: { down?: boolean; perClient?: number; secrets?: string[]; includeContact?: boolean } = {}) {
  const crmDb = memory(), gate = memory(), ingest = createIngest({ db: crmDb.db, secrets: o.secrets ?? [SECRET] }), sent: string[] = [];
  const gateway = createGateway({
    origin: SITE, secret: SECRET, includeContact: o.includeContact, client: (r) => r.headers.get('x-prueba-ip') ?? '192.0.2.1', allow: createLimiter(gate.db, { secret: SECRET, perClient: o.perClient ?? 100 }),
    async forward(body, headers) { if (o.down) throw new Error('apagado'); sent.push(body); return (await ingest(new Request('https://crm.invalid/interno', { method: 'POST', body, headers }))).status; },
  });
  return { crmDb, gate, ingest, gateway, sent };
}

test('fase B: el CRM solo acepta solicitudes firmadas y recientes', async () => {
  const { ingest, crmDb } = system(), body = JSON.stringify(make().lead), call = async (h: Record<string, string>, b = body) => (await ingest(new Request('https://crm.invalid/interno', { method: 'POST', body: b, headers: h }))).status;
  const good = await sign(body, SECRET);
  assert.equal(await call({}), 401); assert.equal(await call(await sign(body, 'otro-secreto-ficticio-para-pruebas-9999')), 401); assert.equal(await call(good, body.replace('PM-', 'PM-A')), 401);
  assert.equal(await call(await sign(body, SECRET, Date.now() - 6 * 60_000)), 401); assert.equal(await call({ ...good, 'x-polymart-timestamp': String(Date.now() + 1) }), 401); assert.equal(await call({ origin: SITE }), 401);
  assert.equal(crmDb.all('SELECT * FROM solicitudes').length, 0); assert.equal(await call(good), 201); assert.equal(await call(good), 200);
  assert.ok(await verifySignature(new Headers(await sign('x', OLD)), 'x', [SECRET, OLD])); await assert.rejects(sign('x', 'corto'));
});

test('fase B: la entrada valida todo, limita y no filtra datos', async () => {
  const s = system(), { lead } = make(lines, { name: 'Persona Ejemplo', notes: '=1+1' }), body = JSON.stringify({ ...lead, admin: true }), key = { 'idempotency-key': lead.idempotencyKey };
  const code = async (r: Request) => (await s.gateway(r)).status;
  const pre = await s.gateway(new Request('https://entrada.invalid/', { method: 'OPTIONS', headers: { origin: SITE } })); assert.deepEqual([pre.status, pre.headers.get('access-control-allow-origin')], [204, SITE]);
  assert.equal(await code(post(body, { ...key, origin: 'https://otro.invalid' })), 403); assert.equal(await code(new Request('https://entrada.invalid/', { headers: { origin: SITE } })), 405); assert.equal(await code(post(body, { ...key, 'content-type': 'text/plain' })), 415);
  assert.equal(await code(post('{', key)), 400); assert.equal(await code(post('x'.repeat(MAX_BYTES + 1), key)), 413); assert.equal(await code(post(body)), 422);
  for (const bad of [{ ...lead, version: '2.0' }, { ...lead, items: [] }, { ...lead, totals: { ...lead.totals, estimate: 1 } }, [], null]) assert.equal(await code(post(JSON.stringify(bad), key)), 422);
  assert.equal(s.sent.length, 0);
  const ok = await s.gateway(post(body, key)); assert.deepEqual([ok.status, await ok.text()], [201, '']); assert.equal(await code(post(body, key)), 200);
  assert.doesNotMatch(s.sent[0], /Persona Ejemplo|=1\+1|admin/); assert.equal(s.crmDb.all('SELECT contact FROM solicitudes')[0].contact, null);
  assert.doesNotMatch(JSON.stringify([s.crmDb.all('SELECT * FROM solicitudes'), s.gate.all('SELECT * FROM limites')]), /192\.0\.2\.1/);
  const few = system({ perClient: 3 }), codes = []; for (let i = 0; i < 5; i++) codes.push((await few.gateway(post(body, key))).status); assert.deepEqual(codes, [201, 200, 200, 429, 429]);
  assert.equal((await few.gateway(post(body, { ...key, 'x-prueba-ip': '192.0.2.2' }))).status, 200);
  assert.equal((await system({ down: true }).gateway(post(body, key))).status, 502); assert.equal((await system({ secrets: ['otro-secreto-ficticio-para-pruebas-9999'] }).gateway(post(body, key))).status, 502);
});

test('sitio → entrada → CRM: el conector entrega una vez y una falla no afecta la cotización', async (t) => {
  const s = system(); let target = s.gateway;
  t.mock.method(globalThis, 'fetch', async (url: string, init: any) => target(new Request(url, { ...init, headers: { ...init.headers, origin: SITE } })));
  const send = createDispatcher([crm('https://entrada.invalid/solicitudes')]), a = make(lines, { name: 'Persona Ejemplo' });
  assert.deepEqual((await Promise.all([send(a.lead), send(a.lead)])).flat().map((r) => r.status), ['delivered', 'delivered']); assert.equal(s.sent.length, 1);
  assert.equal((await send(a.lead))[0].status, 'duplicate'); assert.equal(s.crmDb.all('SELECT contact FROM solicitudes')[0].contact, null);
  target = system({ down: true }).gateway; const b = make([lines[0]], {}, a.i); assert.equal((await send(b.lead))[0].status, 'failed');
  target = s.gateway; assert.equal((await send(b.lead))[0].status, 'delivered'); assert.equal(s.crmDb.all('SELECT revision FROM solicitudes')[0].revision, 2);
});

test('texto con HTML o fórmulas se conserva como texto', () => {
  const p = parseMessage(quoteMessage([lines[0]], { name: '<img src=x onerror=alert(1)>', notes: '=HYPERLINK("x")' }, REF)); assert.equal(p.contact.name, '<img src=x onerror=alert(1)>');
  for (const v of ['=1+1', '+1', '-1', '@x', ' =1', '\t=1']) assert.ok(safeCell(v).startsWith("'"), v); assert.equal(safeCell('Verde bosque'), 'Verde bosque'); assert.equal(safeCell(null), '');
});

 test('color especial: combina tamaños y valida 504 piezas por color en CRM y solicitud', () => {
  const mixed: Line[] = [{size: 'chica', color: 'especial', custom: 'Verde bosque', boxes: 10}, {size: 'mediana', color: 'especial', custom: 'verde bosque', boxes: 11}];
  assert.equal(parseMessage(quoteMessage(mixed, {}, REF)).ready, true);
  assert.deepEqual(L.validateLead(make(mixed).lead), []);
  const split = [{...mixed[0]}, {...mixed[1], custom: 'Morado'}];
  assert.equal(parseMessage(quoteMessage(split, {}, REF)).ready, false);
  assert.ok(L.validateLead(make(split).lead).some((e) => e.includes('faltan')));
});

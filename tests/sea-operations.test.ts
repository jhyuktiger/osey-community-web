import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import { SeaOperations } from '../worker/sea-operations.ts';
import { SeaRoom } from '../worker/sea-room.ts';
const ROOM = '11111111-1111-4111-8111-111111111111';
const OTHER_ROOM = '22222222-2222-4222-8222-222222222222';
const ACTOR = 'a'.repeat(64), OTHER_ACTOR = 'b'.repeat(64), REPORTER = 'c'.repeat(64), TARGET = 'd'.repeat(64);
const uuid = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const report = (n = 1, extra: Record<string, unknown> = {}) => ({ id: uuid(n), roomId: ROOM, reporterId: REPORTER, targetId: TARGET, targetNickname: 'Traveller', reason: 'spam', createdAt: Date.now(), ...extra });
const action = (n = 100, extra: Record<string, unknown> = {}) => ({ actionId: uuid(n), roomId: ROOM, kind: 'restrict', targetId: TARGET, durationMinutes: 15, reason: 'spam', ...extra });

function fixture(roomHandler?: (request: Request) => Promise<Response>) {
  const db = new DatabaseSync(':memory:');
  let failAudit = false, roomMode = 'ok', effects = 0, forwards = 0;
  const receipts = new Map<string, Record<string, unknown>>();
  const sql = { exec<T extends Record<string, unknown>>(query: string, ...bindings: (string | number)[]): T[] {
    if (failAudit && /^INSERT INTO sea_ops_audit\b/.test(query)) throw new Error('simulated audit write outage');
    const statement = db.prepare(query);
    if (statement.columns().length) return statement.all(...bindings) as T[];
    statement.run(...bindings); return [];
  } };
  const ctx = { storage: { sql, transactionSync<T>(fn: () => T): T {
    db.exec('BEGIN');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  } } };
  const env = { SEA_ROOMS: { idFromName: (name: string) => name, get: (id: unknown) => ({ fetch: async (request: Request) => {
    assert.equal(id, ROOM);
    assert.equal(request.headers.get('x-sea-operator-id'), ACTOR, 'only the verified actor may reach the room');
    assert.equal(request.headers.has('cookie'), false);
    forwards++;
    if (roomHandler) return roomHandler(request);
    if (roomMode === 'throw-before') throw new Error('simulated transport outage');
    if (roomMode === 'http-failure') return Response.json({ error: 'temporarily_unavailable', privateLetter: 'DO NOT EXPOSE' }, { status: 503 });
    if (new URL(request.url).pathname === '/operator/summary') return Response.json({ connections: 1, limit: 24, lockedUntil: null, players: [{ id: TARGET, nickname: 'Traveller', gender: 'male', color: 'cream', badge: 'wave', x: 0, z: 5, rotation: 0, moving: false, token: 'DO NOT EXPOSE' }], restrictions: [], privateLetters: ['DO NOT EXPOSE'] });
    assert.equal(new URL(request.url).pathname, '/operator/action');
    const body = await request.json();
    assert.equal(Object.hasOwn(body, 'roomId'), false);
    assert.equal(Object.hasOwn(body, 'reportId'), false);
    assert.equal(Object.hasOwn(body, 'operatorId'), false);
    let receipt = receipts.get(body.actionId);
    if (!receipt) {
      effects++;
      receipt = { actionId: body.actionId, kind: body.kind, ...(body.targetId ? { targetId: body.targetId } : {}), expiresAt: ['restrict', 'lock'].includes(body.kind) ? Date.now() + body.durationMinutes * 60000 : null, appliedAt: Date.now() };
      receipts.set(body.actionId, receipt);
    }
    if (roomMode === 'throw-after') { roomMode = 'ok'; throw new Error('room applied, reply lost'); }
    if (roomMode === 'bad-receipt') return Response.json({ ...receipt, actionId: uuid(999) });
    return Response.json({ ...receipt, privateLetter: 'DO NOT EXPOSE' });
  } }) } };
  let registry = new SeaOperations(ctx, env);
  const call = (path: string, method = 'GET', body?: unknown, headers: Record<string, string> = { 'x-sea-operator-id': ACTOR }) => registry.fetch(new Request(`https://sea-operations.internal${path}`, {
    method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
    ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
  }));
  const ingest = (value: unknown = report()) => call('/ingest/report', 'POST', value, { 'x-sea-source': 'room-gateway' });
  return { db, call, ingest, close: () => db.close(), reload: () => { registry = new SeaOperations(ctx, env); }, failAudit: (value: boolean) => { failAudit = value; }, roomMode: (value: string) => { roomMode = value; }, effects: () => effects, forwards: () => forwards };
}

test('registry fails closed without its trusted actor or ingest source and rejects unknown routes', async t => {
  const f = fixture(); t.after(f.close);
  for (const headers of [{}, { 'x-sea-operator-id': 'A'.repeat(64) }, { 'x-sea-source': 'room-gateway' }] as Record<string, string>[]) {
    assert.equal((await f.call('/overview', 'GET', undefined, headers)).status, 403);
    assert.equal((await f.call('/actions', 'POST', action(), headers)).status, 403);
  }
  assert.equal((await f.call('/ingest/report', 'POST', report())).status, 403);
  assert.equal((await f.call('/unknown')).status, 404);
  assert.equal((await f.call('/reports', 'DELETE')).status, 404);
  assert.equal(f.forwards(), 0);
});

test('canonical report ingestion deduplicates and exposes only public report fields after reload', async t => {
  const f = fixture(); t.after(f.close);
  const value = report();
  assert.deepEqual(await (await f.ingest(value)).json(), { reportId: uuid(1), status: 'received' });
  assert.equal((await f.ingest(value)).status, 200);
  assert.equal((await f.ingest({ ...value, reason: 'other' })).status, 409);
  f.reload();
  const inbox = await (await f.call('/reports?status=pending')).json();
  assert.deepEqual(inbox, { reports: [{ id: uuid(1), roomId: ROOM, targetId: TARGET, targetNickname: 'Traveller', reason: 'spam', status: 'pending', createdAt: value.createdAt, updatedAt: value.createdAt }], nextCursor: null });
  assert.equal(JSON.stringify(inbox).includes(REPORTER), false);
  assert.deepEqual(await (await f.call('/rooms')).json(), { rooms: [{ roomId: ROOM, reportCount: 1, lastReportedAt: value.createdAt }], nextCursor: null });
  const overview = await (await f.call('/overview')).json();
  assert.deepEqual(overview.counts, { pending: 1, reviewing: 0, resolved: 0, rooms: 1 });
  assert.deepEqual(overview.failures, []);
  const tables = f.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row => row.name);
  assert.equal(tables.some(name => /guest|profile|boat|recovery|letter/i.test(String(name))), false);
});

test('reports reject unknown or private metadata, malformed JSON, oversized streams and invalid canonical fields', async t => {
  const f = fixture(); t.after(f.close);
  for (const extra of [{ reason: ['spam'] }, { operatorId: ACTOR }, { text: 'private' }, { token: 'secret' }, { createdAt: Date.now() + 60000 }, { createdAt: Date.now() - 31 * 86400000 }, { createdAt: 1.5 }, { reporterId: 'invalid' }, { targetId: 'D'.repeat(64) }, { targetNickname: 'x'.repeat(17) }, { targetNickname: 'x\n' }, { reason: 'danger' }, { roomId: 'not-uuid' }]) assert.equal((await f.ingest(report(1, extra))).status, 400, JSON.stringify(extra));
  for (const raw of ['{', '[]', 'null']) assert.equal((await f.ingest(raw)).status, 400);
  assert.equal((await f.ingest(JSON.stringify({ padding: 'x'.repeat(3000) }))).status, 413);
  assert.equal((await f.call('/ingest/report', 'POST', report(), { 'x-sea-source': 'room-gateway', 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await f.call('/reports?status=unknown')).status, 400);
  assert.equal((await f.call('/reports?cursor=broken')).status, 400);
  assert.equal((await f.call('/reports?limit=5000')).status, 400);
  assert.deepEqual((await (await f.call('/reports')).json()).reports, []);
});

test('report pages are bounded and keyset cursors do not skip equal timestamps', async t => {
  const f = fixture(); t.after(f.close);
  const createdAt = Date.now();
  for (let n = 1; n <= 54; n++) assert.equal((await f.ingest(report(n, { createdAt }))).status, 200);
  const first = await (await f.call('/reports')).json();
  assert.equal(first.reports.length, 50); assert.equal(typeof first.nextCursor, 'string');
  const second = await (await f.call(`/reports?cursor=${encodeURIComponent(first.nextCursor)}`)).json();
  assert.equal(second.reports.length, 4); assert.equal(second.nextCursor, null);
  assert.equal(new Set([...first.reports, ...second.reports].map((item: { id: string }) => item.id)).size, 54);
});

test('report status and audit receipts commit atomically, preserve actor, and reject reopening or reused action IDs', async t => {
  const f = fixture(); t.after(f.close);
  await f.ingest();
  const body = { actionId: uuid(10), status: 'reviewing' };
  f.failAudit(true);
  assert.equal((await f.call(`/reports/${uuid(1)}`, 'PATCH', body)).status, 503);
  assert.equal((await (await f.call('/reports')).json()).reports[0].status, 'pending');
  f.failAudit(false);
  assert.equal((await f.call(`/reports/${uuid(1)}`, 'PATCH', body)).status, 200);
  f.reload();
  assert.equal((await f.call(`/reports/${uuid(1)}`, 'PATCH', body)).status, 200);
  assert.equal((await f.call(`/reports/${uuid(1)}`, 'PATCH', { ...body, status: 'resolved' })).status, 409);
  assert.equal((await f.call(`/reports/${uuid(1)}`, 'PATCH', body, { 'x-sea-operator-id': OTHER_ACTOR })).status, 409);
  const entries = (await (await f.call('/audit')).json()).entries;
  assert.equal(entries.length, 1); assert.equal(entries[0].operatorId, ACTOR); assert.equal(entries[0].reportId, uuid(1)); assert.equal(entries[0].action, 'report-reviewing');
  assert.equal((await f.call(`/reports/${uuid(1)}`, 'PATCH', { actionId: uuid(11), status: 'resolved' })).status, 200);
  assert.equal((await f.call(`/reports/${uuid(1)}`, 'PATCH', { actionId: uuid(12), status: 'reviewing' })).status, 409);
  assert.equal((await f.call(`/reports/${uuid(1)}`, 'PATCH', { actionId: uuid(13), status: 'dismissed', operatorId: OTHER_ACTOR })).status, 400);
  assert.equal((await f.call(`/reports/${uuid(1)}`, 'PATCH', { actionId: uuid(14), status: ['resolved'] })).status, 400);
});

test('room action retries survive room reply loss and audit rollback without duplicate effects or audits', async t => {
  const f = fixture(); t.after(f.close);
  await f.ingest();
  const body = action(100, { reportId: uuid(1) });
  f.roomMode('throw-after');
  assert.equal((await f.call('/actions', 'POST', body)).status, 503);
  assert.equal(f.effects(), 1);
  assert.equal((await (await f.call('/audit')).json()).entries.length, 0);
  f.reload(); f.failAudit(true);
  assert.equal((await f.call('/actions', 'POST', body)).status, 503);
  assert.equal(f.effects(), 1);
  assert.equal((await (await f.call('/audit')).json()).entries.length, 0);
  f.failAudit(false);
  const result = await (await f.call('/actions', 'POST', body)).json();
  assert.equal(result.actionId, uuid(100)); assert.equal(result.targetId, TARGET); assert.equal(Object.hasOwn(result, 'privateLetter'), false);
  const forwarded = f.forwards();
  assert.deepEqual(await (await f.call('/actions', 'POST', body)).json(), result);
  assert.equal(f.forwards(), forwarded, 'completed receipts must not forward again');
  assert.equal((await f.call('/actions', 'POST', { ...body, durationMinutes: 60 })).status, 409);
  const audit = (await (await f.call('/audit')).json()).entries;
  assert.equal(audit.length, 1); assert.equal(audit[0].operatorId, ACTOR); assert.equal(audit[0].reportId, uuid(1)); assert.equal(audit[0].result, 'applied');
  assert.equal((await (await f.call('/reports')).json()).reports[0].status, 'pending', 'restriction must not silently resolve a report');
});

test('failed or malformed room confirmations remain pending and cannot produce success audits', async t => {
  const f = fixture(); t.after(f.close);
  for (const [n, mode] of [[201, 'throw-before'], [202, 'http-failure'], [203, 'bad-receipt']] as const) {
    f.roomMode(mode);
    const response = await f.call('/actions', 'POST', action(n));
    assert.equal(response.status, 503); assert.equal((await response.text()).includes('DO NOT EXPOSE'), false);
  }
  assert.equal((await (await f.call('/audit')).json()).entries.length, 0);
  f.roomMode('ok');
  assert.equal((await f.call('/actions', 'POST', action(203))).status, 200);
  assert.equal((await (await f.call('/audit')).json()).entries.length, 1);
});

test('action validation rejects forged metadata and invalid combinations before touching rooms', async t => {
  const f = fixture(); t.after(f.close);
  for (const extra of [{ kind: ['restrict'] }, { reason: ['spam'] }, { operatorId: OTHER_ACTOR }, { userId: TARGET }, { text: 'private' }, { kind: 'ban' }, { targetId: undefined }, { durationMinutes: undefined }, { durationMinutes: 5 }, { reason: 'arbitrary' }, { reportId: uuid(99) }, { kind: 'lock' }, { kind: 'release', durationMinutes: 15 }, { roomId: OTHER_ROOM, reportId: uuid(1) }]) assert.equal((await f.call('/actions', 'POST', action(1, extra))).status, Object.hasOwn(extra, 'reportId') ? 404 : 400, JSON.stringify(extra));
  assert.equal(f.forwards(), 0);
  assert.equal((await f.call('/actions', 'POST', action(2, { kind: 'lock', targetId: undefined }))).status, 200);
  assert.equal((await f.call('/actions', 'POST', action(3, { kind: 'unlock', targetId: undefined, durationMinutes: undefined, reason: 'review-complete' }))).status, 200);
  assert.equal((await f.call('/actions', 'POST', action(4, { kind: 'release', durationMinutes: undefined, reason: 'review-complete' }))).status, 200);
});

test('known-room summaries are actor-forwarded and explicitly exclude all extra fields', async t => {
  const f = fixture(); t.after(f.close);
  assert.equal((await f.call(`/rooms/${ROOM}`)).status, 404); assert.equal(f.forwards(), 0);
  await f.ingest();
  const response = await f.call(`/rooms/${ROOM}`);
  assert.equal(response.status, 200);
  const summary = await response.json();
  assert.equal(summary.roomId, ROOM); assert.equal(summary.connections, 1); assert.equal(summary.players[0].id, TARGET);
  assert.equal(Object.hasOwn(summary, 'privateLetters'), false); assert.equal(Object.hasOwn(summary.players[0], 'token'), false);
  assert.equal((await f.call('/rooms/not-a-uuid')).status, 404);
});

test('failure telemetry aggregates bounded hourly counters and indexes only observed rooms', async t => {
  const f = fixture(); t.after(f.close);
  const send = (body: unknown, headers: Record<string, string> = { 'x-sea-source': 'room-gateway' }) => f.call('/ingest/failure', 'POST', body, headers);
  for (const body of [{ category: 'connection', status: 500, roomId: ROOM }, { category: 'connection', status: 503, roomId: ROOM }, { category: 'boat-save', status: 502 }, { category: 'recovery', status: 599 }]) assert.equal((await send(body)).status, 200);
  for (const body of [{ category: ['connection'], status: 500 }, { category: 'connection', status: 499 }, { category: 'other', status: 500 }, { category: 'connection', status: 500, ip: 'private' }, { category: 'recovery', status: 500, roomId: 'bad' }]) assert.equal((await send(body)).status, 400);
  assert.equal((await send({ category: 'connection', status: 500 }, {})).status, 403);
  const overview = await (await f.call('/overview')).json();
  assert.equal(overview.counts.rooms, 1);
  assert.deepEqual(overview.failures.map((item: { category: string; count: number }) => ({ category: item.category, count: item.count })), [{ category: 'boat-save', count: 1 }, { category: 'connection', count: 2 }, { category: 'recovery', count: 1 }]);
  assert.equal(overview.failures.every((item: { lastAt: number }) => Number.isSafeInteger(item.lastAt)), true);
  assert.equal((await (await f.call('/rooms')).json()).rooms[0].reportCount, 0);
});

test('reports reject new entries at capacity while preserving existing dedupe and prune only expired operations metadata', async t => {
  const f = fixture(); t.after(f.close);
  const createdAt = Date.now(), value = report(1, { createdAt });
  await f.ingest(value);
  const insert = f.db.prepare('INSERT INTO sea_ops_reports(id,roomId,reporterId,targetId,targetNickname,reason,status,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?)');
  f.db.exec('BEGIN');
  for (let n = 2; n <= 10000; n++) insert.run(uuid(n), ROOM, REPORTER, TARGET, 'Traveller', 'spam', 'pending', createdAt, createdAt);
  f.db.exec('COMMIT');
  assert.equal((await f.ingest(report(10001))).status, 429);
  assert.equal((await f.ingest(value)).status, 200);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM sea_ops_reports').get()?.count, 10000);
  f.db.prepare('UPDATE sea_ops_reports SET createdAt=? WHERE id=?').run(createdAt - 31 * 86400000, uuid(2));
  assert.equal((await f.ingest(report(10001))).status, 200);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM sea_ops_reports').get()?.count, 10000);
  assert.equal(f.db.prepare('SELECT id FROM sea_ops_reports WHERE id=?').get(uuid(2)), undefined);
});

test('expired hourly failure buckets stop contributing to incident counts', async t => {
  const f = fixture(); t.after(f.close);
  const now = Date.now(), hour = Math.floor(now / 3600000);
  f.db.prepare('INSERT INTO sea_ops_failures(hour,category,count,lastAt) VALUES(?,?,?,?)').run(hour - 168, 'connection', 100, now - 168 * 3600000);
  await f.call('/ingest/failure', 'POST', { category: 'connection', status: 503 }, { 'x-sea-source': 'room-gateway' });
  const failures = (await (await f.call('/overview')).json()).failures;
  assert.equal(failures.length, 1); assert.equal(failures[0].count, 1);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM sea_ops_failures').get()?.count, 1);
});

test('a long-pending action starts receipt retention when its audit finally commits', async t => {
  const f = fixture(); t.after(f.close);
  const originalNow = Date.now, now = originalNow(), body = action(700);
  try {
    Date.now = () => now;
    f.roomMode('throw-after');
    assert.equal((await f.call('/actions', 'POST', body)).status, 503);
    Date.now = () => now + 91 * 86400000;
    assert.equal((await f.call('/actions', 'POST', body)).status, 200);
    const forwards = f.forwards();
    assert.equal((await (await f.call('/audit')).json()).entries.length, 1);
    assert.equal((await f.call('/actions', 'POST', body)).status, 200);
    assert.equal(f.forwards(), forwards, 'a newly completed receipt must not expire with its old pending timestamp');
    assert.equal((await (await f.call('/overview')).json()).counts.rooms, 1);
  } finally { Date.now = originalNow; }
});

test('concurrent identical action requests converge to one confirmed receipt and one audit', async t => {
  const f = fixture(); t.after(f.close);
  const [a, b] = await Promise.all([f.call('/actions', 'POST', action(800)), f.call('/actions', 'POST', action(800))]);
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  assert.deepEqual(await a.json(), await b.json());
  assert.equal(f.effects(), 1);
  assert.equal((await (await f.call('/audit')).json()).entries.length, 1);
});

test('unexpired completed receipts stay idempotent at capacity while new actions fail before forwarding', async t => {
  const f = fixture(); t.after(f.close);
  const first = action(100), createdAt = Date.now();
  assert.equal((await f.call('/actions', 'POST', first)).status, 200);
  const insertOp = f.db.prepare('INSERT INTO sea_ops_operations(id,operatorId,payload,receipt,createdAt) VALUES(?,?,?,?,?)');
  const insertAudit = f.db.prepare('INSERT INTO sea_ops_audit(id,operatorId,action,roomId,targetId,reportId,reason,createdAt,expiresAt,result) VALUES(?,?,?,?,?,?,?,?,?,?)');
  f.db.exec('BEGIN');
  for (let n = 1000; n < 20999; n++) {
    insertOp.run(uuid(n), ACTOR, 'seed', '{}', createdAt + 1000);
    insertAudit.run(uuid(n), ACTOR, 'release', ROOM, TARGET, '', 'review-complete', createdAt + 1000, 0, 'applied');
  }
  f.db.exec('COMMIT');
  const forwards = f.forwards();
  assert.equal((await f.call('/actions', 'POST', first)).status, 200);
  assert.equal((await f.call('/actions', 'POST', action(90000))).status, 503);
  assert.equal(f.forwards(), forwards, 'capacity must be checked before reaching the room');
  assert.equal(f.effects(), 1);
  assert.equal(f.db.prepare('SELECT id FROM sea_ops_audit WHERE id=?').get(first.actionId)?.id, first.actionId);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM sea_ops_audit').get()?.count, 20000);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM sea_ops_operations').get()?.count, 20000);
});

test('a registry full of in-flight operations rejects new actions before forwarding or discarding pending receipts', async t => {
  const f = fixture(); t.after(f.close);
  const insert = f.db.prepare('INSERT INTO sea_ops_operations(id,operatorId,payload,receipt,createdAt) VALUES(?,?,?,?,?)');
  f.db.exec('BEGIN');
  for (let n = 1; n <= 20000; n++) insert.run(uuid(n), ACTOR, 'pending', '', Date.now() - 91 * 86400000);
  f.db.exec('COMMIT');
  assert.equal((await f.call('/actions', 'POST', action(90000))).status, 503);
  assert.equal(f.effects(), 0); assert.equal(f.forwards(), 0);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM sea_ops_operations').get()?.count, 20000);
  assert.equal((await (await f.call('/audit')).json()).entries.length, 0);
});

test('historical reports follow a recovered alias to the canonical room receipt and audit target', async t => {
  const roomDb = new DatabaseSync(':memory:'), canonical = 'e'.repeat(64);
  t.after(() => roomDb.close());
  const room = new SeaRoom({ storage: {
    sql: { exec<T extends Record<string, unknown>>(query: string, ...bindings: (string | number)[]): T[] {
      const statement = roomDb.prepare(query);
      if (statement.columns().length) return statement.all(...bindings) as T[];
      statement.run(...bindings); return [];
    } },
    transactionSync<T>(fn: () => T): T {
      roomDb.exec('BEGIN');
      try { const value = fn(); roomDb.exec('COMMIT'); return value; }
      catch (error) { roomDb.exec('ROLLBACK'); throw error; }
    },
  }, getWebSockets: () => [], acceptWebSocket() {} });
  const f = fixture(request => room.fetch(request)); t.after(f.close);
  roomDb.prepare('INSERT INTO sea_profiles(id,nickname,gender,color,nextNumber,createdAt) VALUES(?,?,?,?,?,?)').run(TARGET, 'Traveller', 'male', 'cream', 1, Date.now());
  roomDb.prepare('INSERT INTO sea_profiles(id,nickname,gender,color,nextNumber,createdAt) VALUES(?,?,?,?,?,?)').run(canonical, 'Restored', 'male', 'cream', 1, Date.now());
  await f.ingest();
  // The report was canonical when accepted. Recovery later retires that ID.
  roomDb.prepare('INSERT INTO sea_identity_aliases(id,ownerId) VALUES(?,?)').run(TARGET, canonical);
  const body = action(810, { reportId: uuid(1) }), response = await f.call('/actions', 'POST', body);
  assert.equal(response.status, 200);
  const receipt = await response.json(); assert.equal(receipt.targetId, canonical);
  const audit = (await (await f.call('/audit')).json()).entries;
  assert.equal(audit.length, 1); assert.equal(audit[0].targetId, canonical); assert.equal(audit[0].reportId, uuid(1));
  const forwards = f.forwards();
  assert.deepEqual(await (await f.call('/actions', 'POST', body)).json(), receipt);
  assert.equal(f.forwards(), forwards);
  assert.equal((await f.call('/actions', 'POST', { ...body, targetId: canonical })).status, 409);
  assert.equal(roomDb.prepare('SELECT targetId FROM sea_moderation_policies WHERE expiresAt>0').get()?.targetId, canonical);
});

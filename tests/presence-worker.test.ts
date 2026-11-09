import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker, { PresenceCounter } from '../worker/index.ts';

function fixture() {
  const db = new DatabaseSync(':memory:');
  let alarm: number | null = null;
  let aborts = 0;
  let failWrites = false;
  const ctx = { storage: {
    transactionSync<T>(callback: () => T): T {
      db.exec('BEGIN');
      try { const result = callback(); db.exec('COMMIT'); return result; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    },
    sql: { exec<T extends Record<string, unknown>>(query: string, ...bindings: (string | number)[]): T[] {
      if (failWrites && /INSERT/i.test(query)) throw new Error('quota');
      const statement = db.prepare(query);
      if (statement.columns().length) return statement.all(...bindings) as T[];
      statement.run(...bindings);
      return [];
    } },
    getAlarm: async () => alarm,
    setAlarm: async (time: number) => { alarm = time; },
  }, abort: () => { aborts++; throw new Error('aborted'); } };
  let counter = new PresenceCounter(ctx);
  const env = { ASSETS: { fetch: async () => new Response('static site') }, PRESENCE: { idFromName: () => 'one', get: () => ({ fetch: (request: Request) => counter.fetch(request) }) } };
  const heartbeat = (cookie?: string) => worker.fetch(new Request('https://osey.app/api/presence', { method: 'POST', headers: { Origin: 'https://osey.app', 'CF-Connecting-IP': '192.0.2.1', ...(cookie ? { Cookie: cookie } : {}) } }), env);
  return { db, ctx, env, heartbeat, reload: () => { counter = new PresenceCounter(ctx); }, alarm: () => counter.alarm(), getAborts: () => aborts, fail: () => { failWrites = true; } };
}
test('actual SQLite-backed handler deduplicates a cookie across reloads and does not disclose identifiers', async () => {
  const f = fixture();
  try {
    const first = await f.heartbeat();
    const cookie = first.headers.get('set-cookie')!;
    assert.match(cookie, /Secure; HttpOnly; SameSite=Strict/);
    assert.match(cookie, /Max-Age=300; Path=\/api\/presence/);
    assert.equal(first.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await first.json(), { available: true, active: 1, windowSeconds: 300 });
    f.reload();
    const again = await f.heartbeat(cookie.split(';')[0]);
    assert.equal(again.headers.get('set-cookie')!.split(';')[0], cookie.split(';')[0]);
    assert.deepEqual(await again.json(), { available: true, active: 1, windowSeconds: 300 });
    assert.deepEqual(await (await f.heartbeat()).json(), { available: true, active: 2, windowSeconds: 300 });
    assert.deepEqual(f.db.prepare('PRAGMA table_info(active_browsers)').all().map(row => row.name), ['token', 'lastSeen']);
  } finally { f.db.close(); }
});
test('an unknown stale cookie at capacity returns503 without aborting established counters', async () => {
  const f = fixture();
  try {
    const insert = f.db.prepare('INSERT INTO active_browsers VALUES (?, ?)');
    for (let n = 0; n < 1000; n++) insert.run(crypto.randomUUID(), Date.now());
    f.reload();
    const response = await f.heartbeat(`osey_presence=${crypto.randomUUID()}`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { available: false });
    assert.equal(f.getAborts(), 0);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM active_browsers').get()!.n, 1000);
  } finally { f.db.close(); }
});
test('storage failure hides presence while static pages remain available and expiry alarm removes records', async () => {
  const f = fixture();
  const originalNow = Date.now;
  try {
    await f.heartbeat();
    Date.now = () => originalNow() + 300001;
    await f.alarm();
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM active_browsers').get()!.n, 0);
    f.fail();
    const failed = await f.heartbeat();
    assert.equal(failed.status, 503);
    assert.deepEqual(await failed.json(), { available: false });
    assert.equal(f.getAborts(), 1);
    assert.equal(await (await worker.fetch(new Request('https://osey.app/guides'), f.env)).text(), 'static site');
  } finally { Date.now = originalNow; f.db.close(); }
});

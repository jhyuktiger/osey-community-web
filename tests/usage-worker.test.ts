import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker, { PresenceCounter } from '../worker/index.ts';

function fixture() {
  const db = new DatabaseSync(':memory:');
  let failWrites = false;
  let forwarded: Request | undefined;
  let scheduled: number | null = null;
  const ctx = { storage: {
    sql: { exec<T extends Record<string, unknown>>(query: string, ...bindings: (string | number)[]): T[] {
      if (failWrites && /INSERT INTO usage_daily/i.test(query)) throw new Error('quota');
      const statement = db.prepare(query);
      if (statement.columns().length) return statement.all(...bindings) as T[];
      statement.run(...bindings); return [];
    } },
    transactionSync<T>(callback: () => T): T {
      db.exec('BEGIN');
      try { const result = callback(); db.exec('COMMIT'); return result; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    },
    getAlarm: async () => scheduled,
    setAlarm: async (time: number) => { scheduled = time; },
  }, abort: (): never => { throw new Error('aborted'); } };
  let counter = new PresenceCounter(ctx);
  const env = { ASSETS: { fetch: async () => new Response('static site') }, PRESENCE: {
    idFromName: (name: string) => { assert.equal(name, 'osey-active-browsers-v1'); return 'existing'; },
    get: () => ({ fetch: (request: Request) => { forwarded = request.clone(); return counter.fetch(request); } }),
  } };
  const post = (body: unknown = { event: 'page_view', target: '/', locale: 'ko' }, headers = {}, suffix = '') => worker.fetch(new Request(`https://osey.app/api/usage${suffix}`, {
    method: 'POST', headers: { Origin: 'https://osey.app', 'CF-Connecting-IP': '192.0.2.1', 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body),
  }), env);
  return { db, env, post, scheduled: () => scheduled, forwarded: () => forwarded, reload: () => { counter = new PresenceCounter(ctx); }, alarm: () => counter.alarm(), fail: () => { failWrites = true; } };
}

test('usage records accepted fixed events in real SQLite across object restarts without exposing counts or identity', async () => {
  const f = fixture();
  try {
    const response = await f.post(undefined, { Cookie: 'secret=value', Referer: 'https://osey.app/search?q=private', 'CF-Connecting-IP': '192.0.2.1' });
    assert.equal(response.status, 204);
    assert.equal(await response.text(), '');
    assert.equal(response.headers.get('set-cookie'), null);
    assert.equal(response.headers.get('access-control-allow-origin'), null);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const internal = f.forwarded()!;
    assert.deepEqual([...internal.headers.keys()], ['content-type', 'x-osey-client-key']);
    assert.match(internal.headers.get('x-osey-client-key')!, /^\d+:[a-f0-9]{64}$/);
    assert.deepEqual(await internal.json(), { event: 'page_view', target: '/', locale: 'ko' });
    f.reload();
    assert.equal((await f.post()).status, 204);
    assert.deepEqual({ ...f.db.prepare('SELECT event, target, locale, count FROM usage_counts').get() }, { event: 'page_view', target: '/', locale: 'ko', count: 2 });
    assert.equal(f.db.prepare('SELECT accepted FROM usage_daily').get()!.accepted, 2);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM active_browsers').get()!.n, 0);
  } finally { f.db.close(); }
});

test('usage rejects arbitrary payloads, cross-site requests, oversized streaming bodies and public stats reads', async () => {
  const f = fixture();
  try {
    for (const body of [null, [], {}, { event: 'watched', target: '01', locale: 'ko' }, { event: 'page_view', target: '/search?q=private', locale: 'ko' }, { event: 'page_view', target: '/', locale: 'fr' }, { event: 'page_view', target: '/', locale: 'ko', email: 'private@example.test' }, '{bad']) {
      assert.equal((await f.post(body)).status, 400);
    }
    assert.equal((await f.post(undefined, { Origin: 'https://elsewhere.test' })).status, 403);
    assert.equal((await f.post(undefined, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    assert.equal((await f.post(undefined, {}, '?private=query')).status, 400);
    assert.equal((await f.post(undefined, { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal((await f.post('x'.repeat(257))).status, 413);
    const streamed = new Request('https://osey.app/api/usage', { method: 'POST', headers: { Origin: 'https://osey.app', 'Content-Type': 'application/json' }, body: new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(257)); controller.close(); } }), duplex: 'half' } as RequestInit);
    assert.equal((await worker.fetch(streamed, f.env)).status, 413);
    assert.equal((await worker.fetch(new Request('https://osey.app/api/usage'), f.env)).status, 405);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM usage_counts').get()!.n, 0);
  } finally { f.db.close(); }
});

test('DNT and GPC discard usage before invoking storage; quota failure rolls back counters and leaves pages usable', async () => {
  const f = fixture();
  try {
    for (const headers of [{ DNT: '1' }, { 'Sec-GPC': '1' }]) assert.equal((await f.post(undefined, headers)).status, 204);
    assert.equal(f.forwarded(), undefined);
    f.fail();
    assert.equal((await f.post()).status, 503);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM usage_counts').get()!.n, 0);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM usage_daily').get()!.n, 0);
    assert.equal(await (await worker.fetch(new Request('https://osey.app/guides'), f.env)).text(), 'static site');
  } finally { f.db.close(); }
});

test('daily global usage cap survives restarts and retention keeps only 90 UTC days', async () => {
  const f = fixture();
  const originalNow = Date.now;
  try {
    Date.now = () => Date.UTC(2026, 9, 22, 23, 59);
    await f.post();
    f.db.prepare('UPDATE usage_daily SET accepted = 9999, capped = 0').run();
    await f.post();
    f.reload();
    await f.post();
    assert.deepEqual({ ...f.db.prepare('SELECT accepted, capped FROM usage_daily').get() }, { accepted: 10000, capped: 1 });
    assert.equal(f.db.prepare('SELECT count FROM usage_counts').get()!.count, 2);
    f.db.prepare('INSERT INTO usage_daily VALUES (?, ?, ?)').run('2026-07-24', 1, 0);
    f.db.prepare('INSERT INTO usage_counts VALUES (?, ?, ?, ?, ?)').run('2026-07-24', 'page_view', '/', 'ko', 1);
    Date.now = () => Date.UTC(2026, 9, 23);
    await f.post({ event: 'read_mark', target: '05', locale: 'ja' });
    assert.deepEqual(f.db.prepare('SELECT day FROM usage_daily ORDER BY day').all().map(row => row.day), ['2026-10-22', '2026-10-23']);
    assert.equal(f.db.prepare("SELECT accepted FROM usage_daily WHERE day = '2026-10-23'").get()!.accepted, 1);
    Date.now = () => Date.UTC(2027, 0, 21);
    await f.alarm();
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM usage_counts').get()!.n, 0, 'retention also expires data without a later visitor');
  } finally { Date.now = originalNow; f.db.close(); }
});

test('usage cleanup scheduled first never delays the five-minute presence expiry', async () => {
  const f = fixture();
  const originalNow = Date.now;
  try {
    const now = Date.UTC(2026, 9, 22, 12);
    Date.now = () => now;
    await f.post();
    assert.equal(f.scheduled(), now + 300_000, 'temporary guard cleanup is earlier than daily aggregate cleanup');
    await worker.fetch(new Request('https://osey.app/api/presence', { method: 'POST', headers: { Origin: 'https://osey.app', 'CF-Connecting-IP': '192.0.2.1' } }), f.env);
    assert.equal(f.scheduled(), now + 300_000);
    Date.now = () => now + 300_001;
    await f.alarm();
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM active_browsers').get()!.n, 0);
    assert.equal(f.scheduled(), Date.UTC(2026, 9, 23));
  } finally { Date.now = originalNow; f.db.close(); }
});


test('actual playback events use the existing private aggregate and DNT/GPC exclusions', async () => {
  const f = fixture();
  try {
    for (const event of ['video_start', 'video_complete']) {
      const payload = { event, target: 'lgdE_U85d4I', locale: 'en' };
      const previousForward = f.forwarded();
      assert.equal((await f.post(payload, { DNT: '1' })).status, 204);
      assert.equal((await f.post(payload, { 'Sec-GPC': '1' })).status, 204);
      assert.equal(f.forwarded(), previousForward);
      assert.equal((await f.post(payload)).status, 204);
      assert.equal((await f.post({ ...payload, target: 'private' })).status, 400);
    }
    assert.deepEqual(f.db.prepare('SELECT event, target, locale, count FROM usage_counts ORDER BY event').all().map(row => ({ ...row })), [
      { event: 'video_complete', target: 'lgdE_U85d4I', locale: 'en', count: 1 },
      { event: 'video_start', target: 'lgdE_U85d4I', locale: 'en', count: 1 },
    ]);
  } finally { f.db.close(); }
});

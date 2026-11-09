import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker, { PresenceCounter } from '../worker/index.ts';

// All requests stay inside this fixture. Only the SQLite/alarm boundary is replaced.
function fixture() {
  const db = new DatabaseSync(':memory:');
  let alarm: number | null = null;
  let forwarded: Request | undefined;
  const ctx = { storage: {
    sql: { exec<T extends Record<string, unknown>>(query: string, ...bindings: (string | number)[]): T[] {
      const statement = db.prepare(query);
      if (statement.columns().length) return statement.all(...bindings) as T[];
      statement.run(...bindings); return [];
    } },
    transactionSync<T>(callback: () => T): T {
      db.exec('BEGIN');
      try { const result = callback(); db.exec('COMMIT'); return result; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    },
    getAlarm: async () => alarm,
    setAlarm: async (time: number) => { alarm = time; },
  }, abort: (): never => { throw new Error('aborted'); } };
  let counter = new PresenceCounter(ctx);
  const env = { ASSETS: { fetch: async () => new Response('static site') }, PRESENCE: {
    idFromName: () => 'existing', get: () => ({ fetch: (request: Request) => { forwarded = request.clone(); return counter.fetch(request); } }),
  } };
  const send = (endpoint: string, ip: string | null, cookie?: string, extra: Record<string, string> = {}, value: unknown = { event: 'page_view', target: '/', locale: 'ko' }) => worker.fetch(new Request(`https://osey.app/api/${endpoint}`, {
    method: 'POST', headers: { Origin: 'https://osey.app', ...(ip ? { 'CF-Connecting-IP': ip } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(endpoint === 'usage' ? { 'Content-Type': 'application/json' } : {}), ...extra },
    ...(endpoint === 'usage' ? { body: JSON.stringify(value) } : {}),
  }), env);
  return { db, env, send, forwarded: () => forwarded, reload: () => { counter = new PresenceCounter(ctx); }, alarm: () => counter.alarm() };
}

// Removing the per-network guard must fail before either existing global cap is reached.
test('a repeated usage sender receives 429 before the daily cap while another sender records normally', async () => {
  const f = fixture();
  const previous = Date.now;
  Date.now = () => Date.UTC(2026, 10, 9, 0, 0, 10);
  try {
    for (let n = 0; n < 600; n++) assert.equal((await f.send('usage', '192.0.2.10')).status, 204);
    const blocked = await f.send('usage', '192.0.2.10');
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get('Retry-After'), '290');
    assert.equal(blocked.headers.get('Cache-Control'), 'no-store');
    assert.equal((await f.send('usage', '192.0.2.11', undefined, {}, { event: 'video_start', target: 'lgdE_U85d4I', locale: 'en' })).status, 204);
    assert.equal(f.db.prepare('SELECT accepted FROM usage_daily').get()!.accepted, 601);
    assert.equal(f.db.prepare("SELECT count FROM usage_counts WHERE event='video_start'").get()!.count, 1);
    assert.equal(await (await worker.fetch(new Request('https://osey.app/academy'), f.env)).text(), 'static site');
  } finally { Date.now = previous; f.db.close(); }
});

test('new presence tokens are limited independently of existing cookies and other network senders', async () => {
  const f = fixture();
  const previous = Date.now;
  Date.now = () => Date.UTC(2026, 10, 9, 0, 0, 10);
  try {
    let cookie = '';
    for (let n = 0; n < 120; n++) {
      const response = await f.send('presence', '192.0.2.20');
      assert.equal(response.status, 200);
      cookie ||= response.headers.get('Set-Cookie')!.split(';')[0];
    }
    assert.equal((await f.send('presence', '192.0.2.20')).status, 429);
    assert.equal((await f.send('presence', '192.0.2.20', `osey_presence=${crypto.randomUUID()}`)).status, 429, 'unknown cookies cannot skip new-token limiting');
    assert.equal((await f.send('presence', '192.0.2.20', cookie)).status, 200);
    assert.equal((await f.send('presence', '192.0.2.21')).status, 200);
    assert.equal(f.db.prepare('SELECT count(*) AS n FROM active_browsers').get()!.n, 121);
  } finally { Date.now = previous; f.db.close(); }
});

test('request privacy signals exit before client-key hashing or object access and issue no cookie', async () => {
  const f = fixture();
  try {
    const privacyHeaders: Record<string, string>[] = [{ DNT: '1' }, { DNT: 'yes' }, { 'Sec-GPC': '1' }];
    for (const endpoint of ['usage', 'presence']) for (const headers of privacyHeaders) {
      const response = await f.send(endpoint, null, undefined, headers);
      assert.equal(response.status, 204, endpoint + JSON.stringify(headers));
      assert.equal(response.headers.get('Set-Cookie'), null);
      assert.equal(f.forwarded(), undefined);
    }
    assert.equal(f.db.prepare('SELECT count(*) AS n FROM active_browsers').get()!.n, 0);
    assert.equal(f.db.prepare('SELECT count(*) AS n FROM usage_daily').get()!.n, 0);
  } finally { f.db.close(); }
});

test('only a bounded pseudonymous network key reaches the object and never the aggregate schema', async () => {
  const f = fixture();
  try {
    assert.equal((await f.send('usage', '2001:db8::1', undefined, { 'x-osey-client-key': 'forged', 'X-Forwarded-For': '192.0.2.222', 'X-Real-IP': '192.0.2.222' })).status, 204);
    const internal = f.forwarded()!;
    assert.deepEqual([...internal.headers.keys()].sort(), ['content-type', 'x-osey-client-key']);
    assert.match(internal.headers.get('x-osey-client-key')!, /^\d+:[a-f0-9]{64}$/);
    assert.doesNotMatch([...internal.headers.values()].join(' '), /2001:db8|192\.0\.2/);
    assert.deepEqual(f.db.prepare('PRAGMA table_info(usage_counts)').all().map(row => row.name), ['day', 'event', 'target', 'locale', 'count']);
    assert.deepEqual(f.db.prepare('PRAGMA table_info(active_browsers)').all().map(row => row.name), ['token', 'lastSeen']);
  } finally { f.db.close(); }
});

test('known-cookie heartbeat traffic is bounded without silencing another network', async () => {
  const f = fixture();
  const previous = Date.now;
  Date.now = () => Date.UTC(2026, 10, 9, 0, 0, 10);
  try {
    const first = await f.send('presence', '192.0.2.30');
    const cookie = first.headers.get('Set-Cookie')!.split(';')[0];
    for (let n = 1; n < 1200; n++) assert.equal((await f.send('presence', '192.0.2.30', cookie)).status, 200);
    const blocked = await f.send('presence', '192.0.2.30', cookie);
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get('Retry-After'), '290');
    assert.equal((await f.send('presence', '192.0.2.31')).status, 200);
    assert.equal(f.db.prepare('SELECT count(*) AS n FROM active_browsers').get()!.n, 2);
  } finally { Date.now = previous; f.db.close(); }
});

test('missing or invalid edge hints cannot issue tokens or record usage, but an established cookie stays bounded', async () => {
  const f = fixture();
  const previous = Date.now;
  Date.now = () => Date.UTC(2026, 10, 9, 0, 0, 10);
  try {
    for (const hint of [null, 'invalid', '192.0.2.999', '192.0.2.1, 192.0.2.2']) {
      assert.equal((await f.send('usage', hint)).status, 503);
      assert.equal((await f.send('presence', hint)).status, 503);
    }
    const first = await f.send('presence', '192.0.2.40');
    const cookie = first.headers.get('Set-Cookie')!.split(';')[0];
    for (let n = 0; n < 1200; n++) assert.equal((await f.send('presence', null, cookie)).status, 200);
    assert.equal((await f.send('presence', null, cookie)).status, 429);
    assert.equal(f.db.prepare('SELECT count(*) AS n FROM active_browsers').get()!.n, 1);
  } finally { Date.now = previous; f.db.close(); }
});

test('expired guard windows free capacity and an object restart resets only temporary abuse counters', async () => {
  const f = fixture();
  const previous = Date.now;
  let now = Date.UTC(2026, 10, 9, 0, 0, 10);
  Date.now = () => now;
  try {
    for (let n = 0; n < 600; n++) await f.send('usage', '192.0.2.50');
    assert.equal((await f.send('usage', '192.0.2.50')).status, 429);
    now += 290_000;
    await f.alarm();
    assert.equal((await f.send('usage', '192.0.2.50')).status, 204);
    f.reload();
    assert.equal((await f.send('usage', '192.0.2.50')).status, 204);
    assert.equal(f.db.prepare('SELECT accepted FROM usage_daily').get()!.accepted, 602);
  } finally { Date.now = previous; f.db.close(); }
});

test('the guard bounds live keys, retains existing allowances at capacity, and clears stale keys', async () => {
  const { RequestAbuseGuard } = await import('../worker/abuse-core.ts');
  const guard = new RequestAbuseGuard();
  const now = Date.UTC(2026, 10, 9, 0, 0, 10);
  for (let n = 0; n < 4096; n++) assert.equal(guard.take(`network-${n}`, 'usage', now), 0);
  assert.equal(guard.take('overflow', 'usage', now), 290);
  assert.equal(guard.take('network-0', 'usage', now), 0);
  assert.equal(guard.take('network-0', 'presence', now), 0);
  guard.prune(now + 290_000);
  assert.equal(guard.size, 0);
  assert.equal(guard.take('overflow', 'usage', now + 290_000), 0);
});

test('equivalent IPv6 spellings share a rotating edge key and spoofed forwarding headers do not replace it', async () => {
  const { networkClientKey, readNetworkClientKey } = await import('../worker/abuse-core.ts');
  const now = Date.UTC(2026, 10, 9, 0, 0, 10);
  const make = (value: string, forwarded = '') => new Request('https://osey.app/api/usage', { headers: { 'CF-Connecting-IP': value, 'X-Forwarded-For': forwarded, 'X-Real-IP': forwarded } });
  const first = await networkClientKey(make('2001:db8::1'), now);
  assert.equal(first, await networkClientKey(make('2001:0DB8:0:0:0:0:0:1', '192.0.2.2'), now));
  assert.notEqual(first, await networkClientKey(make('2001:db8::2'), now));
  const boundary = now + 290_000;
  assert.notEqual(first, await networkClientKey(make('2001:db8::1'), boundary));
  const delayed = new Request('https://presence.internal/usage', { headers: { 'x-osey-client-key': first! } });
  assert.equal(readNetworkClientKey(delayed, boundary), first, 'a digest in flight across a boundary remains usable');
  assert.equal(readNetworkClientKey(delayed, boundary + 300_000), null, 'older client keys cannot create persistent state');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { SeaEvening } from '../worker/sea-evening.ts';
import { SeaError, seaFailure, type SeaPlayer } from '../worker/sea-core.ts';
import { eveningSchedule, EVENING_LOOKOUT, isAtEveningLookout, type EveningState } from '../public/sea/evening-event.js';
import { isStandable, PLAYER_CLEARANCE } from '../public/sea/harbor-layout.js';

const start = Date.parse('2026-11-11T10:00:00Z'); // 19:00 KST
const end = Date.parse('2026-11-11T16:00:00Z'); // 01:00 KST the following day
const day = 86_400_000;

test('the Korean evening schedule owns the whole after-midnight window and rotates the next evening', () => {
  assert.equal(eveningSchedule(start - 1).active, null);
  assert.equal(eveningSchedule(start - 1).next.startsAt, start);
  const evening = eveningSchedule(start).active!;
  assert.deepEqual({ date: evening.date, startsAt: evening.startsAt, endsAt: evening.endsAt },
    { date: '2026-11-11', startsAt: start, endsAt: end });
  assert.deepEqual(eveningSchedule(end - 1).active, evening);
  assert.equal(eveningSchedule(end).active, null);
  assert.equal(eveningSchedule(end).next.startsAt, start + day);
  assert.equal(new Set([start, start + day, start + 2 * day].map(now => eveningSchedule(now).active?.variant)).size, 3);
});

test('two guests can stand at the lookout with their full clearance on dry land', () => {
  const positions = [-.8, .8].map(dx => ({ x: EVENING_LOOKOUT.x + dx, z: EVENING_LOOKOUT.z }));
  for (const point of positions) {
    assert.ok(isAtEveningLookout(point));
    assert.ok(isStandable(point.x, point.z));
  }
  assert.ok(positions[1].x - positions[0].x > PLAYER_CLEARANCE);
  assert.equal(isAtEveningLookout({ x: EVENING_LOOKOUT.x, z: -.2 }), false);
});

function fixture() {
  const db = new DatabaseSync(':memory:');
  const live = new Map<string, SeaPlayer>();
  const aliases = new Map<string, string>([['other-tab', 'a']]);
  const restricted = new Set<string>();
  const events = new Map<string, EveningState>();
  const storage = {
    sql: { exec<T extends Record<string, unknown>>(sql: string, ...values: (string | number)[]): Iterable<T> {
      const query = db.prepare(sql);
      if (sql.startsWith('SELECT')) return query.all(...values) as T[];
      query.run(...values);
      return [];
    } },
    transactionSync<T>(run: () => T): T {
      db.exec('BEGIN');
      try {
        const value = run();
        db.exec('COMMIT');
        return value;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const create = () => new SeaEvening(storage, {
    canonicalId: id => aliases.get(id) || id,
    livePlayer: id => live.get(id),
    assertWritable(id) { if (restricted.has(id)) throw new SeaError(403, 'temporarily_restricted'); },
    notify: (id, event) => events.set(id, JSON.parse(JSON.stringify(event.evening))),
  });
  let room = create();
  function enter(id: string, dx = 0, z = EVENING_LOOKOUT.z) {
    live.set(id, { id, nickname: id, gender: 'male', badge: 'shell', color: 'cream', x: EVENING_LOOKOUT.x + dx, z, rotation: Math.PI, moving: false });
  }
  async function call(id: string, body?: Record<string, unknown>) {
    const request = new Request('https://sea.internal/evening', body ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    } : undefined);
    let response;
    try { response = await room.handle(request, id); }
    catch (error) { if (!(error instanceof SeaError)) throw error; response = seaFailure(error.status, error.message); }
    return { status: response.status, data: await response.json() as { evening: EveningState; error?: string } };
  }
  return { db, live, events, restricted, enter, call, reload: () => { room = create(); } };
}

test('only two nearby canonical guests who opt in share one private postcard, recoverable after closing time', async () => {
  const f = fixture(), originalNow = Date.now;
  let now = start - 1;
  Date.now = () => now;
  try {
    f.enter('a', -.8);
    f.enter('b', .8);
    const join = { action: 'join' };
    assert.equal((await f.call('a', join)).data.error, 'evening_closed');
    assert.equal((await f.call('a', { ...join, now: start })).data.error, 'invalid_evening_action');
    now = start;
    assert.equal((await f.call('b', { ...join, x: EVENING_LOOKOUT.x })).data.error, 'invalid_evening_action');
    assert.equal((await f.call('c', join)).data.error, 'evening_live_required');
    f.enter('b', .8, -.2);
    assert.equal((await f.call('b', join)).data.error, 'evening_distance');
    const waiting = (await f.call('a', join)).data.evening;
    assert.ok(waiting.waitingUntil! > now);
    assert.deepEqual(waiting.memories, []);
    assert.deepEqual((await f.call('other-tab', join)).data.evening, waiting);
    f.reload();
    f.enter('b', .8);
    now += 1000;
    const pair = (await f.call('b', join)).data.evening;
    assert.equal(pair.waitingUntil, null);
    assert.equal(pair.memories.length, 1);
    assert.equal(pair.memories[0].date, '2026-11-11');
    assert.equal(pair.memories[0].createdAt, now);
    assert.deepEqual(f.events.get('a')?.memories, pair.memories);
    assert.deepEqual(f.events.get('b')?.memories, pair.memories);
    assert.deepEqual((await f.call('b', join)).data.evening.memories, pair.memories);
    assert.deepEqual((await f.call('c')).data.evening.memories, []);
    now = end;
    f.live.clear();
    f.reload();
    assert.deepEqual((await f.call('other-tab')).data.evening.memories, pair.memories);
    assert.deepEqual((await f.call('b')).data.evening.memories, pair.memories);
  } finally {
    Date.now = originalNow;
    f.db.close();
  }
});

test('an expired, canceled, moderated or absent offer cannot save a memory for the next guest', async () => {
  const f = fixture(), originalNow = Date.now;
  let now = start;
  Date.now = () => now;
  try {
    f.enter('a', -.8);
    f.enter('b', .8);
    const join = { action: 'join' };
    now = (await f.call('a', join)).data.evening.waitingUntil!;
    assert.deepEqual((await f.call('b', join)).data.evening.memories, []);
    await f.call('b', { action: 'leave' });
    assert.deepEqual((await f.call('a', join)).data.evening.memories, []);
    f.restricted.add('a');
    assert.deepEqual((await f.call('b', join)).data.evening.memories, []);
    f.restricted.clear();
    f.live.delete('b');
    assert.deepEqual((await f.call('a', join)).data.evening.memories, []);
  } finally {
    Date.now = originalNow;
    f.db.close();
  }
});

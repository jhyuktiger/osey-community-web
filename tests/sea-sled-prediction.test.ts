import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error The plain browser module is exercised directly.
import { createSledPrediction } from '../public/sea/sled-prediction.js';
import { sampleSledRace, SLED_COURSE_REVISION, type SledRace } from '../public/sea/sled-race.js';

function fixture() {
  let time = 5000, timerId = 0;
  const controlId = '33333333-3333-4333-8333-333333333333';
  const timers = new Map<number, { run: () => void; at: number }>();
  const views: { race: SledRace; elapsed: number; provisional: boolean; reconcile: boolean }[] = [];
  const prediction = createSledPrediction({ controlId,
    now: () => time,
    schedule(run: () => void, delay: number) { timers.set(++timerId, { run, at: time + delay }); return timerId; },
    cancel: (id: number) => timers.delete(id),
    onRace: (race: SledRace, elapsed: number, provisional: boolean, reconcile: boolean) => views.push({ race, elapsed, provisional, reconcile }),
  });
  const race: SledRace = { startedAt: 20000, mode: 'race', courseRevision: SLED_COURSE_REVISION, riders: [
    { playerId: 'self', slot: 0, from: { x: -11.8, z: 66.5, rotation: Math.PI }, inputs: [] },
    { playerId: 'peer', slot: 1, from: { x: -8.2, z: 66.5, rotation: Math.PI }, inputs: [] },
  ] };
  prediction.receive(race, 3000, 'self');
  return { prediction, race, controlId, views, timers, advance(ms: number) {
    time += ms;
    for (const [id, timer] of timers) if (timer.at <= time) { timers.delete(id); timer.run(); }
  } };
}

test('steering bends the rendered local ride before the server reply and reconciles to the authoritative trajectory', () => {
  const f = fixture();
  const packet = f.prediction.steer(1);
  assert.deepEqual(packet, { type: 'sled-steer', direction: 1, controlId: f.controlId, sequence: 1, startedAt: f.race.startedAt });
  const preview = f.views.at(-1)!;
  assert.equal(preview.provisional, true);
  assert.equal(preview.reconcile, false, 'fresh local input never waits for pose easing');
  assert.ok(sampleSledRace(preview.race, 3150)[0].lean > 0.1, 'the rider leans during the network wait');
  assert.equal(sampleSledRace(f.race, 3150)[0].lean, 0, 'provisional steering never mutates the server race');
  assert.equal(preview.race.riders[1], f.race.riders[1], 'the friend keeps their own inputs');
  f.advance(150);
  const authoritative: SledRace = { ...f.race, riders: [
    { ...f.race.riders[0], inputs: [{ at: 3150, direction: 1 }] }, f.race.riders[1],
  ] };
  f.prediction.receive(authoritative, 3150, 'self', { controlId: f.controlId, sequence: 1 });
  assert.deepEqual(f.views.at(-1), { race: authoritative, elapsed: 3150, provisional: false, reconcile: true });
  assert.equal(f.timers.size, 0);
});

test('an acknowledgement for an older turn cannot swallow a newer local release', () => {
  const f = fixture();
  f.prediction.steer(-1);
  f.advance(170);
  assert.equal(f.prediction.steer(0).sequence, 2);
  const firstAck: SledRace = { ...f.race, riders: [
    { ...f.race.riders[0], inputs: [{ at: 3075, direction: -1 }] }, f.race.riders[1],
  ] };
  f.prediction.receive(firstAck, 3150, 'self', { controlId: f.controlId, sequence: 1 });
  const preview = f.views.at(-1)!;
  assert.equal(preview.provisional, true);
  assert.equal(preview.elapsed, 3170, 'an input acknowledgement does not restart the local clock');
  assert.deepEqual(preview.race.riders[0].inputs, [{ at: 3075, direction: -1 }, { at: 3150, direction: 0 }]);
  f.prediction.receive(firstAck, 3170, 'self', { controlId: 'another-tab', sequence: 2 });
  assert.equal(f.views.at(-1)!.provisional, true, 'a different tab’s acknowledgement cannot clear pending input');
});

test('an unacknowledged turn expires and clearing a race cancels its last prediction timer', () => {
  const f = fixture();
  f.prediction.steer(-1);
  f.advance(799);
  assert.equal(f.views.at(-1)!.provisional, true);
  f.advance(1);
  assert.equal(f.views.at(-1)!.race, f.race);
  assert.equal(f.views.at(-1)!.provisional, false);
  assert.equal(f.views.at(-1)!.reconcile, true, 'an expired prediction eases back to the authoritative path');
  f.prediction.steer(0);
  f.prediction.clear();
  assert.equal(f.timers.size, 0);
  const rendered = f.views.length;
  f.advance(1000);
  assert.equal(f.views.length, rendered);
  assert.equal(f.prediction.steer(1), null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { SLED_RACE, sampleSledRace, type SledRace, type SledInput } from '../public/sea/sled-race.js';
import { SLED_COURSE, isNearSledStart } from '../public/sea/sled-course.js';
import { findHarborArrival, findHarborPath, isStandable, projectToHarbor } from '../public/sea/harbor-layout.js';

function race(left: SledInput[] = [], right: SledInput[] = []): SledRace {
  return {
    mode: 'race', startedAt: 1000,
    riders: [
      { playerId: 'a', slot: 0, from: { x: -11.3, z: 58.1, rotation: 0 }, inputs: left },
      { playerId: 'b', slot: 1, from: { x: -8.8, z: 58.1, rotation: 0 }, inputs: right },
    ],
  };
}

test('both riders board side by side and an equal run ties from the same start clock', () => {
  const event = race();
  const linedUp = sampleSledRace(event, SLED_RACE.goMs - 1);
  assert.ok(linedUp.every(sample => sample.phase === 'board' && sample.finishMs === null));
  assert.deepEqual(linedUp.map(({ x, z }) => ({ x, z })), SLED_RACE.starts);
  const landed = sampleSledRace(event, SLED_RACE.maxMs);
  assert.ok(landed.every(sample => sample.phase === 'done' && sample.finishMs !== null));
  assert.ok(Math.abs(landed[0].finishMs! - landed[1].finishMs!) < .001);
  assert.deepEqual(sampleSledRace(structuredClone(event), SLED_RACE.maxMs), landed);
  for (const sample of landed) assert.equal(isStandable(sample.x, sample.z), true);
});

test('carving changes downhill time and a free line remains shifted after letting go', () => {
  const straight = race();
  const carving = race([{ at: SLED_RACE.goMs, direction: -1 }, { at: 3700, direction: 0 }]);
  const early = sampleSledRace(carving, 3850)[0];
  const later = sampleSledRace(carving, 4700)[0];
  assert.ok(early.x < SLED_RACE.starts[0].x - 1);
  assert.ok(later.x < early.x - .15, 'releasing leaves momentum rather than snapping back to a rail');
  assert.ok(later.x >= SLED_RACE.minX);
  const neutral = sampleSledRace(straight, SLED_RACE.maxMs)[0];
  const carved = sampleSledRace(carving, SLED_RACE.maxMs)[0];
  assert.ok(neutral.finishMs !== null && carved.finishMs !== null);
  assert.ok(Math.abs(carved.finishMs - neutral.finishMs) > 80);
  assert.ok(carved.boardX < neutral.boardX - 1);
});

test('a short turn toward firm sand can beat both a straight ride and an oversteer', () => {
  const quick = race([{ at: 2250, direction: 1 }, { at: 2675, direction: 0 }]);
  const oversteer = race([{ at: 2250, direction: 1 }]);
  const byTime = (event: SledRace) => sampleSledRace(event, SLED_RACE.maxMs)[0].finishMs!;
  assert.ok(byTime(quick) < byTime(race()) - 60);
  assert.ok(byTime(oversteer) > byTime(quick) + 100);
});

test('a safe offset solo gate anchors the sled before boarding', () => {
  const rider = { ...race().riders[0], start: SLED_RACE.starts[0] };
  const event: SledRace = { mode: 'solo', startedAt: 1000, riders: [rider] };
  const sample = sampleSledRace(event, 0)[0];
  assert.equal(sample.x, rider.from.x);
  assert.equal(sample.boardX, rider.start.x);
  assert.equal(sample.boardZ, rider.start.z);
});

test('opposing steers maintain body clearance without walls between the starting positions', () => {
  const center = (direction: -1 | 1): SledInput[] => [{ at: SLED_RACE.goMs, direction }];
  const converging = race(center(1), center(-1));
  for (let at = 0; at <= SLED_RACE.maxMs; at += 40) {
    const [first, second] = sampleSledRace(converging, at);
    const distance = Math.hypot(first.x - second.x, first.z - second.z);
    assert.ok(distance >= 1.27, `bodies overlap at ${at}: ${distance}`);
  }
  const solo: SledRace = { ...race(center(1)), mode: 'solo', riders: [race(center(1)).riders[0]] };
  const openSlope = sampleSledRace(solo, 5000)[0];
  assert.ok(openSlope.x > SLED_RACE.starts[1].x, 'a sled can cross the other starting position');
});

test('racers can swap sides when a downhill gap opens', () => {
  const event = race(
    [{ at: 1700, direction: -1 }, { at: 3227, direction: 1 }, { at: 5100, direction: 0 }],
    [{ at: 1700, direction: -1 }, { at: 2339, direction: 0 }, { at: 4312, direction: -1 }, { at: 4698, direction: 0 }],
  );
  const [left, right] = sampleSledRace(event, 5160);
  assert.equal(left.phase, 'slide');
  assert.equal(right.phase, 'slide');
  assert.ok(left.x > right.x + .25);
  assert.ok(Math.abs(left.z - right.z) > 1.6);
});

test('the wide landing and shared ridge connect to the footpath but the live slope stays reserved', () => {
  const arrival = findHarborArrival('sled');
  assert.ok(arrival && isNearSledStart(arrival));
  const otherArrival = findHarborArrival('sled', [arrival]);
  assert.ok(otherArrival && isNearSledStart(otherArrival));
  assert.ok(findHarborPath({ x: -6, z: 39.8 }, SLED_COURSE.approach).length > 0);
  assert.equal(isStandable(-10, 50), false);
  assert.equal(isStandable(-15.95, 41.7), true);
  assert.equal(isStandable(-4.45, 41.7), true);
  assert.deepEqual(projectToHarbor(-15.95, 41.7), { x: -15.95, z: 41.7 });
});

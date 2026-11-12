import test from 'node:test';
import assert from 'node:assert/strict';
import { SLED_COURSE_REVISION, SLED_RACE, sampleSledRace, type SledRace, type SledInput } from '../public/sea/sled-race.js';
import { SLED_COURSE, isNearSledStart } from '../public/sea/sled-course.js';
import { findHarborArrival, findHarborPath, isStandable, projectToHarbor } from '../public/sea/harbor-layout.js';

function race(left: SledInput[] = [], right: SledInput[] = []): SledRace {
  return {
    mode: 'race', startedAt: 1000, courseRevision: SLED_COURSE_REVISION,
    riders: [
      { playerId: 'a', slot: 0, from: { ...SLED_COURSE.approach, x: -11.3, rotation: 0 }, inputs: left },
      { playerId: 'b', slot: 1, from: { ...SLED_COURSE.approach, x: -8.8, rotation: 0 }, inputs: right },
    ],
  };
}

test('the deployed checkpoint without a course revision keeps its original start and timing', () => {
  const legacy = race();
  delete legacy.courseRevision;
  legacy.riders[0].from.z = legacy.riders[1].from.z = 57.95;
  const boarding = sampleSledRace(legacy, SLED_RACE.goMs - 1);
  assert.deepEqual(boarding.map(({ x, z }) => [x, z]), [[-11.8, 56.5], [-8.2, 56.5]]);
  const samples = sampleSledRace(legacy, SLED_RACE.maxMs);
  assert.deepEqual(samples.map(({ finishMs }) => Math.round(finishMs! - SLED_RACE.goMs)), [3831, 3831]);
  assert.deepEqual(sampleSledRace({ ...legacy, courseRevision: 1 }, SLED_RACE.maxMs), samples);
});

test('a straight descent and a sustained turn both take six to eight timed seconds', () => {
  const inputAt = SLED_RACE.goMs + SLED_RACE.pushMs + 125;
  const event = race([{ at: inputAt, direction: -1 }, { at: inputAt + 1200, direction: 0 }]);
  const samples = sampleSledRace(event, SLED_RACE.maxMs);
  for (const sample of samples) {
    assert.notEqual(sample.finishMs, null, 'both racers finish');
    const raceTime = sample.finishMs! - SLED_RACE.goMs;
    assert.ok(raceTime >= 6000 && raceTime <= 8000, `timed descent was ${raceTime}ms`);
    assert.equal(sampleSledRace(event, sample.finishMs! + SLED_RACE.afterFinishMs)[sample.slot].phase, 'done');
  }
  assert.ok(samples[0].finishMs! > samples[1].finishMs! + 150, 'steering changes the timed result');

  const solo = { ...event, mode: 'solo' as const, riders: [race().riders[0]] };
  const soloTime = sampleSledRace(solo, SLED_RACE.maxMs)[0].finishMs! - SLED_RACE.goMs;
  assert.ok(soloTime >= 6000 && soloTime <= 8000, `timed solo descent was ${soloTime}ms`);
  assert.ok(soloTime - SLED_RACE.pushMs >= 6000, 'the straight solo slide lasts six seconds after the push');
});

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
  for (const sample of sampleSledRace(converging, SLED_RACE.maxMs)) {
    assert.notEqual(sample.finishMs, null, 'both racers finish after a sustained inward turn');
    assert.ok(sample.finishMs! - SLED_RACE.goMs <= 8000, 'even a sustained inward turn takes no more than eight seconds');
    assert.ok(isStandable(sample.x, sample.z));
  }
  const solo: SledRace = { ...race(center(1)), mode: 'solo', riders: [race(center(1)).riders[0]] };
  const openSlope = sampleSledRace(solo, 5000)[0];
  assert.ok(openSlope.x > SLED_RACE.starts[1].x, 'a sled can cross the other starting position');
});

test('racers can swap sides when a downhill gap opens', () => {
  const steerAt = SLED_RACE.goMs + SLED_RACE.pushMs + 25;
  const event = race([{ at: steerAt, direction: -1 }, { at: steerAt + 1250, direction: 1 }]);
  const [left, right] = sampleSledRace(event, SLED_RACE.goMs + 5100);
  assert.equal(left.phase, 'slide');
  assert.equal(right.phase, 'slide');
  assert.ok(left.x > right.x + .25);
  assert.ok(Math.abs(left.z - right.z) > 1.6);
});

test('racers can switch sides across most of the slope and still finish within eight seconds', () => {
  const start = SLED_RACE.goMs;
  const event = race(
    [{ at: start, direction: -1 }, { at: start + 2400, direction: 1 }],
    [{ at: start, direction: 1 }, { at: start + 1725, direction: -1 }, { at: start + 4800, direction: 0 }],
  );
  for (const sample of sampleSledRace(event, SLED_RACE.maxMs)) {
    assert.notEqual(sample.finishMs, null, 'both racers finish after weaving');
    const duration = sample.finishMs! - start;
    assert.ok(duration <= 8000, `the weave took ${duration}ms`);
    assert.ok(isStandable(sample.x, sample.z));
  }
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

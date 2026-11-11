import test from 'node:test';
import assert from 'node:assert/strict';
import { SLED_COURSE } from '../public/sea/sled-course.js';
import { SLED_RACE, sampleSledRace, type SledRace } from '../public/sea/sled-race.js';
import { findHarborPath, groundHeightAt, isStandable, projectToHarbor } from '../public/sea/harbor-layout.js';

test('the dune lookout is reachable on foot without opening the slope or the surrounding hills', () => {
  const approach = SLED_COURSE.approach;
  assert.ok(findHarborPath({ x: -6, z: 39.8 }, approach).length);
  assert.equal(isStandable(approach.x, approach.z), true);
  assert.deepEqual(projectToHarbor(approach.x, approach.z), approach);
  assert.equal(isStandable(-10, 50), false, 'guests stay out of the active slope');
  assert.equal(isStandable(17, 60), false, 'the distant dunes stay outside the walking area');
  assert.equal(isStandable(SLED_COURSE.finish.x, SLED_COURSE.finish.z), true);
  assert.ok(groundHeightAt(-10, 56.5) > groundHeightAt(-10, 43.2) + 1.6);
});

test('the solo rider boards from their real pose, pushes off, brakes and stands', () => {
  const from = { ...SLED_COURSE.approach, rotation: 0 };
  const race: SledRace = { mode: 'solo', startedAt: 1000, riders: [{ playerId: 'solo', slot: 0, from, inputs: [] }] };
  const pose = (at: number) => sampleSledRace(race, at)[0];
  const start = pose(0);
  assert.deepEqual({ x: start.x, z: start.z, rotation: start.rotation, seat: start.seat }, { ...from, seat: 0 });
  assert.equal(pose(SLED_RACE.goMs - 1).phase, 'board');
  assert.equal(pose(SLED_RACE.goMs + 180).phase, 'push');
  const slide = pose(SLED_RACE.goMs + 1600);
  assert.equal(slide.phase, 'slide');
  assert.ok(slide.z < SLED_COURSE.start.z && slide.velocity > 2);
  const end = pose(SLED_RACE.maxMs);
  assert.ok(end.finishMs !== null);
  const braking = pose(end.finishMs + 300);
  const standing = pose(end.finishMs + 1000);
  assert.equal(braking.phase, 'brake');
  assert.ok(braking.velocity < slide.velocity);
  assert.equal(standing.phase, 'stand');
  assert.equal(end.phase, 'done');
  assert.equal(end.seat, 0);
  assert.equal(end.velocity, 0);
  assert.ok(isStandable(end.x, end.z));
  assert.ok(Math.abs(end.boardX - end.x) > .7, 'the rider stands beside the stopped board');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { duneTerrainHeight, SLED_COURSE, SLED_SLOPE } from '../public/sea/sled-course.js';
import { SLED_COURSE_REVISION, SLED_RACE, sampleSledRace, type SledRace } from '../public/sea/sled-race.js';
import { findHarborPath, groundHeightAt, isStandable, projectToHarbor } from '../public/sea/harbor-layout.js';

test('the dune lookout is reachable on foot without opening the slope or the surrounding hills', () => {
  const approach = SLED_COURSE.approach;
  assert.ok(findHarborPath({ x: -6, z: 39.8 }, approach).length);
  assert.equal(isStandable(approach.x, approach.z), true);
  assert.deepEqual(projectToHarbor(approach.x, approach.z), approach);
  assert.equal(isStandable(-10, 50), false, 'guests stay out of the active slope');
  assert.equal(isStandable(17, 60), false, 'the distant dunes stay outside the walking area');
  assert.equal(isStandable(SLED_COURSE.finish.x, SLED_COURSE.finish.z), true);
  const { start, finish } = SLED_COURSE;
  assert.ok(start.z - finish.z > 22, 'the descent starts farther up the dune');
  assert.ok(groundHeightAt(start.x, start.z) > groundHeightAt(finish.x, finish.z) + 4);
  assert.equal(isStandable(-10, 58), false, 'the former starting deck is part of the active slope');
  const recovered = projectToHarbor(-10, 58);
  assert.ok(isStandable(recovered.x, recovered.z));
  assert.ok(findHarborPath(recovered, approach).length);

  for (const x of [SLED_SLOPE.minX, start.x, SLED_SLOPE.maxX]) {
    for (let z = finish.z; z < start.z; z += .25) {
      const step = duneTerrainHeight(x, z + .25) - duneTerrainHeight(x, z);
      assert.ok(step > -.001 && step < .09, `smooth downhill grade at ${x}, ${z}`);
    }
  }
  assert.equal(isStandable(SLED_SLOPE.maxX + .9, 51), false, 'walkers cannot brush the side of a passing sled');
  assert.equal(isStandable(SLED_SLOPE.maxX + 1.5, 51), true, 'the uphill side path remains open');
  assert.ok(isStandable(SLED_SLOPE.minX - .78, finish.z - 1.6), 'the left gate has room to dismount');
  assert.ok(isStandable(SLED_SLOPE.maxX + .78, finish.z - 1.6), 'the right gate has room to dismount');
});

test('the solo rider boards from their real pose, pushes off, brakes and stands', () => {
  const from = { ...SLED_COURSE.approach, rotation: 0 };
  const race: SledRace = { mode: 'solo', startedAt: 1000, courseRevision: SLED_COURSE_REVISION, riders: [{ playerId: 'solo', slot: 0, from, inputs: [] }] };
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

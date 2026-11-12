import test from 'node:test';
import assert from 'node:assert/strict';
import { projectHarborMap } from '../public/sea/harbor-map.js';
import { SLED_COURSE } from '../public/sea/sled-course.js';

test('the map keeps the entire shore, pier and dune on the chart in world order', () => {
  const west = projectHarborMap({ x: -34.4, z: 1.1 })!;
  const east = projectHarborMap({ x: 34.4, z: 1.1 })!;
  const pier = projectHarborMap({ x: 0, z: -6.65 })!;
  const park = projectHarborMap({ x: -15, z: 32.5 })!;
  const dune = projectHarborMap(SLED_COURSE.approach)!;
  const finish = projectHarborMap(SLED_COURSE.finish)!;
  assert.equal(west.y, east.y);
  assert.equal(pier.x, .5);
  assert.ok(0 < west.x && west.x < park.x && park.x < dune.x && dune.x < pier.x && pier.x < east.x && east.x < 1);
  assert.ok(.045 < dune.y && dune.y < finish.y && finish.y < park.y && park.y < west.y && west.y < pier.y && pier.y < 1);
});

test('a missing or nonfinite player pose has no position marker', () => {
  assert.equal(projectHarborMap(null), null);
  assert.equal(projectHarborMap({ x: Infinity, z: 3 }), null);
  assert.equal(projectHarborMap({ x: 1, z: NaN }), null);
});

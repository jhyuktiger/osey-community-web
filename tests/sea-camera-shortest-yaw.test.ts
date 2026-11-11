import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Browser controller is plain JavaScript.
import { createHarborCameraRig } from '../public/sea/camera-rig.js';
const angle = (value: number) => Math.atan2(Math.sin(value), Math.cos(value));

test('reset returns by the shortest visible orbit after accumulated full turns', () => {
  const rig = createHarborCameraRig();
  rig.rotate(1100, 0); rig.update(1, true); const before = rig.getState().yaw;
  rig.reset(); assert.equal(rig.getState().yaw, before, 'reset changes the destination without snapping the displayed view');
  rig.update(.016);
  assert.ok(Math.abs(rig.getState().yaw - before) < .15, 'an almost complete circle does not unwind through a 76 degree first frame');
  for (let i = 0; i < 120; i++) rig.update(1 / 60);
  assert.ok(Math.abs(angle(rig.getState().yaw - .32)) < .0001);
  assert.equal(rig.isChanged(), false, 'an equivalent default azimuth clears the return-camera control');
});

test('leaving sky view restores the saved orbit through the nearest equivalent yaw', () => {
  const rig = createHarborCameraRig();
  rig.rotate(40, 25); rig.zoom(150); rig.update(1, true); const saved = rig.getState();
  rig.setStargazing(true); rig.rotate(1100, 0); rig.update(1, true); const skyYaw = rig.getState().yaw;
  rig.setStargazing(false); rig.update(.016);
  assert.ok(Math.abs(rig.getState().yaw - skyYaw) < .15, 'returning from a full sky orbit cannot spin around the guest');
  rig.update(1, true); const returned = rig.getState();
  assert.ok(Math.abs(angle(returned.yaw - saved.yaw)) < .0001);
  assert.equal(returned.elevation, saved.elevation); assert.equal(returned.distance, saved.distance);
});

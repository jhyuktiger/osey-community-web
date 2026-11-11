import test from 'node:test';
import assert from 'node:assert/strict';
import * as actions from '../public/sea/harbor-actions.js';
const hop = actions as typeof actions & {
  JUMP_TAKEOFF: number; JUMP_LANDING: number; SEAT_STEP_SPEED: number;
  sampleJumpPose: (progress: number) => { compression: number; extension: number; toePitch: number; tuck: number; kneeForward: number; armSwing: number; torsoLean: number };
};

test('a short game hop loads forward, pushes through the toes and extends before leaving the floor', () => {
  assert.equal(typeof hop.sampleJumpPose, 'function');
  const load = hop.sampleJumpPose(.15), push = hop.sampleJumpPose(hop.JUMP_TAKEOFF);
  assert.ok(load.compression > .9 && load.armSwing < 0, 'readable compact load and backswing');
  assert.ok(push.compression < .05 && push.extension > .9, 'knees extend during the push');
  assert.ok(push.toePitch >= .2 && push.toePitch <= .3, 'toe support lifts the heel without an extreme shoe rotation');
  assert.ok(push.armSwing > .5, 'the arms follow the push upward');
  for (let i = 0; i <= 100; i++) {
    const pose = hop.sampleJumpPose(i / 100);
    if (pose.compression > .2) assert.ok(pose.kneeForward > .95, 'a deep crouch cannot use the outward bind knee plane');
  }
});

test('flight and landing share the same contact boundaries and recover into the exact neutral pose', () => {
  assert.equal(typeof hop.sampleJumpPose, 'function');
  assert.ok(actions.JUMP_DURATION >= .9 && actions.JUMP_DURATION <= 1.1);
  assert.ok(hop.JUMP_TAKEOFF >= .2 && hop.JUMP_TAKEOFF < .3);
  assert.ok(hop.JUMP_LANDING >= .65 && hop.JUMP_LANDING < .8);
  assert.equal(actions.jumpHeight(hop.JUMP_TAKEOFF), 0);
  assert.equal(actions.jumpHeight(hop.JUMP_LANDING), 0);
  assert.ok(actions.jumpHeight((hop.JUMP_TAKEOFF + hop.JUMP_LANDING) / 2) > .4);
  assert.ok(hop.sampleJumpPose(.8).compression > .6, 'absorb after the actual ground contact');
  assert.equal(hop.sampleJumpPose(hop.JUMP_LANDING).tuck, 0);
  assert.deepEqual(hop.sampleJumpPose(0), hop.sampleJumpPose(1));
  for (const value of Object.values(hop.sampleJumpPose(1))) assert.equal(value, 0);
  assert.deepEqual(hop.sampleJumpPose(NaN), hop.sampleJumpPose(0));
  assert.equal(hop.SEAT_STEP_SPEED, .5, 'bench approach steps retain their calibrated small pace');
});

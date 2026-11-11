import test from 'node:test';
import assert from 'node:assert/strict';
import * as actions from '../public/sea/harbor-actions.js';
const motion = actions as typeof actions & {
  SEAT_ENTRY_DURATION: number; SEAT_EXIT_DURATION: number;
  seatMotion: (progress: number, leaving?: boolean) => { offset: number; poseProgress: number; stepping: boolean; backward: boolean; posing: boolean };
};
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);

test('entry walks backwards, settles planted feet, then lowers beyond the real backward heel clearance', () => {
  assert.equal(typeof motion.seatMotion, 'function');
  near(motion.SEAT_ENTRY_DURATION, 2.01);
  const step = motion.seatMotion(.38 / motion.SEAT_ENTRY_DURATION);
  near(step.offset * actions.BENCH_GEOMETRY.approachDistance, .19);
  assert.equal(step.stepping, true); assert.equal(step.backward, true);
  assert.equal(step.poseProgress, 0); assert.equal(step.posing, false);
  const settle = motion.seatMotion(1.06 / motion.SEAT_ENTRY_DURATION);
  near(settle.offset * actions.BENCH_GEOMETRY.approachDistance, .38);
  assert.equal(settle.stepping, false); assert.equal(settle.posing, false);
  const lower = motion.seatMotion((1.36 + .325) / motion.SEAT_ENTRY_DURATION);
  near(lower.poseProgress, .5); near(lower.offset * .72, .55);
  assert.equal(lower.posing, true); assert.equal(lower.stepping, false);
  near(motion.seatMotion(1).offset, 1); near(motion.seatMotion(1).poseProgress, 1);
  let previous = 0;
  for (let i = 0; i <= 100; i++) { const next = motion.seatMotion(i / 100); assert.ok(next.offset >= previous); previous = next.offset; }
});

test('exit puts feet down and stands before walking forward at the harbor walking speed', () => {
  assert.equal(typeof motion.seatMotion, 'function');
  near(motion.SEAT_EXIT_DURATION, 1.31);
  const rise = motion.seatMotion(1 - .275 / motion.SEAT_EXIT_DURATION, true);
  near(rise.poseProgress, .5); near(rise.offset * .72, .55);
  assert.equal(rise.posing, true); assert.equal(rise.stepping, false);
  const walk = motion.seatMotion(1 - (.55 + .38) / motion.SEAT_EXIT_DURATION, true);
  assert.equal(walk.stepping, true); assert.equal(walk.backward, false); assert.equal(walk.posing, false);
  near(walk.offset * .72, .19); near(walk.poseProgress, 0);
  near(motion.seatMotion(0, true).offset, 0);
  near(motion.seatMotion(0, true).poseProgress, 0);
});

test('reversing an incomplete entry preserves its exact root and seated pose', () => {
  for (const p of [0, .1, .3, .45, .6, .7, .8, .95, 1]) {
    const entering = actions.seatMotion(p);
    const leaving = actions.seatMotion(actions.seatExitProgress(p), true);
    near(entering.offset, leaving.offset); near(entering.poseProgress, leaving.poseProgress);
  }
});

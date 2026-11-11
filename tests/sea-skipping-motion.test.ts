import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Plain browser module, sampled directly.
import {sampleChibiSkipping,SKIPPING_GESTURE_DURATION,SKIPPING_RELEASE_TIME} from '../public/sea/chibi-skipping.js';
test('sidearm skipping throw is bounded through wind-up, release and recovery without a head-level sweep',()=>{
 assert.ok(SKIPPING_RELEASE_TIME<SKIPPING_GESTURE_DURATION);
 for(const reduced of [false,true])for(let i=0;i<=300;i++){
  const pose=sampleChibiSkipping(i/300,reduced);
  assert.ok(pose.weight>=0&&pose.weight<=1);
  for(const value of [...pose.hips,pose.hipYaw,pose.torsoPitch,pose.torsoTwist,pose.headPitch,pose.headYaw,...pose.arms.flatMap((arm:any)=>[...arm.upper,...arm.lower])])assert.ok(Number.isFinite(value));
  assert.ok(Math.abs(pose.headPitch)<.10&&Math.abs(pose.headYaw)<.10);
  assert.ok(pose.arms[1].upper[1]<-.2,'the short right arm stays below the head');
  assert.deepEqual(pose.feet,[0,0]);
 }
 assert.equal(sampleChibiSkipping(0).weight,0);assert.equal(sampleChibiSkipping(1).weight,0);
 const wind=sampleChibiSkipping(.28/SKIPPING_GESTURE_DURATION),release=sampleChibiSkipping(SKIPPING_RELEASE_TIME/SKIPPING_GESTURE_DURATION);
 assert.ok(wind.arms[1].lower[2]<0&&release.arms[1].lower[2]>.9,'hand winds behind then casts toward the ocean');
 for(const bad of [NaN,Infinity,-3,3])assert.ok(Number.isFinite(sampleChibiSkipping(bad).weight));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {SKIPPING_SPOTS,SKIPPING_DURATION,SKIPPING_WINDUP,skippingInput,skippingDayKey,skippingWeekKey,skippingSeed,resolveSkippingThrow,sampleSkippingReplay,SKIPPING_RENDER_DISTANCE_SCALE,SKIPPING_FIRST_IMPACT_DISTANCE,skippingImpactPoints} from '../public/sea/skipping-rules.js';

test('throw inputs reject nonfinite/outside values and a timed release beats weak or overloaded throws',()=>{
  for(const input of [null,[],{}, {aim:NaN,power:.5},{aim:0,power:Infinity},{aim:-1.01,power:.5},{aim:0,power:1.01},{aim:'0',power:.5}])assert.equal(skippingInput(input),null);
  const seed=skippingSeed('2026-11-10'),best=resolveSkippingThrow({aim:0,power:.76},seed)!;
  assert.ok(best.distance>resolveSkippingThrow({aim:0,power:0},seed)!.distance);
  assert.ok(best.distance>resolveSkippingThrow({aim:0,power:1},seed)!.distance);
  assert.equal(best.bounces,7);assert.equal(best.quality,'perfect');
  assert.deepEqual(resolveSkippingThrow({aim:0,power:.76},seed),best);
});
test('Korean daily and Monday weekly keys agree around their exact boundaries',()=>{
  assert.equal(skippingDayKey(Date.parse('2026-11-08T14:59:59Z')),'2026-11-08');
  assert.equal(skippingDayKey(Date.parse('2026-11-08T15:00:00Z')),'2026-11-09');
  assert.equal(skippingWeekKey(Date.parse('2026-11-08T14:59:59Z')),'2026-11-02');
  assert.equal(skippingWeekKey(Date.parse('2026-11-08T15:00:00Z')),'2026-11-09');
});
test('replays retain their launch point, land at the exact result and remain finite for frame gaps',()=>{
  for(const aim of [-1,0,1]){
    const result={...resolveSkippingThrow({aim,power:.76},42)!,spot:SKIPPING_SPOTS[0]};
    const start=sampleSkippingReplay(result,0)!,land=sampleSkippingReplay(result,SKIPPING_DURATION)!;
    assert.ok(Math.abs(Math.hypot(start.x-result.spot.x,start.z-result.spot.z)-.60)<1e-10);assert.equal(start.airborne,false);
    assert.ok(Math.abs(land.travel-(SKIPPING_FIRST_IMPACT_DISTANCE+result.distance*SKIPPING_RENDER_DISTANCE_SCALE))<1e-10);assert.ok(Math.abs(land.y-.025)<1e-10);assert.equal(land.done,true);
    for(const time of [-100,SKIPPING_WINDUP,.7,1,3,100])assert.ok(Object.values(sampleSkippingReplay(result,time)!).every(value=>typeof value!=='number'||Number.isFinite(value)));
  }
  assert.equal(sampleSkippingReplay({distance:Infinity},0),null);
});

test('angle and spin change the distance and impact pattern at the same power; malformed pairs are rejected',()=>{
 const base={aim:0,power:.76},good=resolveSkippingThrow({...base,angle:.5,spin:1},42)!,poor=resolveSkippingThrow({...base,angle:0,spin:0},42)!;
 assert.equal(good.version,2);assert.ok(good.distance>poor.distance);assert.ok(good.bounces>poor.bounces);
 for(const change of [{angle:0,spin:1},{angle:.5,spin:0}]){const other=resolveSkippingThrow({...base,...change},42)!;assert.ok(good.distance>other.distance);assert.ok(good.bounces>other.bounces);}
 assert.deepEqual(good,resolveSkippingThrow({...base,angle:.5,spin:1},42));
 assert.notDeepEqual(skippingImpactPoints({...good,spot:SKIPPING_SPOTS[0]}),skippingImpactPoints({...poor,spot:SKIPPING_SPOTS[0]}));
 for(const input of [{...base,angle:.5},{...base,spin:.5},{...base,angle:-.1,spin:1},{...base,angle:.5,spin:Infinity}])assert.equal(skippingInput(input),null);
 const legacy=resolveSkippingThrow(base,42)!;assert.equal(legacy.version,1);assert.ok(sampleSkippingReplay({...legacy,spot:SKIPPING_SPOTS[0]},1));
 assert.equal(sampleSkippingReplay({...good,angle:2,spot:SKIPPING_SPOTS[0]},1),null);
});

test('v2 replay visibly reflects launch angle and spin independently',()=>{
 const input={aim:0,power:.76,angle:.5,spin:1},result={...resolveSkippingThrow(input,42)!,spot:SKIPPING_SPOTS[0]};
 const age=SKIPPING_WINDUP+.2;
 assert.notEqual(sampleSkippingReplay({...result,angle:0},age)!.y,sampleSkippingReplay({...result,angle:1},age)!.y);
 assert.notEqual(sampleSkippingReplay({...result,spin:0},age)!.spin,sampleSkippingReplay({...result,spin:1},age)!.spin);
});

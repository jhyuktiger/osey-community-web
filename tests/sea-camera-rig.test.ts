import test from 'node:test';
import assert from 'node:assert/strict';

// @ts-expect-error The browser controller is plain JavaScript.
const load = () => import('../public/sea/camera-rig.js');

test('camera rotation and reset ease without a first-frame snap and converge independently of frame rate', async()=>{
 const {createHarborCameraRig}=await load();
 const first=createHarborCameraRig(),second=createHarborCameraRig();
 first.rotate(180,50);second.rotate(180,50);
 const initial=first.getState();assert.equal(initial.yaw,.32,'input changes the target, not the displayed view');
 first.update(.016);const next=first.getState();assert.ok(next.yaw<initial.yaw&&next.yaw>-.76);
 for(let i=1;i<60;i++)first.update(1/60);for(let i=0;i<30;i++)second.update(1/30);
 assert.ok(Math.abs(first.getState().yaw-second.getState().yaw)<.002);
 const before=first.getState().yaw;first.reset();assert.equal(first.getState().yaw,before);
 first.update(.016);assert.ok(first.getState().yaw>before&&first.getState().yaw<.32);
 for(let i=0;i<100;i++)first.update(1/60);assert.ok(Math.abs(first.getState().yaw-.32)<.001);
});

test('pinch and zoom remain finite, bounded and preserve the saved walking view during sky viewing',async()=>{
 const {createHarborCameraRig}=await load(),rig=createHarborCameraRig();
 rig.rotate(60,-20);rig.zoom(220);rig.update(1,true);const saved=rig.getState();
 rig.setStargazing(true);rig.rotate(90,100000);rig.pinch(1e9);rig.update(1,true);
 const sky=rig.getState();assert.equal(sky.stargazing,true);assert.ok(sky.elevation<=1.38&&sky.elevation>=.22);assert.ok(Number.isFinite(sky.yaw));
 rig.setStargazing(false);rig.update(1,true);const returned=rig.getState();
 for(const key of ['yaw','elevation','distance'])assert.equal(returned[key],saved[key]);
 rig.zoom(-1e9);rig.update(1,true);assert.ok(rig.getState().distance>=6.8);
 rig.zoom(1e9);rig.update(1,true);assert.ok(rig.getState().distance<=17.5);
 rig.pinch(0);rig.rotate(NaN,Infinity);rig.zoom(NaN);rig.update(.016);assert.ok(Object.values(rig.getState()).every(value=>typeof value!=='number'||Number.isFinite(value)));
});

test('entering star view smoothly turns toward the dipper by the shortest arc and restores the walking view',async()=>{
 const {createHarborCameraRig}=await load();
 const wrapped=(value:number)=>Math.atan2(Math.sin(value),Math.cos(value));
 for(const yaw of [-18.6,-3,1.8,20]){
  const rig=createHarborCameraRig();rig.rotate((.32-yaw)/.006,35);rig.zoom(150);rig.update(1,true);
  const saved=rig.getState();rig.setStargazing(true);
  assert.equal(rig.getState().yaw,saved.yaw,'Selecting stars does not snap the displayed orbit');
  const first=rig.update(.016),turn=wrapped(.32-saved.yaw);
  assert.ok(Math.abs(first.yaw-saved.yaw)<Math.PI*.3,'The first frame eases even after several full camera rotations');
  assert.ok((first.yaw-saved.yaw)*turn>=0,'The camera always starts along the shorter turn');
  rig.update(1,true);const sky=rig.getState();
  assert.ok(Math.abs(wrapped(sky.yaw-.32))<1e-10,'The seven bright stars are ahead regardless of the previous walking direction');
  assert.equal(sky.elevation,.56);assert.equal(sky.distance,10.2);
  rig.rotate(45,-20);rig.update(1,true);assert.ok(Math.abs(wrapped(rig.getState().yaw-sky.yaw))>.1,'Visitors can still explore the rest of the sky');
  rig.setStargazing(false);rig.update(1,true);const returned=rig.getState();
  assert.ok(Math.abs(wrapped(returned.yaw-saved.yaw))<1e-10);assert.equal(returned.elevation,saved.elevation);assert.equal(returned.distance,saved.distance);
 }
});

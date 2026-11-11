import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Browser geometry helper is exercised directly.
import { fitParkView } from '../public/sea/park-camera.js';
const bounds={min:{x:-25,y:0,z:26},max:{x:-4,y:4,z:39}},target={x:-15,y:1.3,z:32.5};
test('park framing fits its real bounds on both portrait and desktop screens',()=>{
 for(const aspect of [390/844,1280/800]){const yaw=Math.PI,elevation=.42,fov=aspect<.8?72:58,distance=fitParkView({bounds,target,aspect,yaw,elevation,fov});assert.ok(Number.isFinite(distance)&&distance>10&&distance<95);
  const tanV=Math.tan(fov*Math.PI/360),tanH=tanV*aspect;
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){const dx=x-target.x,dy=y-target.y,dz=z-target.z,depth=distance-(dx*Math.sin(yaw)*Math.cos(elevation)+dy*Math.sin(elevation)+dz*Math.cos(yaw)*Math.cos(elevation)),u=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/(depth*tanH),v=(-dx*Math.sin(yaw)*Math.sin(elevation)+dy*Math.cos(elevation)-dz*Math.cos(yaw)*Math.sin(elevation))/(depth*tanV);assert.ok(Math.abs(u)<=.90+.0001);assert.ok(Math.abs(v)<=.74+.0001);}
 }
});
test('park framing is finite for unavailable bounds and scales to a wider installation',()=>{
 assert.equal(fitParkView({bounds:null,target,aspect:0,yaw:NaN,elevation:.4,fov:72}),17);
 assert.ok(fitParkView({bounds:{...bounds,max:{...bounds.max,x:10}},target,aspect:.46,yaw:Math.PI,elevation:.42,fov:72})>fitParkView({bounds,target,aspect:.46,yaw:Math.PI,elevation:.42,fov:72}));
});

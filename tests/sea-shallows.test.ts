import test from 'node:test';
import assert from 'node:assert/strict';
import {groundHeightAt,isStandable,projectToHarbor,findHarborPath,segmentIsClear} from '../public/sea/harbor-layout.js';
// @ts-expect-error Standalone browser geometry module is exercised directly in Node.
import {coastalShoreZ,coastalApronY} from '../public/sea/shoreline.js';
import {seaPose} from '../worker/sea-core.ts';

test('shallow shore is walkable below the waterline, with a bounded seabed matching the visible slope',()=>{
 for(const x of [-24,-14,-4,4,14,24]){
  const edge=coastalShoreZ(x)-2.6;
  assert.equal(isStandable(x,edge+.01),true);
  assert.equal(isStandable(x,edge-.01),false,'the deep sea remains outside navigation');
  assert.ok(Math.abs(groundHeightAt(x,edge+.01)-coastalApronY(x,edge+.01))<1e-9);
  const depth=-.27-groundHeightAt(x,edge+.01);
  assert.ok(depth>.6&&depth<=.72,'feet sink to a below-waist depth');
  assert.deepEqual(projectToHarbor(x,edge+.01),{x,z:edge+.01},'restoring in shallow water does not teleport inland');
 }
});
test('the shore remains connected to land, dock stays raised and the pier-side gap cannot be walked through',()=>{
 assert.equal(groundHeightAt(0,-5),.17);
 assert.equal(isStandable(1.6,-2),false);
 const route=findHarborPath({x:14,z:3},{x:14,z:-2});
 assert.ok(route.length>0);
 let from={x:14,z:3};for(const to of route){assert.ok(segmentIsClear(from,to));from=to;}
 let previous=groundHeightAt(14,1.1);
 for(let z=1.08;z>=-2.6;z-=.02){const y=groundHeightAt(14,z);assert.ok(Math.abs(y-previous)<.035,'walking cannot drop from a vertical beach edge');previous=y;}
});
test('shared network poses preserve shallow coordinates and project deep coordinates to a bounded surface',()=>{
 const wet=seaPose({x:14,z:-2,rotation:0,moving:true});assert.equal(wet?.x,14);assert.equal(wet?.z,-2);
 const deep=seaPose({x:14,z:-20,rotation:0,moving:true});assert.ok(deep);assert.ok(isStandable(deep.x,deep.z));assert.ok(-.27-groundHeightAt(deep.x,deep.z)<=.72);
});

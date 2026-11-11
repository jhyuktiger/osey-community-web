import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Browser Three.js module.
import * as T from '../public/sea/vendor/three.module.js';
import { MINING_INSTALLATION } from '../public/sea/mining-rules.js';
// @ts-expect-error Browser scene module.
import { createMiningSite } from '../public/sea/mining-site.js';

test('every visible flowerbed has a shared footprint covering its actual geometry',()=>{
 const scene=new T.Scene(),site=createMiningSite(T,{scene,groundHeightAt:()=>0});
 try{scene.updateMatrixWorld(true);const beds:any[]=[];scene.traverse((node:any)=>{if(node.name.startsWith('OseyBitcoinParkFlowerbed')&&node.name!=='OseyBitcoinParkFlowerbeds')beds.push(node);});
  assert.equal(beds.length,MINING_INSTALLATION.planters.length);
  for(const [i,bed] of beds.entries()){const p=MINING_INSTALLATION.planters[i];assert.ok(p.size>0);bed.traverse((node:any)=>{const positions=node.geometry?.attributes?.position;if(!positions)return;for(let j=0;j<positions.count;j++){const v=new T.Vector3().fromBufferAttribute(positions,j).applyMatrix4(node.matrixWorld);assert.ok(Math.hypot(v.x-p.x,v.z-p.z)<=p.radius+.001,bed.name);}});}
 }finally{site.dispose();}
});

const stageNames=['OseyParkStage1','OseyParkStage2','OseyMiningNodesSign','OseyMiningChainSign'];

test('four numbered stages and independent peer links explain the flow during idle and mining',()=>{
 const scene=new T.Scene(),site=createMiningSite(T,{scene,groundHeightAt:()=>0});
 try{for(const [i,label] of ['1 채굴 · 작업증명','2 전파','3 노드 검증','4 블록 연결'].entries()){
   const stage=scene.getObjectByName(stageNames[i]);
   assert.equal(stage.userData.stageLabel??stage.userData.label,label);
  }
  const links:any[]=[];scene.traverse((n:any)=>{if(n.userData.oseyParkPeerLink)links.push(n);});assert.ok(links.length>=8);for(const link of links){assert.notEqual(link.userData.from,link.userData.to);assert.ok(MINING_INSTALLATION.nodes[link.userData.from]);assert.ok(MINING_INSTALLATION.nodes[link.userData.to]);scene.updateMatrixWorld(true);const ends=[new T.Vector3(0,-.5,0),new T.Vector3(0,.5,0)].map(v=>v.applyMatrix4(link.matrixWorld));for(const [i,index] of [link.userData.from,link.userData.to].entries()){const point=MINING_INSTALLATION.nodes[index];assert.ok(Math.hypot(ends[i].x-point.x,ends[i].z-point.z)<.001,'Link physically reaches node');}}
  site.update(2,.016,{miners:[]});assert.equal(scene.getObjectByName('OseyMiningNetwork').userData.demoStage,'work');assert.ok(scene.getObjectByName('OseyParkStage2').parent===scene.getObjectByName('OseyMiningCandidatePedestal'),'Demo lettering is mounted on the relay pedestal');site.update(6,.016,{miners:[]});assert.equal(scene.getObjectByName('OseyMiningNetwork').userData.demoStage,'broadcast');
  site.update(2,.016,{reduced:true,miners:[]});const before=links.map(n=>n.position.toArray());site.update(40,.016,{reduced:true,miners:[]});assert.deepEqual(links.map(n=>n.position.toArray()),before);
 }finally{site.dispose();}
});

test('mounted exhibit signs keep their text unmirrored and oriented toward the visitor',()=>{
 const saved=Object.getOwnPropertyDescriptor(globalThis,'document');
 const context=new Proxy({}, {get:()=>()=>{},set:()=>true});
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>context})}});
 const scene=new T.Scene(),site=createMiningSite(T,{scene,groundHeightAt:()=>0});
 try {
  scene.updateMatrixWorld(true);
  for (const [index,name] of stageNames.entries()) {
   const sign=scene.getObjectByName(name),face=sign.getObjectByName(name+'Text');
   const facing=new T.Vector3(0,0,1).transformDirection(face.matrixWorld);
   assert.ok(face.material.map&&face.position.z>0&&face.scale.x>0,'Text sits outward and its texture is not mirrored');
   if (index===0||index===2) assert.ok(facing.y>.99,'A deck sign faces upward');
   else assert.ok(facing.z<-.99,'Pedestal lettering faces the arrival path');
  }
 }finally{site.dispose();if(saved)Object.defineProperty(globalThis,'document',saved);else Reflect.deleteProperty(globalThis,'document');}
});

test('the exhibit markers stay on the deck or within an existing fixture footprint',()=>{
 const scene=new T.Scene(),site=createMiningSite(T,{scene,groundHeightAt:()=>0});
 try {
  scene.updateMatrixWorld(true);
  const candidate=MINING_INSTALLATION.candidate,chain=MINING_INSTALLATION.chain[1];
  for (const [index,name] of stageNames.entries()) {
   const bounds=new T.Box3().setFromObject(scene.getObjectByName(name));
   if(index===0||index===2) assert.ok(bounds.min.y>0&&bounds.max.y<.12,'Ground markings clear the deck and do not obstruct walking');
   else {
    const fixture=index===1?candidate:chain;
    for(const x of [bounds.min.x,bounds.max.x])for(const z of [bounds.min.z,bounds.max.z])assert.ok(Math.hypot(x-fixture.x,z-fixture.z)<=fixture.radius+.015,'The marker stays within the existing fixture');
   }
  }
 }finally{site.dispose();}
});

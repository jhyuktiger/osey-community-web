import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Browser module exercised directly.
import {sampleSkippingReplay,skippingImpactPoints,createSkippingSite} from '../public/sea/skipping-site.js';
// @ts-expect-error Bundled Three runtime.
import * as THREE from '../public/sea/vendor/three.module.js';
const event={type:'skipping-throw',id:'try-1',playerId:'a'.repeat(64),at:100,spot:{id:'skip-0',x:12,z:2.4,rotation:Math.PI},aim:.4,power:.76,distance:42.6,bounces:5,duration:4.8,seed:7,mode:'coin'};
test('shared skipping replay lands every visible bounce on water and completes at its server result',()=>{
 const points=skippingImpactPoints(event);assert.equal(points.length,5);
 for(const point of points){assert.ok(point.z<0);const sample=sampleSkippingReplay(event,point.age);assert.ok(Math.abs(sample.y-.025)<.00001);assert.ok(Math.hypot(sample.x-point.x,sample.z-point.z)<.0001);}
 let last=0;for(let i=0;i<=480;i++){const sample=sampleSkippingReplay(event,i/100);assert.ok([sample.x,sample.y,sample.z].every(Number.isFinite));assert.ok(sample.y>=.024);assert.ok(sample.travel>=last-.0001);last=sample.travel;}
 assert.equal(sampleSkippingReplay(event,4.8).done,true);
 assert.deepEqual(sampleSkippingReplay(event,1.3),sampleSkippingReplay({...event},1.3));
});
test('the replay keeps its fallback coin flat through every bounce with or without reduced motion',()=>{
 const scene=new THREE.Scene(),site=createSkippingSite(THREE,{scene});
 try{
  assert.equal(site.applyEvent(event),true);
  const replay=scene.getObjectByName('OseySkippingReplay-try-1');
  const coin=replay.getObjectByName('OseySkippingFallbackCoin');
  const projectile=replay.getObjectByName('OseySkippingCoin');
  const impacts=skippingImpactPoints(event);
  for(const reduced of [false,true]){
   let previousTravel=0;
   for(const age of [.43,...impacts.flatMap((impact:{age:number})=>[impact.age-.12,impact.age])]){
    site.update(event.at+age,{reduced});
    const up=new THREE.Vector3(0,1,0).applyQuaternion(coin.getWorldQuaternion(new THREE.Quaternion()));
    assert.ok(Math.abs(up.y)>.999,'the coin face remains horizontal during flight and at impact');
    const sample=sampleSkippingReplay(event,age);
    assert.ok(projectile.position.distanceTo(new THREE.Vector3(sample.x,sample.y,sample.z))<1e-8);
    assert.ok(sample.travel>previousTravel,'every hop advances the coin toward the next impact');
    previousTravel=sample.travel;
   }
  }
 }finally{site.dispose();}
});
test('skipping scene deduplicates shared throws, keeps resources bounded and disposes once',()=>{
 const scene=new THREE.Scene();const site=createSkippingSite(THREE,{scene});
 assert.equal(site.applyEvent(event),true);assert.equal(site.applyEvent(event),false);
 site.setAim({spot:event.spot,aim:.4,active:true});site.update(101,{reduced:false});
 const first=scene.getObjectByName('OseySkippingReplay-try-1');assert.ok(first?.visible);
 const before=new Set();scene.traverse((node:any)=>{if(node.geometry)before.add(node.geometry);});
 for(let i=0;i<120;i++)site.update(100+i/30,{reduced:i>60});
 const after=new Set();scene.traverse((node:any)=>{if(node.geometry)after.add(node.geometry);});assert.equal(after.size,before.size);
 assert.equal(site.applyEvent({...event,id:'bad',distance:Infinity}),false);
 site.dispose();site.dispose();assert.equal(scene.getObjectByName('OseySkippingSite'),undefined);assert.deepEqual(site.getTargets(),[]);assert.equal(site.getInteraction(event.spot),null);
});

test('all six canonical shore spots accept throws, reject forged anchors and aim right on screen',()=>{
 const scene=new THREE.Scene(),site=createSkippingSite(THREE,{scene});
 try {
  assert.equal(site.getTargets().length,6);
  for(let i=0;i<6;i++){
   const spot={id:'skip-'+i,x:12+i*3,z:2.4,rotation:Math.PI};
   assert.equal(site.applyEvent({...event,id:'canonical-'+i,spot}),true);
   const straight=sampleSkippingReplay({...event,spot,aim:0},2),right=sampleSkippingReplay({...event,spot,aim:.8},2);
   assert.ok(right.x>straight.x);
  }
  assert.equal(site.applyEvent({...event,id:'forged',spot:{id:'skip-5',x:12,z:2.4,rotation:Math.PI}}),false);
 }finally{site.dispose();}
});
test('late join and a long frame gap do not replay a storm of old splash sounds',()=>{
 const hits:any[]=[],scene=new THREE.Scene(),site=createSkippingSite(THREE,{scene,onSplash:(v:any)=>hits.push(v)});
 try{
  site.applyEvent({...event,spot:{id:'skip-0',x:12,z:2.4,rotation:Math.PI}});site.update(104.2);assert.ok(hits.length<=1);
  const count=hits.length;site.update(104.21);assert.equal(hits.length,count);
 }finally{site.dispose();}
});
test('an injected coin load resolving after disposal releases only newly loaded resources exactly once',async()=>{
 let resolve!:(v:any)=>void;const delayed=new Promise(yes=>resolve=yes),scene=new THREE.Scene();
 const site=createSkippingSite(THREE,{scene,loadCoin:()=>delayed});site.applyEvent({...event,spot:{id:'skip-0',x:12,z:2.4,rotation:Math.PI}});
 const old=new Map<any,number>();scene.traverse((node:any)=>{for(const item of [node.geometry,...(Array.isArray(node.material)?node.material:node.material?[node.material]:[])])if(item&&!old.has(item)){old.set(item,0);item.addEventListener('dispose',()=>old.set(item,old.get(item)!+1));}});
 site.dispose();
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(.1,1,1),new THREE.MeshStandardMaterial()),fresh=new Map<any,number>();
 for(const item of [mesh.geometry,mesh.material]){fresh.set(item,0);item.addEventListener('dispose',()=>fresh.set(item,fresh.get(item)!+1));}
 resolve({scene:mesh});for(let i=0;i<8;i++)await Promise.resolve();
 assert.ok([...old.values()].every(value=>value===1));assert.ok([...fresh.values()].every(value=>value===1));site.dispose();assert.ok([...fresh.values()].every(value=>value===1));
});

test('the actual Bitcoin GLB loads lazily, fits the replay coin and stays hidden for practice pebbles',async()=>{
 const {readFile}=await import('node:fs/promises');
 // @ts-expect-error Bundled browser loader.
 const {GLTFLoader}=await import('../public/sea/vendor/GLTFLoader.js');
 const loader=new GLTFLoader();loader.register(()=>({name:'NODE_TEXTURE',loadTexture:()=>Promise.resolve(new THREE.Texture())}));
 const bytes=await readFile(new URL('../public/sea/assets/bitcoin-reward/bitcoin-coin.glb',import.meta.url));
 const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 let resolve!:(value:any)=>void,loads=0;const delayed=new Promise(yes=>resolve=yes),scene=new THREE.Scene();
 const site=createSkippingSite(THREE,{scene,loadCoin:()=>{loads++;return delayed;}});
 try{
  site.applyEvent({...event,id:'practice',mode:'practice'});await Promise.resolve();assert.equal(loads,0);
  site.applyEvent({...event,id:'coin',mode:'coin'});await Promise.resolve();assert.equal(loads,1);resolve(gltf);for(let i=0;i<12;i++)await Promise.resolve();
  const coin=scene.getObjectByName('OseySkippingReplay-coin'),practice=scene.getObjectByName('OseySkippingReplay-practice');
  const model=coin.getObjectByName('OseySkippingBitcoinModel');assert.ok(model?.visible,'a coin-mode replay uses the real Bitcoin model');
  assert.equal(practice.getObjectByName('OseySkippingBitcoinModel').visible,false,'lazy completion cannot put Bitcoin models on practice stones');
  const pebble=practice.getObjectByName('OseySkippingPebble');assert.equal(pebble.visible,true);assert.equal(pebble.material.transparent,false);assert.equal(pebble.material.opacity,1);
  const bounds=new THREE.Box3().setFromObject(model,true),size=bounds.getSize(new THREE.Vector3());assert.ok(Math.max(size.x,size.y,size.z)>.30&&Math.max(size.x,size.y,size.z)<.34);
  assert.equal(coin.getObjectByName('OseySkippingFallbackCoin').visible,false);
  for(const age of [.5,1.3,2.7,4.1]){
   site.update(event.at+age);
   scene.updateMatrixWorld(true);
   bounds.setFromObject(model,true).getSize(size);
   assert.ok(size.y<.10&&size.x>.24&&size.z>.24,'the loaded Bitcoin model stays flat as it spins in its own plane');
  }
  assert.equal(practice.getObjectByName('OseySkippingBitcoinModel').visible,false);assert.equal(pebble.visible,true);
 }finally{site.dispose();}
});

test('a live friend challenge renders the actual throw as a pebble',()=>{
 const scene=new THREE.Scene(),site=createSkippingSite(THREE,{scene});
 try{
  assert.equal(site.applyEvent({...event,id:'challenge',mode:'challenge'}),true);
  site.update(event.at+1);
  const replay=scene.getObjectByName('OseySkippingReplay-challenge');
  assert.equal(replay?.getObjectByName('OseySkippingPebble')?.visible,true);
  assert.equal(replay?.getObjectByName('OseySkippingFallbackCoin')?.visible,false);
 }finally{site.dispose();}
});

import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Vendored browser Three.js.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error The production browser module has no TypeScript declarations.
const rewardModule = await import('../public/sea/bitcoin-reward.js').catch(() => ({}));
// @ts-expect-error The production browser module has no TypeScript declarations.
import { createMiningSite } from '../public/sea/mining-site.js';

function template(axis = 'x') {
  const scene = new T.Group(), texture = new T.Texture();
  const material = new T.MeshStandardMaterial({ map:texture, metalness:.84, roughness:.24, opacity:.72, transparent:true, depthWrite:false });
  const dimensions = axis === 'x' ? [.27,1,1] : axis === 'y' ? [1,.27,1] : [1,1,.27];
  const geometry = new T.BoxGeometry(...dimensions), mesh = new T.Mesh(geometry,material);
  mesh.position.set(.3,-.2,.1); scene.add(mesh);
  return { scene, mesh, material, geometry, texture };
}

function fixture(options: Record<string,any> = {}) {
  assert.equal(typeof rewardModule.createBitcoinReward,'function','the mining reward must have a real GLB effect controller');
  const parent = new T.Group();
  const controller = rewardModule.createBitcoinReward(T,{ parent,...options });
  const effect = () => parent.getObjectByName('OseyBitcoinReward');
  const model = () => parent.getObjectByName('OseyBitcoinRewardModel');
  const sparkles = () => parent.getObjectByName('OseyBitcoinRewardSparkles');
  return { parent, controller, effect, model, sparkles };
}

test('the reward stays absent until a confirmed play and never reacts to action progress or cancellation', () => {
  const f=fixture({ template:template() });
  try {
    for(const time of [0,1,8,30]) f.controller.update(time,{ reduced:false });
    assert.equal(f.controller.isActive(),false);
    assert.equal(f.effect().visible,false);
    for(const invalid of ['',null,{},'x'.repeat(300)]) assert.equal(f.controller.play(invalid,31),false);
    assert.equal(f.controller.play('confirmed',NaN),false);
    assert.equal(f.effect().visible,false);
  } finally { f.controller.dispose(); }
});

test('a confirmed reward signals its first visible pose once after the coin loads', async () => {
  let resolve: (value:any)=>void = ()=>{};
  const appeared: Array<{id:string;visible:boolean}> = [];
  const f=fixture({loader:{loadAsync:()=>new Promise(value=>{resolve=value;})},onAppear:(id:string)=>appeared.push({id,visible:f.effect().visible})});
  try {
    assert.equal(f.controller.play('mining-receipt',0),true);
    f.controller.update(.3);
    assert.deepEqual(appeared,[]);
    resolve(template());
    assert.equal(await f.controller.ready,true);
    assert.deepEqual(appeared,[{id:'mining-receipt',visible:true}]);
    f.controller.update(5);
    assert.equal(f.controller.play('mining-receipt',5),false);
    assert.equal(appeared.length,1);
  } finally { f.controller.dispose(); }
});

for(const axis of ['x','y','z']) test('the '+axis+'-thin GLB is centered with an upright half-metre face and bounded depth', () => {
  const f=fixture({ template:template(axis) });
  try {
    f.parent.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(f.model(),true), size=box.getSize(new T.Vector3()), center=box.getCenter(new T.Vector3());
    assert.ok(center.length()<.00001,'off-center input must not orbit around its export origin');
    assert.ok(size.x>=.48&&size.x<=.55&&size.y>=.48&&size.y<=.55,'the broad axes are an upright coin face');
    assert.ok(size.z>.015&&size.z<=.09,'real edge geometry remains visible without becoming a barrel');
  } finally { f.controller.dispose(); }
});

test('identical nonces and overlapping grants cannot stack or restart the one reusable coin', () => {
  const f=fixture({ template:template() });
  try {
    assert.equal(f.controller.play('first',10),true);
    const object=f.model(); f.controller.update(10.7);
    assert.equal(f.controller.play('first',10.7),false);
    assert.equal(f.controller.play('other',10.7),false);
    f.controller.update(14.1);
    assert.equal(f.controller.isActive(),false);
    assert.equal(f.controller.play('first',14.1),false,'an old callback must stay deduplicated after the effect');
    assert.equal(f.controller.play('next',14.1),true);
    assert.equal(f.model(),object,'replay reuses the same imported coin');
    assert.equal(f.parent.children.length,1);
  } finally { f.controller.dispose(); }
});

test('the coin rises from ore into a clear elevated hold beside the working avatar and finishes within four seconds', () => {
  const f=fixture({ template:template() });
  try {
    f.controller.play('confirmed',10);
    const initial=f.effect().position.clone(), initialRotation=f.effect().rotation.y;
    assert.ok(initial.y>=.48&&initial.y<=.55);
    f.controller.update(11.2);
    assert.notEqual(f.effect().rotation.y,initialRotation);
    f.parent.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(f.model(),true);
    assert.ok(box.min.y>1.35&&box.max.y<2.1,'the actual coin clears the crowded torso view while staying near the ore');
    assert.ok(box.min.x>.35&&box.max.x<1.1,'the full coin holds beside the ore center rather than over the miner');
    f.controller.update(14);
    assert.equal(f.effect().visible,false);
    assert.equal(f.controller.isActive(),false);
  } finally { f.controller.dispose(); }
});

test('reduced motion keeps one static readable coin for three seconds without sparkles or spin', () => {
  const f=fixture({ template:template() });
  try {
    f.controller.play('confirmed',10,true);
    const position=f.effect().position.clone(), rotation=f.effect().quaternion.clone(), scale=f.effect().scale.clone();
    f.parent.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(f.model(),true);
    assert.ok(bounds.min.y>1.35&&bounds.min.x>.35,'the reduced-motion coin retains the same clear elevated placement');
    for(const time of [10.2,11.6,12.9]) {
      f.controller.update(time,{reduced:true});
      assert.ok(f.effect().position.distanceTo(position)<.000001);
      assert.ok(f.effect().quaternion.angleTo(rotation)<.000001);
      assert.ok(f.effect().scale.distanceTo(scale)<.000001);
      assert.equal(f.sparkles().visible,false);
    }
    f.controller.update(13,{reduced:true}); assert.equal(f.effect().visible,false);
  } finally { f.controller.dispose(); }
});

test('one gentle turn exposes both coin faces before settling toward the viewer for the hold', () => {
  const f=fixture({template:template()});
  try {
    f.controller.update(10,{viewer:{x:0,z:2}});f.controller.play('confirmed',10);
    let backExposure=1,previous=f.effect().rotation.y,maximumStep=0,settled:any=null;
    for(let frame=1;frame<=162;frame++){
      f.controller.update(10+frame/60);
      const turn=f.effect().rotation.y;
      backExposure=Math.min(backExposure,Math.cos(turn));
      maximumStep=Math.max(maximumStep,Math.abs(turn-previous));previous=turn;
      if(frame===108)settled=f.effect().quaternion.clone();
    }
    assert.ok(backExposure<-.98,'the turn must visibly show the actual reverse face');
    assert.ok(previous>6.1&&previous<6.4,'the coin makes one full turn without spinning repeatedly');
    assert.ok(maximumStep<.14,'easing must keep the turn gentle at sixty frames per second');
    assert.ok(Math.cos(previous)>.999,'the readable front settles toward the captured viewer');
    assert.ok(f.effect().quaternion.angleTo(settled)<.000001,'the front remains settled during the readable hold');
  } finally { f.controller.dispose(); }
});

test('one pending confirmation starts when its GLB arrives and duplicate callbacks do not reload it', async () => {
  let resolve: (value:any)=>void=()=>{}, loads=0;
  const loaded=template(), promise=new Promise(value=>{resolve=value;});
  const f=fixture({loader:{loadAsync(url:string){loads++;assert.equal(url,'/sea/assets/bitcoin-reward/bitcoin-coin.glb');return promise;}}});
  try {
    assert.equal(f.controller.play('confirmed',10),true);
    assert.equal(f.controller.play('confirmed',10.1),false);
    assert.equal(f.controller.play('second',10.2),false);
    f.controller.update(15);
    assert.equal(f.controller.isActive(),false,'an unloaded reward is not an invisible active animation');
    resolve(loaded); assert.equal(await f.controller.ready,true);
    assert.equal(loads,1); assert.equal(f.controller.isActive(),true);
    f.controller.update(15.2); assert.equal(f.effect().visible,true,'download time does not consume the effect');
    f.controller.update(19); assert.equal(f.effect().visible,false);
  } finally { f.controller.dispose(); }
});

test('an asset failure settles quietly and cannot prevent the mining scene from updating', async () => {
  const f=fixture({loader:{loadAsync:async()=>{throw new Error('offline');}}});
  try {
    assert.equal(f.controller.play('confirmed',10),true);
    assert.equal(await f.controller.ready,false);
    assert.doesNotThrow(()=>f.controller.update(20));
    assert.equal(f.controller.isActive(),false);
    assert.equal(f.parent.children.length,0);
  } finally { f.controller.dispose(); }
});

test('a later genuine reward retries one failed asset download without replaying the failed nonce or retrying on updates', async () => {
  let loads=0;
  const f=fixture({loader:{loadAsync:async()=>{
    if(++loads===1)throw new Error('temporary network error');
    return template();
  }}});
  try {
    assert.equal(f.controller.play('first-confirmed',10),true);
    assert.equal(await f.controller.ready,false);
    for(const time of [11,15,20])f.controller.update(time);
    assert.equal(loads,1,'render updates must never retry a failed download');
    assert.equal(f.controller.play('first-confirmed',21),false,'a failed effect must not make its confirmed nonce replayable');
    assert.equal(f.controller.play('new-confirmed',22),true);
    assert.equal(await f.controller.ready,true);
    assert.equal(loads,2,'only the later confirmed reward may start the next download');
    assert.equal(f.controller.isActive(),true);
    assert.equal(f.controller.play('new-confirmed',22.1),false);
    f.controller.update(26); assert.equal(f.effect().visible,false);
    assert.equal(loads,2);
  } finally { f.controller.dispose(); }
});

test('fading preserves the GLB PBR maps, material values and original opacity across replay', () => {
  const source=template(), f=fixture({template:source});
  try {
    let material:any; f.model().traverse((node:any)=>{if(node.isMesh)material=node.material;});
    assert.equal(material.map,source.texture); assert.equal(material.metalness,.84); assert.equal(material.roughness,.24);
    f.controller.play('first',10); f.controller.update(13.35);
    assert.ok(material.opacity>0&&material.opacity<.72); assert.equal(source.material.opacity,.72);
    f.controller.update(14.1); f.controller.play('second',14.1);
    assert.equal(material.opacity,.72,'replay restores the real material opacity rather than forcing opaque gold');
    assert.equal(material.map,source.texture); assert.equal(material.roughness,.24);
  } finally { f.controller.dispose(); }
});

test('the generated coin keeps its PBR maps and shares one owned studio reflection that lights gold without changing the scene', () => {
  const source=template(), second=new T.MeshStandardMaterial({color:0xd6a246,metalness:1,roughness:.27});
  const normalMap=new T.Texture(), roughnessMap=new T.Texture(), metalnessMap=new T.Texture();
  Object.assign(source.material,{normalMap,roughnessMap,metalnessMap});
  source.scene.add(new T.Mesh(source.geometry,second));
  const f=fixture({template:source}); let reflection:any,disposals=0;
  try {
    const materials:any[]=[];f.model().traverse((node:any)=>{if(node.isMesh)materials.push(node.material);});
    reflection=materials[0].envMap;
    assert.ok(reflection?.isTexture,'metal gold needs a material reflection when the beach has no environment');
    assert.ok(materials.every(material=>material.envMap===reflection),'all coin primitives share one reflection');
    assert.ok(materials.every(material=>material.envMapIntensity>=.7&&material.envMapIntensity<=1.5),'gold keeps a controlled studio light level');
    assert.equal(materials[0].map,source.texture);assert.equal(materials[0].normalMap,normalMap);
    assert.equal(materials[0].roughnessMap,roughnessMap);assert.equal(materials[0].metalnessMap,metalnessMap);
    assert.equal(source.material.envMap,null);assert.equal(second.envMap,null);
    assert.equal(f.parent.environment,undefined,'the reflection belongs to the coin rather than the scene');
    assert.equal(reflection.mapping,T.EquirectangularReflectionMapping);assert.equal(reflection.colorSpace,T.SRGBColorSpace);
    const pixels=Array.from(reflection.image.data) as number[];
    assert.ok(Math.max(...pixels)>230&&Math.min(...pixels)<150,'broad light and darker reflected areas keep gold relief visible');
    reflection.addEventListener('dispose',()=>disposals++);
  } finally { f.controller.dispose();f.controller.dispose(); }
  assert.equal(disposals,1,'the shared reflection is disposed exactly once');
});

test('disposal frees owned GLB resources exactly once and rejects a late loader result without adding a coin', async () => {
  const loaded=template(), counts={geometry:0,material:0,texture:0};
  loaded.geometry.addEventListener('dispose',()=>counts.geometry++); loaded.material.addEventListener('dispose',()=>counts.material++); loaded.texture.addEventListener('dispose',()=>counts.texture++);
  let resolve:(value:any)=>void=()=>{};
  const f=fixture({loader:{loadAsync:()=>new Promise(value=>{resolve=value;})}});
  f.controller.play('confirmed',10); const ready=f.controller.ready;
  f.controller.dispose(); f.controller.dispose(); resolve(loaded);
  assert.equal(await ready,false); assert.equal(f.parent.children.length,0);
  assert.deepEqual(counts,{geometry:1,material:1,texture:1});
  assert.equal(f.controller.play('late',20),false);
});

test('the mining-site integration hides its guide during a confirmed coin without adding targets or colliders', async () => {
  const scene=new T.Scene(), site=createMiningSite(T,{scene,groundHeightAt:()=>0,bitcoinReward:{template:template()}});
  try {
    const targets=site.getTargets(), obstacles=site.getObstacles();
    assert.equal(site.celebrateReward('confirmed',10),true);
    site.update(11,.016,{});
    assert.equal(scene.getObjectByName('OseyMiningRockGuide').visible,false);
    scene.updateMatrixWorld(true);
    targets[0].updateWorldMatrix(true,false);
    const oreBounds=new T.Box3().setFromBufferAttribute(targets[0].geometry.attributes.position).applyMatrix4(targets[0].matrixWorld);
    const coinBounds=new T.Box3().setFromObject(scene.getObjectByName('OseyBitcoinRewardModel'),true);
    assert.ok(coinBounds.min.y>oreBounds.max.y+.5,'the real held coin has clear air above the actual ore surface');
    assert.deepEqual(site.getTargets(),targets); assert.deepEqual(site.getObstacles(),obstacles);
    site.update(15,.016,{}); assert.equal(scene.getObjectByName('OseyMiningRockGuide').visible,true);
  } finally { site.dispose(); }
});

test('confirmed pickup lands before hand contact, follows the hand, and never replays a receipt',()=>{
  const f=fixture({template:template()}),actor=new T.Group(),hand=new T.Object3D();actor.add(hand);hand.position.set(-.14,.075,.36);
  const pickup={actor,hand,canContinue:()=>true};
  try{
    assert.equal(f.controller.play('pickup',10,false,pickup),true);
    assert.equal(typeof f.controller.pickupProgress,'function');
    f.controller.update(11.1);assert.ok(f.effect().position.distanceTo(new T.Vector3(-.14,.075,.36))<.001,'The coin must land at the reachable floor point');
    assert.ok(f.controller.pickupProgress(11.1)>0);
    f.controller.update(12.5);assert.ok(f.effect().position.distanceTo(hand.position)<.001,'The coin stays on the actual palm after contact');
    hand.position.set(-.20,.70,.35);f.controller.update(13.2);assert.ok(f.effect().position.distanceTo(hand.position)<.001,'A held coin follows the rising hand');
    f.controller.update(14.5);assert.equal(f.controller.isActive(),false);assert.equal(f.controller.play('pickup',15,false,pickup),false);
  }finally{f.controller.dispose();}
});

test('moving away cancels cosmetic pickup without making its receipt replayable',()=>{
  const f=fixture({template:template()}),actor=new T.Group(),hand=new T.Object3D();actor.add(hand);let allowed=true;
  try{
    f.controller.play('cancel-pickup',0,false,{actor,hand,canContinue:()=>allowed});
    allowed=false;f.controller.update(1);
    assert.equal(f.controller.pickupProgress(1),undefined);assert.equal(f.controller.isActive(),false);
    assert.equal(f.controller.play('cancel-pickup',5),false);
  }finally{f.controller.dispose();}
});

test('a confirmed pickup receipt cannot replay after more than ninety-six later receipts',()=>{
 const f=fixture({template:template()});
 try{
  f.controller.play('first-receipt',0);f.controller.update(5);
  for(let i=1;i<=100;i++){f.controller.play('later-'+i,i*5);f.controller.update(i*5+4);}
  assert.equal(f.controller.play('first-receipt',510),false,'Receipt deduplication lasts for the whole controller lifetime');
 }finally{f.controller.dispose();}
});

test('the landed pickup coin rests above the floor for every captured viewer yaw',()=>{
 const f=fixture({template:template()}),actor=new T.Group(),hand=new T.Object3D();actor.add(hand);
 try{
  for(let i=0;i<8;i++){
   const yaw=i*Math.PI/4,time=i*6;
   f.controller.update(time,{viewer:{x:Math.sin(yaw)*2,z:Math.cos(yaw)*2}});
   f.controller.play('yaw-'+i,time,false,{actor,hand,canContinue:()=>true});f.controller.update(time+1.2);f.parent.updateMatrixWorld(true);
   const box=new T.Box3().setFromObject(f.model(),true);
   assert.ok(box.min.y>=-.005&&box.min.y<=.025,'The coin edge must touch the floor without sinking at yaw '+yaw+': '+box.min.y);
   f.controller.update(time+5);
  }
 }finally{f.controller.dispose();}
});

test('a pending pickup invalidated while loading cannot resurrect when the actor returns before the GLB resolves',async()=>{
 let resolve:(value:any)=>void=()=>{},allowed=true,appearances=0;
 const f=fixture({loader:{loadAsync:()=>new Promise(value=>{resolve=value;})},onAppear:()=>{appearances++;}}),actor=new T.Group(),hand=new T.Object3D();actor.add(hand);
 try{
  assert.equal(f.controller.play('loading-cancel',0,false,{actor,hand,canContinue:()=>allowed}),true);
  allowed=false;f.controller.update(.3);allowed=true;f.controller.update(.4);
  resolve(template());assert.equal(await f.controller.ready,true);f.controller.update(.5);
  assert.equal(f.controller.isActive(),false,'Returning to idle must not restart a pending receipt');
  assert.equal(f.controller.pickupProgress(.5),undefined);assert.equal(f.effect().visible,false);
  assert.equal(f.controller.play('loading-cancel',10),false,'The cancelled receipt remains consumed');
  assert.equal(appearances,0);
 }finally{f.controller.dispose();}
});

test('a pickup receipt arriving during an interruption is consumed without starting a delayed load',()=>{
 let loads=0,allowed=false;const actor=new T.Group(),hand=new T.Object3D();actor.add(hand);
 const f=fixture({loader:{loadAsync:async()=>{loads++;return template();}}});
 try{
  assert.equal(f.controller.play('already-interrupted',0,false,{actor,hand,canContinue:()=>allowed}),false);
  allowed=true;f.controller.update(1);assert.equal(loads,0);assert.equal(f.controller.isActive(),false);
  assert.equal(f.controller.play('already-interrupted',5,false,{actor,hand,canContinue:()=>allowed}),false);
 }finally{f.controller.dispose();}
});


test('pickup air spin turns once before the unchanged landing and stays still for reduced motion',()=>{
 const actor=new T.Group(),hand=new T.Object3D();actor.add(hand);const f=fixture({template:template()});
 try{
  f.controller.play('air-spin',0,false,{actor,hand,canContinue:()=>true});const start=f.effect().rotation.y;
  f.controller.update(.5);assert.ok(Math.abs(f.effect().rotation.y-start-Math.PI)<.001,'The air spin shows the opposite face at the apex');
  f.controller.update(1);assert.ok(Math.abs(f.effect().rotation.y-start-Math.PI*2)<.001,'Exactly one spin is complete at landing');
  const landed=f.effect().quaternion.clone();f.controller.update(1.5);assert.ok(f.effect().quaternion.angleTo(landed)<.000001,'The landed coin stops spinning before the reach');
  f.controller.update(5);f.controller.play('reduced-air',6,true,{actor,hand,canContinue:()=>true});const reducedStart=f.effect().quaternion.clone();f.controller.update(6.5);
  assert.ok(f.effect().quaternion.angleTo(reducedStart)<.000001,'Reduced motion adds neither air spin nor arc');assert.ok(f.effect().position.y<.73);
 }finally{f.controller.dispose();}
});

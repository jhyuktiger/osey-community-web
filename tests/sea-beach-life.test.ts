import test from 'node:test';
import assert from 'node:assert/strict';
import * as beachModule from '../public/sea/beach-life.js';
// @ts-expect-error Vendored Three.js has no TypeScript declarations.
import * as THREE from '../public/sea/vendor/three.module.js';
import { groundHeightAt, isStandable } from '../public/sea/harbor-layout.js';
import { COMPANION_ASSETS } from '../public/sea/beach-companion-assets.js';
import { CREATURE_ROUTE_DURATIONS, creaturePosition } from '../public/sea/creature-motion.js';

function fixture() {
  assert.equal(typeof beachModule.createBeachLife, 'function', 'the beach has an interactive life module');
  const scene = new THREE.Scene();
  const controller = beachModule.createBeachLife(THREE, { scene, groundHeightAt, isStandable });
  const life = { ...controller, getPosition(id: unknown) { const point = controller.getPosition(id); assert.ok(point, `initialized ${String(id)} exists`); return point; } };
  return { scene, life, object(id: string) { return scene.getObjectByName(`beach-life-${id}`); } };
}
const ids = ['volleyball', 'dog', 'crab', 'sandcastle', 'bonfire'] as const;

test('the authoritative server can sample the same creature paths and short public effects without Three.js', () => {
  assert.equal(typeof beachModule.beachLifePosition, 'function');
  const sample = beachModule.beachLifePosition;
  assert.deepEqual(sample('dog', 0), { x: 3.6, z: 7 });
  assert.ok(Math.hypot(sample('dog', 17).x-3.6,sample('dog', 17).z-7)>1, 'the dog travels beyond its starting place');
  assert.deepEqual(sample('crab', 0), { x: -3.5, z: 1.85 });
  assert.equal(sample('unknown', 0), null);
  const pet = { type: 'beach-life', id: 'dog', action: 'pet', at: 17, x: 3.6, z: 5.8, rotation: 0 };
  assert.deepEqual(sample('dog', 19, pet), { x: 3.6, z: 5.8 });
  const kick = { type: 'beach-life', id: 'volleyball', action: 'kick', at: 100, x: 3.4, z: 4.4, rotation: 0 };
  assert.ok(Math.abs(sample('volleyball', 103, kick, { isStandable }).z - 6.56) < 1e-8);
  const f = fixture();
  try {
    for (const id of ['dog', 'crab'] as const) {
      for (const time of [0, 8, 17, 31]) {
        f.life.update(time, .016, {});
        const p = f.life.getPosition(id), server = sample(id, time);
        assert.equal(p.x, server.x); assert.equal(p.z, server.z);
      }
    }
  } finally { f.life.dispose(); }
});

test('the five beach activities are reachable and their static footprints leave the dock and bench approaches clear', () => {
  const f = fixture();
  try {
    assert.equal(f.life.getTargets().length, 5);
    for (const id of ids) {
      const p = f.life.getPosition(id);
      assert.ok(p && isStandable(p.x, p.z), `${id} is placed on clear sand`);
      assert.ok(Math.hypot(p.x - 1.8, p.z - 3.2) < 10, `${id} is discoverable near arrival`);
      assert.equal(f.object(id).userData.oseyBeachLifeId, id);
      assert.ok(f.object(id).userData.interactionRadius > 1);
    }
    const obstacles = f.life.getObstacles();
    assert.deepEqual(obstacles.map((p: any) => p.id).sort(), ['bonfire', 'crab', 'dog', 'sandcastle']);
    for (const obstacle of obstacles) assert.ok(obstacle.radius > .2 && obstacle.radius < 1);
    for (const id of ['dog','crab']) { const obstacle=obstacles.find((p:any)=>p.id===id); const position=f.life.getPosition(id); assert.ok(obstacle); assert.equal(obstacle.x,position.x); assert.equal(obstacle.z,position.z); assert.equal(obstacle.physical,true); }
  } finally { f.life.dispose(); }
});

test('creatures travel on clear sand with finite, time-based poses regardless of frame cadence', () => {
  const a = fixture(), b = fixture();
  try {
    const initialDog = a.life.getPosition('dog'), initialCrab = a.life.getPosition('crab');
    for (let i = 0; i <= 600; i++) {
      a.life.update(i * .5, .5, { mode: 'sunset', reduced: false });
      for (const id of ids) {
        const p = a.life.getPosition(id);
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
        assert.ok(isStandable(p.x, p.z), `${id} stays clear at ${i * .5}s`);
      }
    }
    a.life.update(7.5, .016, { mode: 'sunset' });
    b.life.update(7.5, 1, { mode: 'sunset' });
    for (const id of ['dog', 'crab']) {
      assert.deepEqual(a.life.getPosition(id), b.life.getPosition(id), `${id} shares a wall-clock path`);
      const original = id === 'dog' ? initialDog : initialCrab;
      assert.ok(Math.hypot(a.life.getPosition(id).x - original.x, a.life.getPosition(id).z - original.z) > .2);
    }
  } finally { a.life.dispose(); b.life.dispose(); }
});

test('proximity actions reject remote presses and emit small public events with no visitor data', () => {
  const f = fixture();
  try {
    f.life.update(100, .016, { mode: 'night' });
    assert.equal(f.life.getInteraction({ x: 30, z: 30 }), null);
    assert.equal(f.life.interact('dog', { position: { x: 30, z: 30 }, at: 100 }), false);
    for (const id of ids) {
      const p = f.life.getPosition(id), near = { x: p.x, z: p.z + .9 };
      assert.equal(f.life.getInteraction(near)?.id, id);
      const event = f.life.interact(id, { position: near, rotation: 0, at: 100, actionId: `test-${id}` });
      assert.ok(event && event.type === 'beach-life');
      assert.equal(event.id, id);
      assert.equal(event.actionId, `test-${id}`);
      assert.ok(JSON.stringify(event).length < 300);
      assert.equal(Object.hasOwn(event, 'position'), false);
      assert.equal(Object.hasOwn(event, 'nickname'), false);
    }
    assert.equal(f.life.interact('unknown', { position: { x: 0, z: 0 } }), false);
  } finally { f.life.dispose(); }
});

test('a kicked volleyball rolls and bounces, stays on safe sand, and peer echoes do not restart it', () => {
  const a = fixture(), b = fixture();
  try {
    a.life.update(100, .016, {}); b.life.update(100, .016, {});
    const start = a.life.getPosition('volleyball');
    const event = a.life.interact('volleyball', { position: { x: start.x, z: start.z + .8 }, at: 100, actionId: 'kick-1' });
    assert.ok(event);
    assert.equal(b.life.applyAction(event), true);
    assert.equal(a.life.applyAction(event), false, 'the originating peer ignores its own echo');
    a.life.update(100.7, .016, {}); b.life.update(100.7, .3, {});
    const bounced = a.life.getPosition('volleyball');
    assert.ok(Math.hypot(bounced.x - start.x, bounced.z - start.z) > .3);
    assert.ok(bounced.y > groundHeightAt(bounced.x, bounced.z) + .3);
    assert.deepEqual(bounced, b.life.getPosition('volleyball'));
    assert.equal(b.life.applyAction(event), false);
    for (let i = 1; i <= 100; i++) {
      const p = a.life.getPosition('volleyball');
      a.life.interact('volleyball', { position: { x: p.x - .5, z: p.z + .5 }, at: 105 + i * 5 });
      a.life.update(109 + i * 5, .016, {});
      const after = a.life.getPosition('volleyball');
      assert.ok(isStandable(after.x, after.z));
      assert.ok(Math.hypot(after.x - start.x, after.z - start.z) <= 3.5, 'the toy remains discoverable');
    }
  } finally { a.life.dispose(); b.life.dispose(); }
});

test('the fire lights only at night and reduced motion keeps secondary animation steady', () => {
  const f = fixture();
  try {
    const flame = f.scene.getObjectByName('beach-bonfire-flame');
    const light = f.scene.getObjectByName('beach-bonfire-light');
    const firePosition = f.life.getPosition('bonfire');
    for (const mode of ['day', 'sunset']) {
      f.life.update(20, .016, { mode });
      assert.equal(flame.visible, false); assert.equal(light.intensity, 0);
      assert.equal(f.life.interact('bonfire', { position: firePosition }), false);
    }
    f.life.update(21, .016, { mode: 'night', reduced: true });
    assert.equal(flame.visible, true); assert.ok(light.intensity > 0);
    const dogLeg = f.object('dog').getObjectByName('beach-dog-leg');
    const crabLeg = f.object('crab').getObjectByName('beach-crab-leg');
    const steadyLight = light.intensity, steadyScale = flame.scale.clone();
    f.life.update(1200, 10, { mode: 'night', reduced: true });
    assert.equal(dogLeg.rotation.x, 0); assert.equal(crabLeg.rotation.z, 0);
    assert.equal(light.intensity, steadyLight); assert.ok(flame.scale.equals(steadyScale));
  } finally { f.life.dispose(); }
});

test('public action validation rejects malformed and duplicate events', () => {
  const f = fixture();
  try {
    const p = f.life.getPosition('dog');
    const event = { type: 'beach-life', id: 'dog', action: 'pet', at: 100, x: p.x, z: p.z, rotation: 0, actionId: 'one' };
    assert.equal(f.life.applyAction({ ...event, x: NaN }), false);
    assert.equal(f.life.applyAction({ ...event, id: 'private-note' }), false);
    assert.equal(f.life.applyAction({ ...event, action: 'kick' }), false);
    assert.equal(f.life.applyAction({ ...event, x: 1000 }), false);
    assert.equal(f.life.applyAction(event), true);
    assert.equal(f.life.applyAction(event), false);
    f.life.update(NaN, Infinity, { playerPosition: { x: NaN, z: Infinity } });
    assert.ok(Number.isFinite(f.life.getPosition('dog').y));
  } finally { f.life.dispose(); }
});

test('creatures resume their stroll without jumping away after a nearby greeting', () => {
  const f = fixture();
  try {
    f.life.update(10, .016, {});
    for (const id of ['dog', 'crab']) {
      const p = f.life.getPosition(id);
      f.life.interact(id, { position: p, at: 10 });
    }
    for (const [id, end] of [['dog', 13.2], ['crab', 12.5]] as const) {
      f.life.update(end - .001, .016, {}); const before = f.life.getPosition(id);
      f.life.update(end + .001, .016, {}); const after = f.life.getPosition(id);
      assert.ok(Math.hypot(before.x - after.x, before.z - after.z) < .02, `${id} resumes without a teleport`);
    }
  } finally { f.life.dispose(); }
});

test('reduced motion preserves authoritative ball travel while suppressing its secondary roll rotation', () => {
  const f = fixture(), peer = fixture();
  try {
    f.life.update(100, .016, { reduced: true });
    const p = f.life.getPosition('volleyball');
    const event = f.life.interact('volleyball', { position: { x: p.x, z: p.z + .9 }, at: 100 });
    assert.ok(event); assert.equal(peer.life.applyAction(event), true);
    for (const time of [100.01, 100.4, 101.2, 102, 103]) {
      f.life.update(time, .016, { reduced: true }); peer.life.update(time, .016, { reduced: false });
      const actual = f.life.getPosition('volleyball');
      const server: { x: number; z: number } = beachModule.beachLifePosition('volleyball', time, event, { isStandable });
      const reducedServer: { x: number; z: number } = beachModule.beachLifePosition('volleyball', time, event, { isStandable, reduced: true });
      assert.deepEqual(reducedServer, server, 'reduced motion cannot change the server interaction point');
      assert.equal(actual.x, server.x); assert.equal(actual.z, server.z);
      assert.deepEqual(actual, peer.life.getPosition('volleyball'), 'all guests see the same physical trajectory');
    }
    assert.equal(f.object('volleyball').children[0].rotation.x, 0);
    assert.notEqual(peer.object('volleyball').children[0].rotation.x, 0);
  } finally { f.life.dispose(); peer.life.dispose(); }
});

test('reduced-motion creature interaction targets stay within authoritative server reach during strolling and recovery', () => {
  const f = fixture(), peer = fixture();
  try {
    for (const time of [0, 8, 17, 22, 31]) {
      f.life.update(time, .016, { reduced: true }); peer.life.update(time, .016, { reduced: false });
      for (const id of ['dog', 'crab'] as const) {
        const p = f.life.getPosition(id), server = beachModule.beachLifePosition(id, time);
        assert.equal(p.x, server.x); assert.equal(p.z, server.z);
        assert.deepEqual(beachModule.beachLifePosition(id, time, null, { reduced: true }), server);
        assert.deepEqual(p, peer.life.getPosition(id));
      }
    }
    f.life.update(17, .016, { reduced: true }); peer.life.update(17, .016, { reduced: false });
    const dog = f.life.getPosition('dog'), guest = { x: dog.x, z: dog.z + 1.45 };
    assert.equal(f.life.getInteraction(guest)?.id, 'dog');
    const serverDog = beachModule.beachLifePosition('dog', 17);
    assert.ok(Math.hypot(guest.x - serverDog.x, guest.z - serverDog.z) <= 1.65, 'an offered pet is within the server radius');
    const event = f.life.interact('dog', { position: guest, at: 17 });
    assert.ok(event); assert.equal(peer.life.applyAction(event), true);
    for (const time of [17.5, 20.2, 20.8, 22.3]) {
      f.life.update(time, .016, { reduced: true }); peer.life.update(time, .016, { reduced: false });
      const server: { x: number; z: number } = beachModule.beachLifePosition('dog', time, event);
      const actual = f.life.getPosition('dog');
      assert.equal(actual.x, server.x); assert.equal(actual.z, server.z);
      assert.deepEqual(actual, peer.life.getPosition('dog'));
    }
    assert.equal(f.object('dog').getObjectByName('beach-dog-hearts').visible, false);
    assert.equal(f.object('dog').getObjectByName('beach-dog-tail').rotation.z, 0);
  } finally { f.life.dispose(); peer.life.dispose(); }
});

test('sandcastle building and petting give brief visible responses without adding scene objects', () => {
  const f = fixture();
  try {
    f.life.update(10, .016, {});
    const castle = f.object('sandcastle'), dog = f.object('dog');
    const castleP = f.life.getPosition('sandcastle'), dogP = f.life.getPosition('dog');
    let count = 0; f.scene.traverse(() => count++);
    f.life.interact('sandcastle', { position: castleP, at: 10 });
    f.life.interact('dog', { position: dogP, at: 10 });
    f.life.update(10.4, .016, {});
    assert.equal(castle.getObjectByName('beach-sandcastle-fragile-tops').visible, false);
    assert.equal(dog.getObjectByName('beach-dog-hearts').visible, true);
    f.life.update(15, .016, {});
    assert.equal(castle.getObjectByName('beach-sandcastle-fragile-tops').visible, false);
    assert.equal(dog.getObjectByName('beach-dog-hearts').visible, false);
    f.life.update(56,.016,{});assert.equal(castle.getObjectByName('beach-sandcastle-fragile-tops').visible,true);
    let after = 0; f.scene.traverse(() => after++); assert.equal(after, count);
  } finally { f.life.dispose(); }
});

test('disposal releases owned shared resources once and leaves the host scene intact', () => {
  const f = fixture(), host = new THREE.Group(); f.scene.add(host);
  const geometries = new Set<any>(), materials = new Set<any>();
  f.scene.traverse((o: any) => { if (o.geometry) geometries.add(o.geometry); if (o.material) materials.add(o.material); });
  let geometryDisposed = 0, materialDisposed = 0;
  for (const g of geometries) g.addEventListener('dispose', () => geometryDisposed++);
  for (const m of materials) m.addEventListener('dispose', () => materialDisposed++);
  f.life.dispose(); f.life.dispose();
  assert.equal(geometryDisposed, geometries.size); assert.equal(materialDisposed, materials.size);
  assert.deepEqual(f.scene.children, [host]); assert.deepEqual(f.life.getTargets(), []);
  assert.equal(f.life.getInteraction({ x: 3, z: 4 }), null);
  assert.equal(f.life.interact('dog', { position: { x: 3, z: 4 } }), false);
  assert.equal(f.life.applyAction({}), false);
  f.life.update(100, .016, {});
});

test('the beach corgi has a low long body, short paws, upright ears and a white forehead blaze', () => {
  const f = fixture();
  try {
    const dog = f.object('dog');
    const body = dog.getObjectByName('beach-corgi-torso'), blaze = dog.getObjectByName('beach-corgi-blaze');
    assert.ok(body && blaze, 'the corgi has a rounded long torso and visible white blaze');
    const size = new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3());
    assert.ok(size.z > size.y * 2.1, 'the long low silhouette is visibly different from a tall dog');
    assert.equal(body.material.flatShading, false, 'rounded fur avoids the old polygonal appearance');
    const ears = ['beach-corgi-ear-left','beach-corgi-ear-right'].map(name => dog.getObjectByName(name));
    assert.ok(ears.every(Boolean));
    assert.ok(ears.every(ear => ear.position.y > .20), 'large ears sit upright on the head');
    const legs: any[] = []; dog.traverse((part: any) => { if (part.name === 'beach-dog-leg') legs.push(part); });
    assert.equal(legs.length, 4);
    assert.ok(legs.every(leg => leg.position.y < .20), 'four short legs hold the low body');
  } finally { f.life.dispose(); }
});

test('a whole corgi pet cycle keeps the neck and ears bounded instead of flipping at the middle',()=>{
  const f=fixture();
  try {
    for(let repeat=0;repeat<4;repeat++) {
      const at=100+repeat*8;f.life.update(at,.016,{});
      const point=f.life.getPosition('dog');
      assert.equal(f.life.applyAction({type:'beach-life',id:'dog',action:'pet',actionId:'neck-'+repeat,at,x:point.x,z:point.z,rotation:repeat%2?Math.PI-.001:-Math.PI+.001}),true);
      const head=f.object('dog').getObjectByName('beach-dog-head');
      for(let sample=0;sample<=200;sample++) {
        f.life.update(at+sample*.016,.016,{playerPosition:{x:point.x+.7,z:point.z-.5}});
        assert.ok(Math.abs(head.rotation.x)<=.14,'vertical neck pitch stays within eight degrees throughout the hold');
        assert.ok(Math.abs(head.rotation.y)<=.66,'the head never turns behind its shoulders');
        assert.ok(Math.abs(head.rotation.z)<=.10,'the happy tilt remains small');
        for(const name of ['beach-corgi-ear-left','beach-corgi-ear-right'])assert.ok(Math.abs(f.object('dog').getObjectByName(name).rotation.z)<=.30,'ear tilt cannot inherit an exploding easing value');
      }
    }
  } finally {f.life.dispose();}
});

test('pet entry and recovery turn the corgi body along the short arc without instant half turns',()=>{
  const f=fixture();
  try {
    const at=100;f.life.update(at,.016,{});const dog=f.object('dog'),point=f.life.getPosition('dog');
    let previous=dog.quaternion.clone();
    f.life.applyAction({type:'beach-life',id:'dog',action:'pet',actionId:'turn-pet',at,x:point.x,z:point.z,rotation:.05});
    for(let i=0;i<=280;i++) {
      f.life.update(at+i*.016,.016,{});
      assert.ok(previous.angleTo(dog.quaternion)<.20,'the torso turns over several frames, including the first and last pet frame');
      previous=dog.quaternion.clone();
    }
  } finally {f.life.dispose();}
});

function companionFixture(){
  const requests=new Map<string,{resolve:(value:any)=>void;reject:(error:Error)=>void}>(),ready=new Map<string,any>(),scene=new THREE.Scene();
  const life=beachModule.createBeachLife(THREE,{scene,groundHeightAt,isStandable,
    companionAssets:{volleyball:{kind:'ball',url:'fixture-ball.glb'},dog:{kind:'corgi',url:'fixture-corgi.glb'},crab:{kind:'crab',url:'fixture-crab.glb'}},
    loadCompanionAsset:(_url:string,id:string)=>new Promise((resolve,reject)=>requests.set(id,{resolve,reject})),
    onCompanionReady:(id:string,rig:any)=>{ready.set(id,rig);},
  } as any);
  return{scene,life,requests,ready,object:(id:string)=>scene.getObjectByName('beach-life-'+id)};
}
function companionTemplate(){
  const scene=new THREE.Group(),geometry=new THREE.BoxGeometry(.6,.7,1),texture=new THREE.Texture(),material=new THREE.MeshStandardMaterial({map:texture}),mesh=new THREE.Mesh(geometry,material);scene.add(mesh);return{scene,geometry,material,texture};
}
test('the generated corgi lengthens its visible stride during a faster stretch of roaming',async()=>{
 const scene=new THREE.Scene();
 const life=beachModule.createBeachLife(THREE,{scene,groundHeightAt,isStandable,
  companionAssets:{dog:COMPANION_ASSETS.dog},loadCompanionAsset:async()=>companionTemplate(),
 });
 try{
  await life.assetsReady;
  const leg=scene.getObjectByName('Companion-leg0');
  assert.ok(leg);
  const step=.02;
  let fastestTime=0,fastestSpeed=0;
  for(let t=0;t<CREATURE_ROUTE_DURATIONS.dog;t+=step){
   const a=creaturePosition('dog',t),b=creaturePosition('dog',t+step);
   const speed=Math.hypot(a.x-b.x,a.z-b.z)/step;
   if(speed>fastestSpeed){fastestSpeed=speed;fastestTime=t;}
  }
  assert.ok(fastestSpeed>.75);
  function peakStride(center:number){
   let peak=0;
   for(let offset=-.35;offset<=.35;offset+=step){
    life.update(center+offset,step,{});
    peak=Math.max(peak,Math.abs(leg.rotation.x));
   }
   return peak;
  }
  const walking=peakStride(4),trotting=peakStride(fastestTime);
  assert.ok(walking>.10&&trotting>walking*1.35,'the model visibly switches from walk to trot');
  life.update(fastestTime,step,{reduced:true});
  assert.equal(leg.rotation.x,0);
 }finally{life.dispose();}
});
async function settleCompanionLoads(){for(let i=0;i<16;i++)await Promise.resolve();}
test('real companion meshes replace only ready fallback visuals while shared movement, pet hearts and hit roots stay intact',async()=>{
 const f=companionFixture();try{
  await settleCompanionLoads();
  const body=f.object('dog').getObjectByName('beach-dog-body'),ball=f.object('volleyball').children[0],crab=f.object('crab').getObjectByName('beach-crab-body');
  assert.equal(body.visible,true);assert.equal(ball.visible,true);assert.equal(crab.visible,true);assert.equal(f.ready.size,0);
  for(const id of ['volleyball','dog','crab']){assert.ok(f.requests.has(id),'one real load per companion');f.requests.get(id)!.resolve(companionTemplate());}
  await f.life.assetsReady;assert.equal(f.ready.size,3);assert.equal(body.visible,false);assert.equal(ball.visible,false);assert.equal(crab.visible,false);
  assert.deepEqual(f.life.getTargets().map((item:any)=>item.userData.oseyBeachLifeId),['volleyball','dog','crab','sandcastle','bonfire']);
  f.life.update(100,.016,{mode:'night'});const dog=f.life.getPosition('dog')!;
  const pet={type:'beach-life',id:'dog',action:'pet',actionId:'asset-pet',at:100,x:dog.x,z:dog.z,rotation:.3};assert.equal(f.life.applyAction(pet),true);f.life.update(101.4,.016,{mode:'night',playerPosition:{x:dog.x,z:dog.z+1}});
  assert.deepEqual({x:f.life.getPosition('dog')!.x,z:f.life.getPosition('dog')!.z},{x:dog.x,z:dog.z});assert.equal(f.object('dog').getObjectByName('beach-dog-hearts').visible,true);
  const head=f.object('dog').getObjectByName('beach-dog-head');assert.ok(Math.abs(head.rotation.x)<.1&&Math.abs(head.rotation.y)<.5&&Math.abs(head.rotation.z)<.1);
  const point=f.life.getPosition('volleyball')!;const kick=f.life.interact('volleyball',{position:{x:point.x,z:point.z+.8},at:102});assert.ok(kick);f.life.update(102.7,.016,{});
  assert.ok(Math.abs(f.ready.get('volleyball').root.position.y-ball.position.y)<1e-8,'the GLB follows the existing bounce center');
  const ray=new THREE.Raycaster(new THREE.Vector3(0,2,0),new THREE.Vector3(0,-1,0));assert.deepEqual(ray.intersectObject(body,true),[],'invisible fallback geometry cannot remain a phantom hit target');
 }finally{f.life.dispose();}
});
test('generated corgi ears preserve their authored rest and respond to petting without saturating the profile limits',async()=>{
 const scene=new THREE.Scene();let rig:any;
 const life=beachModule.createBeachLife(THREE,{scene,groundHeightAt,isStandable,
  companionAssets:{dog:COMPANION_ASSETS.dog},loadCompanionAsset:async()=>companionTemplate(),
  onCompanionReady:(_id,ready)=>{rig=ready;},
 });
 try{
  await life.assetsReady;assert.ok(rig,'the current corgi profile installs');
  const ears=[0,1].map(index=>rig.root.getObjectByName('Companion-ear'+index));
  assert.ok(ears.every(Boolean),'the generated corgi exposes its inspected ear joints');
  life.update(100,.016,{});
  ears.forEach(ear=>assert.ok(Math.abs(ear.rotation.z)<1e-8,'procedural ear rest angles are not added to the authored mesh rest'));
  const point=life.getPosition('dog')!;
  assert.equal(life.applyAction({type:'beach-life',id:'dog',action:'pet',actionId:'generated-ear-response',at:100,x:point.x,z:point.z,rotation:0}),true);
  life.update(101.4,.016,{});
  assert.ok(ears[0].rotation.z>.06&&ears[1].rotation.z<-.06,'the stroke produces visible opposite ear tilts');
  ears.forEach(ear=>assert.ok(Math.abs(ear.rotation.z)<=.120001,'the generated profile retains its safe limits'));
  life.update(104,.016,{});
  ears.forEach(ear=>assert.ok(Math.abs(ear.rotation.z)<1e-8,'both ears return to their authored rest after the stroke'));
 }finally{life.dispose();}
});
test('a failed generated model leaves its functioning procedural companion visible',async()=>{
 const f=companionFixture();try{
  await settleCompanionLoads();assert.equal(f.requests.size,3);for(const pending of f.requests.values())pending.reject(Error('unavailable'));await f.life.assetsReady;
  assert.equal(f.ready.size,0);assert.equal(f.object('dog').getObjectByName('beach-dog-body').visible,true);assert.equal(f.object('crab').getObjectByName('beach-crab-body').visible,true);assert.equal(f.object('volleyball').children[0].visible,true);
  f.life.update(17,.016,{});const point=f.life.getPosition('dog')!;assert.ok(f.life.interact('dog',{position:{x:point.x,z:point.z+1},at:17}));
 }finally{f.life.dispose();}
});
test('disposing the beach during generated loads releases old and late model resources once without attaching late models',async()=>{
 const f=companionFixture();await settleCompanionLoads();assert.equal(f.requests.size,3);const counts=new Map<any,number>();
 const track=(item:any)=>{if(!counts.has(item)){counts.set(item,0);item.addEventListener('dispose',()=>counts.set(item,counts.get(item)!+1));}};
 f.scene.traverse((part:any)=>{if(part.geometry)track(part.geometry);for(const value of Array.isArray(part.material)?part.material:part.material?[part.material]:[])track(value);});
 const dog=f.object('dog'),before=dog.children.length;f.life.dispose();
 for(const pending of f.requests.values()){const template=companionTemplate();for(const item of [template.geometry,template.material,template.texture])track(item);pending.resolve(template);}
 await f.life.assetsReady;f.life.dispose();assert.equal(f.ready.size,0);assert.equal(dog.children.length,before);assert.equal(f.scene.getObjectByName('beach-life'),undefined);assert.ok([...counts.values()].every(value=>value===1),'all fallback and loaded resources have one owner and one disposal');
});


test('creature colliders follow the same public wall-clock position over repeated cycles', () => {
  const f=fixture(); try {
    for(let t=0;t<70;t+=.25){
      f.life.update(t,.25,{});
      for(const id of ['dog','crab']){const collider=f.life.getObstacles().find((entry:any)=>entry.id===id);const p=f.life.getPosition(id);
        assert.ok(collider);assert.equal(collider.x,p.x);assert.equal(collider.z,p.z);assert.equal(collider.physical,true);
      }
    }
  } finally {f.life.dispose();}
});

test('two clients sample authoritative stop clocks identically across frame rates, suspension and stale packets',async()=>{
  const {creatureClock,creaturePosition,planCreatureMotion}=await import('../public/sea/creature-motion.js');
  const a=fixture(),b=fixture();
  try {
    for(const id of ['dog','crab'] as const){
      const blocker=creaturePosition(id,7),state=planCreatureMotion(id,null,0,[blocker]);
      assert.equal(a.life.applyMotion({[id]:state}),true);assert.equal(b.life.applyMotion({[id]:state}),true);
      for(let time=0;time<105;time+=.23){
        a.life.update(time,.016,{});b.life.update(time,4,{});
        const expected=beachModule.beachLifePosition(id,time,null,{pathTime:creatureClock(state,time)});
        for(const life of [a.life,b.life]){const p=life.getPosition(id);assert.equal(p.x,expected.x);assert.equal(p.z,expected.z);}
      }
      const held=a.life.getPosition(id),resumed=planCreatureMotion(id,state,105,[]);
      assert.equal(a.life.applyMotion({[id]:resumed}),true);assert.equal(a.life.applyMotion({[id]:state}),false);
      a.life.update(105,1,{});assert.deepEqual(a.life.getPosition(id),held);
      const obj=a.object(id);
      assert.ok(obj); // Root facing and positions stay finite while a suspended frame skips the deadline.
      assert.ok(Number.isFinite(obj.rotation.y));
    }
  }finally{a.life.dispose();b.life.dispose();}
});

test('a stopped dog freezes gait and facing but its accepted pet lasts 3.2 real seconds',async()=>{
  const {creaturePosition,planCreatureMotion}=await import('../public/sea/creature-motion.js');
  const f=fixture();try{
    const initial={revision:1,phaseAt:4,clockAt:10,stopAt:10},point=creaturePosition('dog',4);
    f.life.applyMotion({dog:initial});f.life.update(20,.016,{});
    const heading=f.object('dog').rotation.y;
    f.life.update(80,60,{});assert.equal(f.object('dog').rotation.y,heading);
    const held=planCreatureMotion('dog',initial,80,[],83.2);
    f.life.applyMotion({dog:held});
    const event={type:'beach-life',id:'dog',action:'pet',actionId:'pet-clock',at:80,...point,rotation:0};
    assert.equal(f.life.applyAction(event),true);assert.equal(f.life.applyAction(event),false);
    for(const time of [80,81,83.19]){f.life.update(time,.016,{});assert.equal(f.life.getPosition('dog').x,point.x);assert.equal(f.life.getPosition('dog').z,point.z);assert.equal(f.scene.getObjectByName('beach-dog-hearts').visible,true);}
    f.life.update(83.2,.016,{});assert.equal(f.scene.getObjectByName('beach-dog-hearts').visible,false);
    assert.equal(f.life.getPosition('dog').x,point.x);assert.equal(f.life.getPosition('dog').z,point.z);
    f.life.update(84,.8,{});assert.notEqual(f.life.getPosition('dog').x,point.x);
  }finally{f.life.dispose();}
});

test('a complete reconnect snapshot establishes a fresh revision baseline for a recreated empty room',()=>{
 const f=fixture();try{
   const old={revision:99,phaseAt:4,clockAt:10,stopAt:10},fresh={revision:1,phaseAt:20,clockAt:20,stopAt:null};
   assert.equal(f.life.applyMotion({dog:old,crab:old}),true);
   assert.equal(f.life.applyMotion({dog:fresh}),false,'ordinary old packets are ignored');
   assert.equal(f.life.applyMotion({dog:fresh},true),false,'a partial snapshot cannot reset a baseline');
   assert.equal(f.life.applyMotion({dog:fresh,crab:fresh},true),true);
   f.life.update(21,.016,{});const expected=beachModule.beachLifePosition('dog',21);const p=f.life.getPosition('dog');
   assert.equal(p.x,expected.x);assert.equal(p.z,expected.z);
 }finally{f.life.dispose();}
});

test('server-authored shortened ball endpoints render identically and reject impossible endpoints',()=>{
 const a=fixture(),b=fixture();try{
   const event={type:'beach-life',id:'volleyball',action:'kick',actionId:'bounded-roll',at:2,x:3.4,z:4.4,rotation:0,endX:3.4,endZ:5.3};
   for(const life of [a.life,b.life])assert.equal(life.applyAction(event),true);
   for(const time of [2,2.1,3,4,5,100]){
     const expected=beachModule.beachLifePosition('volleyball',time,event,{isStandable});
     for(const life of [a.life,b.life]){life.update(time,.016,{});const p=life.getPosition('volleyball');assert.equal(p.x,expected.x);assert.equal(p.z,expected.z);}
   }
   for(const bad of [{endX:9},{endZ:9},{endZ:3},{endX:NaN},{endZ:undefined}])assert.equal(a.life.applyAction({...event,...bad,actionId:crypto.randomUUID(),at:101}),false);
 }finally{a.life.dispose();b.life.dispose();}
});


test('idle volleyball is motionless and castle stages persist then recover',()=>{
 const f=fixture();try{
  f.life.update(100,.016,{});const initial=f.life.getPosition('volleyball');
  f.life.update(104,.016,{});assert.deepEqual(f.life.getPosition('volleyball'),initial);
  const castle=f.object('sandcastle'),point=f.life.getPosition('sandcastle');
  for(let stage=1;stage<=3;stage++){const event=f.life.interact('sandcastle',{position:point,at:104+stage,actionId:`castle-${stage}`});assert.ok(event);f.life.update(104+stage,.016,{});assert.equal(castle.getObjectByName(['','beach-sandcastle-chips','beach-sandcastle-fragments','beach-sandcastle-rubble'][stage]).visible,true);}
  f.life.update(152,.016,{});assert.equal(castle.getObjectByName('beach-sandcastle-intact').visible,true);
 }finally{f.life.dispose();}
});

test('castle crumbles into distinct pieces in three shared stages and reduced motion settles immediately',()=>{
 const f=fixture();try{
  const root=f.object('sandcastle');const point=f.life.getPosition('sandcastle');
  const intact=root.getObjectByName('beach-sandcastle-intact'),tops=root.getObjectByName('beach-sandcastle-fragile-tops');
  const fragments=root.getObjectByName('beach-sandcastle-fragments'),rubble=root.getObjectByName('beach-sandcastle-rubble'),dust=root.getObjectByName('beach-sandcastle-dust');
  assert.ok(intact&&tops&&fragments&&rubble&&dust);
  const hit=(stage:number,time:number,reduced=false)=>{assert.ok(f.life.applyAction({type:'beach-life',id:'sandcastle',action:'build',at:time,x:point.x,z:point.z,rotation:0,stage,actionId:`stage-${stage}`}));f.life.update(time+.1,.016,{reduced});};
  hit(1,10);assert.equal(intact.visible,true);assert.equal(tops.visible,false);assert.equal(fragments.visible,false);assert.equal(dust.visible,true);
  hit(2,12);assert.equal(intact.visible,false);assert.equal(fragments.visible,true);assert.equal(rubble.visible,false);
  hit(3,14,true);assert.equal(fragments.visible,false);assert.equal(rubble.visible,true);assert.equal(dust.visible,false);assert.equal(rubble.position.y,0);
  f.life.update(60,.016,{});assert.equal(intact.visible,true);assert.equal(tops.visible,true);assert.equal(rubble.visible,false);
 }finally{f.life.dispose();}
});

import { BLOCK_VERIFICATION_NODES } from '../public/sea/block-verification.js';
import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Browser module is plain JavaScript, exercised directly at runtime.
import * as worldModule from '../public/sea/world.js';
// @ts-expect-error The vendored Three.js distribution does not include declarations.
import * as THREE from '../public/sea/vendor/three.module.js';
import { MINING_SITE,MINING_INSTALLATION,MINING_DURATION_MS } from '../public/sea/mining-rules.js';
import { HARBOR_SEATS, JUMP_DURATION, JUMP_TAKEOFF, JUMP_LANDING, SEAT_STEP_SPEED, EMOTES } from '../public/sea/harbor-actions.js';
import { BEACH_BOUNDS, PLAYER_CLEARANCE, groundHeightAt, isStandable, benchApproach } from '../public/sea/harbor-layout.js';
// @ts-expect-error Production pointer controls, integrated with the real world below.
import { bindSeaControls } from '../public/sea/controls.js';
import { SKIPPING_SPOTS,resolveSkippingThrow,sampleSkippingReplay } from '../public/sea/skipping-rules.js';
import { SLED_COURSE } from '../public/sea/sled-course.js';
import { sampleSledRace, SLED_COURSE_REVISION, SLED_RACE, type SledRace } from '../public/sea/sled-race.js';

type Pose = { x: number; z: number; rotation: number; moving: boolean };
const engine = worldModule as {
  SEA_WALK_SPEED: number;
  SEA_RUN_SPEED: number;
  createOseyWorld: (three: unknown, mount: unknown, callbacks: unknown) => any;
  cameraRelativeDirection: (x: number, z: number, yaw: number) => { x: number; z: number };
};

function fixture(options: {devicePixelRatio?: number; width?:number; height?:number; onPose?:(pose:Pose)=>void; onBeachAction?:(request:any)=>boolean} = {}) {
  const saved = new Map<string, PropertyDescriptor | undefined>();
  const setGlobal = (key: string, value: unknown) => {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  };
  const labels: string[] = [], poses: Pose[] = [];
  const animationCalls: { id: unknown; moving: boolean; motion: { distance: number; dt: number } | undefined }[] = [];
  const movementEvents: string[] = [];
  const sledFinishes: number[] = [];
  const actionSounds: { type: string; surface?: string; foot?: string }[] = [];
  const viewChanges: boolean[] = [], interactions: any[] = [], qualityReports: any[] = [], pixelRatios: number[] = [];
  const beachActions:any[]=[],miningRequests:any[]=[],miningCancels:any[]=[],miningFinished:any[]=[],miningProgress:any[]=[],navigationStarts:any[]=[],miningInfo:any[]=[];
  const frames = new Map<number, (time: number) => void>();
  const listeners = new Map<string, (event: any) => void>();
  const documentListeners = new Map<string, () => void>();
  let frameId = 0, timestamp = 1000, scene: any, camera: any;
  const mount = { isConnected: true, clientWidth: options.width??410, clientHeight: options.height??650,
    appendChild(node: any) { node.parentNode = this; }, removeChild(node: any) { node.parentNode = null; } };
  const canvas = { style: {}, parentNode: null, setAttribute() {},
    addEventListener(type: string, listener: (event: any) => void) { listeners.set(type, listener); },
    removeEventListener(type: string) { listeners.delete(type); },
    setPointerCapture() {}, hasPointerCapture() { return false; },
    getBoundingClientRect() { return { left: 0, top: 0, width: mount.clientWidth, height: mount.clientHeight }; } };
  const context = new Proxy({}, { get(_target, key) { return key === 'fillText' ? (text: string) => labels.push(text) : () => {}; }, set() { return true; } });
  setGlobal('window', { devicePixelRatio: options.devicePixelRatio ?? 1 });
  setGlobal('performance',{now:()=>timestamp});
  const documentSurface = { hidden: false, body: null,
    addEventListener(type:string,listener:()=>void) { documentListeners.set(type,listener); },
    removeEventListener(type:string) { documentListeners.delete(type); },
    createElement() { return { width: 0, height: 0, getContext() { return context; } }; } };
  setGlobal('document', documentSurface);
  setGlobal('ResizeObserver', undefined); setGlobal('MutationObserver', undefined);
  setGlobal('requestAnimationFrame', (callback: (time: number) => void) => { frames.set(++frameId, callback); return frameId; });
  setGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  class Renderer {
    shadowMap={enabled:false};
    domElement = canvas;
    setPixelRatio(value: number) { pixelRatios.push(value); } setClearColor() {} setSize() {} dispose() {} forceContextLoss() {}
    render(value: unknown, view: unknown) { scene = value; camera = view; }
  }
  const world = engine.createOseyWorld({ ...THREE, WebGLRenderer: Renderer }, mount, {
    onQualityReport:(report:any)=>qualityReports.push(report),
    onNavigationStart:(event:any)=>navigationStarts.push(event),
    onMiningInfo:(event:any)=>miningInfo.push(event),
    onMiningRequest:(event:any)=>miningRequests.push(event),
    onMiningCancel:(event:any)=>miningCancels.push(event),
    onMiningReadyToFinish:(event:any)=>miningFinished.push(event),
    onMiningProgress:(event:any)=>miningProgress.push(event),
    onPose: (pose: Pose) => {poses.push(pose);options.onPose?.(pose);},
    onActionSound: (event: { type: string }) => actionSounds.push(event),
    onSledLocalFinish: ({timeMs}: {timeMs:number}) => sledFinishes.push(timeMs),
    onViewChange: (changed: boolean) => viewChanges.push(changed),
    onInteractionChange: (interaction: unknown) => interactions.push(interaction),
    onBeachAction:(request:any)=>{beachActions.push(request);return options.onBeachAction?.(request)??true;},
    onMoveStart: () => movementEvents.push('start'), onMoveStop: () => movementEvents.push('stop'),
    createAvatar: (identity: any) => ({ root: new THREE.Group(), animate(_time: number, moving: boolean, _reduced: boolean, motion?: { distance: number; dt: number }) { animationCalls.push({ id: identity.id, moving, motion: motion && { ...motion } }); }, dispose() {} }),
  });
  return { world, labels, poses, animationCalls, movementEvents, sledFinishes, actionSounds, viewChanges, interactions, beachActions, miningRequests,miningCancels,miningFinished,miningProgress,navigationStarts,miningInfo, qualityReports, pixelRatios, scene: () => scene, camera: () => camera,
    hide(hidden:boolean){documentSurface.hidden=hidden;documentListeners.get('visibilitychange')?.();},
    resize(width:number,height:number){mount.clientWidth=width;mount.clientHeight=height;world.resize();},
    pointer(type:string,event:any){listeners.get(type)?.(event);},
    advanceClock(ms:number){timestamp+=ms;},
    tick(count = 1, stepMs = 16) { for (let i = 0; i < count; i++) { const ready = [...frames.values()]; frames.clear(); timestamp += stepMs; for (const callback of ready) callback(timestamp); } },
    drag(dx: number) { listeners.get('pointerdown')?.({ pointerId: 1, button: 0, clientX: 100, clientY: 100 }); listeners.get('pointermove')?.({ pointerId: 1, clientX: 100 + dx, clientY: 100 }); listeners.get('pointerup')?.({ pointerId: 1, clientX: 100 + dx, clientY: 100 }); },
    wheel(deltaY: number) { listeners.get('wheel')?.({deltaY,preventDefault() {}}); },
    close() { world.destroy(); for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key); } } };
}

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

test('spectators see both guests board, steer independently and dismount without moving the viewer', () => {
  const f = fixture({width:390,height:844});
  try {
    const from = { x:-11.8,z:SLED_COURSE.approach.z,rotation:Math.PI,moving:false };
    const other = { ...from, x:-8.2 };
    f.world.setLocalAvatar({ id:'viewer' });
    f.world.syncPlayers([{ id:'rider', ...from },{ id:'other', ...other }]);
    const riders=[{playerId:'rider',slot:0,from,inputs:[]},{playerId:'other',slot:1,from:other,inputs:[]}];
    const race={startedAt:100,mode:'race',courseRevision:SLED_COURSE_REVISION,riders};
    assert.ok(f.world.applySledRace(race,0));
    assert.ok(f.world.watchSledRide('rider'));
    assert.ok(Math.abs(f.camera().position.z-from.z)<12,'Distant spectators see the rider as soon as they open the view');
    f.tick(20);
    const boards=f.scene().children.filter((node:any)=>node.visible&&node.name.startsWith('dune-sled-in-motion'));
    assert.equal(boards.length,2);
    near(boards[0].position.x,-11.8); near(boards[1].position.x,-8.2);
    near(boards[0].position.z,SLED_COURSE.start.z); near(boards[1].position.z,SLED_COURSE.start.z);
    const viewer = f.world.getPose();
    f.tick(155);
    assert.ok(f.world.applySledRace({...race,riders:[{...riders[0],inputs:[{at:2800,direction:1}]},riders[1]]},2800));
    f.tick(25);
    const rider = f.scene().children.find((node:any)=>node.userData.oseyPlayerId==='rider');
    const peer = f.scene().children.find((node:any)=>node.userData.oseyPlayerId==='other');
    assert.ok(rider.position.z < SLED_COURSE.start.z - .5);
    assert.ok(rider.children[0].rotation.z > .02,'The steering guest visibly leans with the sled');
    assert.ok(Math.abs(peer.children[0].rotation.z)<.02,'The second guest does not copy the first guest’s input');
    f.tick(180,50);
    assert.ok(Math.abs(rider.position.x-boards[0].position.x)>.55,'First guest stands beside their stopped sled');
    assert.ok(Math.abs(peer.position.x-boards[1].position.x)>.55,'Second guest stands beside their stopped sled');
    assert.ok(f.world.clearSledRace(race.startedAt));
    assert.equal(f.world.stopWatchingSledRide(),false,'Finish restores the spectator view automatically');
    assert.ok(Math.abs(f.camera().position.z-viewer.z)<12,'The restored camera is back at the spectator immediately');
    assert.deepEqual(f.world.getPose(),viewer);
  } finally { f.close(); }
});

test('the mobile riding camera includes a nearby racer without restarting on steering packets', () => {
  const f=fixture({width:390,height:844});
  try {
    const from={x:-11.8,z:SLED_COURSE.approach.z,rotation:Math.PI,moving:false};
    const other={...from,x:-8.2};
    f.world.setLocalAvatar({id:'rider'});
    f.world.syncPlayers([{id:'other',...other}]);
    f.world.setPose(from);
    const riders=[{playerId:'rider',slot:0,from,inputs:[]},{playerId:'other',slot:1,from:other,inputs:[]}];
    const race={startedAt:100,mode:'race',courseRevision:SLED_COURSE_REVISION,riders};
    assert.ok(f.world.applySledRace(race,0));
    f.tick(170);
    const previous=f.world.getPose();
    const peer=f.scene().children.find((node:any)=>node.userData.oseyPlayerId==='other');
    const camera=f.camera();camera.updateMatrixWorld();
    const visible=new THREE.Vector3(peer.position.x,peer.position.y+1,peer.position.z).project(camera);
    assert.ok(Math.abs(visible.x)<.93&&Math.abs(visible.y)<.85,'Nearby racers fit the mobile view');
    assert.ok(f.world.applySledRace({...race,riders:[riders[0],{...riders[1],inputs:[{at:2300,direction:-1}]}]},1900));
    f.tick(4);
    assert.ok(f.world.getPose().z<previous.z,'New steering history must not rewind the ride clock');
    assert.equal(f.world.getInteraction().type,'sled-ride');
    assert.equal(f.sledFinishes.length,0);
    f.tick(190,50);
    assert.equal(f.sledFinishes.length,1,'Crossing the finish stops the local timer only once');
    assert.ok(f.sledFinishes[0]>=6000&&f.sledFinishes[0]<=8000);
  } finally { f.close(); }
});

test('a short landscape sled view keeps both riders readable while the phone rotates mid-race', () => {
  const f=fixture({width:390,height:844});
  try {
    const from={x:-11.8,z:SLED_COURSE.approach.z,rotation:Math.PI,moving:false};
    const other={...from,x:-8.2};
    f.world.setLocalAvatar({id:'rider'});
    f.world.syncPlayers([{id:'other',...other}]);
    f.world.setPose(from);
    const riders=[
      {playerId:'rider',slot:0,from,inputs:[{at:2325,direction:-1}]},
      {playerId:'other',slot:1,from:other,inputs:[{at:2325,direction:1}]},
    ];
    assert.ok(f.world.applySledRace({startedAt:100,mode:'race',courseRevision:SLED_COURSE_REVISION,riders},0));
    f.tick(170);
    const priorZ=f.world.getPose().z, camera=f.camera(), initialFov=camera.fov;
    f.resize(667,375);
    f.tick(1);
    const fovChange=Math.abs(camera.fov-initialFov);
    assert.ok(f.world.getPose().z<priorZ,'Rotating must keep the race moving forward');
    f.tick(280);
    const avatars=f.scene().children.filter((node:any)=>riders.some(rider=>rider.playerId===node.userData.oseyPlayerId));
    assert.equal(avatars.length,2);
    for (const [width,height] of [[667,375],[568,320],[844,390]]) {
      f.resize(width,height);
      f.tick(1);
      for (const avatar of avatars) {
        const feet=avatar.position.clone().project(camera);
        const head=avatar.position.clone().add(new THREE.Vector3(0,1.55,0)).project(camera);
        const tag=avatar.getObjectByName('name-tag').getWorldPosition(new THREE.Vector3()).project(camera);
        const bodyHeight=(head.y-feet.y)*height/2;
        assert.ok(bodyHeight>=Math.min(60,height*.16),`Seated rider at ${width}×${height} is ${bodyHeight.toFixed(1)} px high`);
        assert.ok(Math.abs(head.x)<.8&&feet.y>-.73&&tag.y<.7&&Math.abs(tag.x)<1-148/width,`Racer and nameplate at ${width}×${height}: head x ${head.x.toFixed(2)}, feet y ${feet.y.toFixed(2)}, tag x ${tag.x.toFixed(2)}, tag y ${tag.y.toFixed(2)}`);
      }
    }
    assert.ok(fovChange<3,'Rotating should ease the camera transition');
  } finally { f.close(); }
});

test('sled steering responds locally and eases late confirmations without moving the rider off the board', () => {
  const f = fixture({width:844,height:390});
  try {
    const race: SledRace = {startedAt:100,mode:'race',courseRevision:SLED_COURSE_REVISION,riders:SLED_RACE.starts.map((point,slot)=>({
      playerId:slot===0?'rider':'other',slot:slot===0?0:1,from:{...point,rotation:Math.PI},inputs:[],
    }))};
    const withInput = (inputs: SledRace['riders'][number]['inputs']): SledRace => ({...race,riders:[{...race.riders[0],inputs},race.riders[1]]});
    const predicted = withInput([{at:3000,direction:-1}]);
    const accepted = withInput([{at:3225,direction:-1}]);
    const released = withInput([{at:3225,direction:-1},{at:3275,direction:0}]);
    const assertPose = (sample: {x:number;z:number;rotation:number;boardX:number;boardZ:number}) => {
      const pose = f.world.getPose();
      const board = f.scene().getObjectByName('dune-sled-in-motion-0');
      near(pose.x,sample.x); near(pose.z,sample.z); near(pose.rotation,sample.rotation);
      near(board.position.x,sample.boardX); near(board.position.z,sample.boardZ); near(board.rotation.y,sample.rotation);
    };
    f.world.setLocalAvatar({id:'rider'});
    f.world.syncPlayers([{id:'other',...race.riders[1].from}]);
    f.world.applySledRace(race,0);
    f.tick(1,3000);
    f.world.applySledRace(predicted,3000,true,false);
    f.tick(1,16);
    assertPose(sampleSledRace(predicted,3016)[0]);

    f.tick(1,234);
    const visibleBeforeAck = sampleSledRace(predicted,3250)[0];
    assert.ok(Math.abs(visibleBeforeAck.rotation-sampleSledRace(accepted,3250)[0].rotation)>.2,'the 225ms correction reproduces a visible jump');
    f.world.applySledRace(accepted,3250,false,true);
    f.tick(1,0);
    assertPose(visibleBeforeAck);

    f.tick(1,90);
    const midway = f.world.getPose();
    f.world.applySledRace(released,3340,false,true);
    f.tick(1,0);
    assertPose({...midway,boardX:midway.x,boardZ:midway.z});
    f.tick(1,90);
    f.world.applySledRace(structuredClone(released),3430,false,true);
    f.tick(1,90);
    assertPose(sampleSledRace(released,3520)[0]);
    f.tick(1,8500);
    near(f.sledFinishes[0],sampleSledRace(released,SLED_RACE.maxMs)[0].finishMs!-SLED_RACE.goMs);
  } finally { f.close(); }
});

const SKIP_SELF='a'.repeat(64),SKIP_PEER='b'.repeat(64);
const skipEvent=(playerId=SKIP_SELF,index=0)=>({type:'skipping-throw',id:crypto.randomUUID(),playerId,at:Date.now()/1000,spot:SKIPPING_SPOTS[index],mode:'practice',ranked:false,...resolveSkippingThrow({aim:.3,power:.76},42)!});

test('a ready skipping attempt adopts the canonical shore pose before publishing and locks normal actions',()=>{
 const f=fixture();try{
  f.world.setLocalAvatar({id:SKIP_SELF,nickname:'검수',gender:'male',color:'#1755e8'});
  f.world.setPose({x:-12,z:7,rotation:.6,moving:false});f.world.setSkippingMode(true);f.poses.length=0;
  const spot=SKIPPING_SPOTS[5];
  assert.equal(f.world.setSkippingMode(true,{id:crypto.randomUUID(),mode:'practice',spot}),true);
  near(f.world.getPose().x,spot.x);near(f.world.getPose().z,spot.z);
  assert.ok(f.poses.length>0);for(const pose of f.poses){near(pose.x,spot.x);near(pose.z,spot.z);}
  f.world.setInput(1,0);assert.equal(f.world.jump(),false);assert.equal(f.world.emote('dance'),false);f.tick(10);
  near(f.world.getPose().x,spot.x);near(f.world.getPose().z,spot.z);
  f.world.setSkippingMode(false);f.world.setInput(1,0);f.tick(10);assert.ok(Math.hypot(f.world.getPose().x-spot.x,f.world.getPose().z-spot.z)>.05);
 }finally{f.close();}
});

test('a skipping replay is shown once and a between-frame expression edge permanently cancels its local gesture',()=>{
 const f=fixture();try{
  const event=skipEvent();f.world.setLocalAvatar({id:SKIP_SELF,nickname:'검수',gender:'male',color:'#1755e8'});f.world.setPose({...event.spot,moving:false});
  assert.equal(f.world.applySkippingThrow(event),true);f.tick(10);
  const first:any=f.animationCalls.findLast(call=>call.id===SKIP_SELF);assert.ok(first.motion.skippingProgress>0);
  assert.equal(f.world.applySkippingThrow(event),false);f.tick(5);
  const advanced:any=f.animationCalls.findLast(call=>call.id===SKIP_SELF);assert.ok(advanced.motion.skippingProgress>first.motion.skippingProgress,'duplicate transport cannot rewind the gesture');
  assert.equal(f.world.emote('wave'),true);f.world.cancelEmote();f.tick();
  const cancelled:any=f.animationCalls.findLast(call=>call.id===SKIP_SELF);assert.equal(cancelled.motion.skippingProgress,undefined);
 }finally{f.close();}
});

test('explicit peer travel clears a skipping gesture without animating the bystander or inventing a stride',()=>{
 const f=fixture();try{
  const event=skipEvent(SKIP_PEER),peer={...event.spot,id:SKIP_PEER,nickname:'친구',gender:'female',color:'#dc795d',moving:false};
  f.world.setLocalAvatar({id:SKIP_SELF,nickname:'검수',gender:'male',color:'#1755e8'});f.world.setPose({x:-10,z:7,rotation:0,moving:false});f.world.syncPlayers([peer]);
  assert.equal(f.world.applySkippingThrow(event),true);f.tick(10);
  const posed:any=f.animationCalls.findLast(call=>call.id===SKIP_PEER),self:any=f.animationCalls.findLast(call=>call.id===SKIP_SELF);assert.ok(posed.motion.skippingProgress>0);assert.equal(self.motion.skippingProgress,undefined);
  const arrived={...peer,x:SKIPPING_SPOTS[1].x,z:SKIPPING_SPOTS[1].z,rotation:SKIPPING_SPOTS[1].rotation};f.world.syncPlayers([arrived]);assert.equal(f.world.snapPlayer(arrived),true);f.tick();
  const cleared:any=f.animationCalls.findLast(call=>call.id===SKIP_PEER);assert.equal(cleared.motion.skippingProgress,undefined);assert.equal(cleared.motion.distance,0);
 }finally{f.close();}
});

test('all six server shore anchors accept a bounded replay and forged or nonfinite events are rejected',()=>{
 const f=fixture();try{
  for(let index=0;index<SKIPPING_SPOTS.length;index++)assert.equal(f.world.applySkippingThrow(skipEvent(SKIP_PEER,index)),true,'canonical slot '+index);
  const original=skipEvent();
  for(const patch of [{distance:Infinity},{power:2},{aim:NaN},{bounces:99},{spot:{...SKIPPING_SPOTS[0],x:999}},{spot:{...SKIPPING_SPOTS[0],id:'forged'}}])assert.equal(f.world.applySkippingThrow({...original,id:crypto.randomUUID(),...patch}),false);
 }finally{f.close();}
});

test('a same-position reconnect snapshot preserves a confirmed throw clock while travel still clears it',()=>{
 const f=fixture();try{
  const event=skipEvent();f.world.setLocalAvatar({id:SKIP_SELF,nickname:'검수',gender:'male',color:'#1755e8'});f.world.setPose({...event.spot,moving:false});
  f.world.applySkippingThrow(event);f.tick(8);
  const before:any=f.animationCalls.findLast(call=>call.id===SKIP_SELF);assert.ok(before.motion.skippingProgress>0);
  f.world.setPose(f.world.getPose(),{preserveSkipping:true});assert.equal(f.world.applySkippingThrow(event),false,'a snapshot never replays the visual or launch sound twice');f.tick(4);
  const resumed:any=f.animationCalls.findLast(call=>call.id===SKIP_SELF);assert.ok(resumed.motion.skippingProgress>before.motion.skippingProgress,'the accepted gesture clock continues');
  f.world.setPose({...f.world.getPose(),x:event.spot.x+3},{preserveSkipping:true});f.tick();
  const travelled:any=f.animationCalls.findLast(call=>call.id===SKIP_SELF);assert.equal(travelled.motion.skippingProgress,undefined,'a different canonical place cannot preserve the old throw');
 }finally{f.close();}
});

test('the world publishes brief walk, run and stop transitions before the next travel sample',()=>{
  const f=fixture();try{
    f.world.setPose({x:-20,z:4,rotation:0,moving:false});f.tick();f.poses.length=0;
    f.world.setInput(1,0);f.tick();
    f.world.setRunning(true);f.tick();
    f.world.setRunning(false);f.tick();
    f.world.setInput(0,0);f.tick();
    assert.deepEqual(f.poses.map((pose:any)=>[pose.moving,Boolean(pose.running)]),[
      [true,false],[true,true],[true,false],[false,false],
    ],'short deliberate transitions must reach transport even within one 100ms travel interval');
  }finally{f.close();}
});

test('travel-only world samples retain their cadence after an immediate movement edge',()=>{
  const f=fixture();try{
    f.world.setPose({x:-20,z:4,rotation:0,moving:false});f.tick();f.poses.length=0;
    f.world.setInput(1,0);f.tick();assert.equal(f.poses.length,1);
    const first=f.poses[0];f.tick(6);
    assert.equal(f.poses.length,1,'position and rotation updates alone remain coalesced for 96ms');
    f.tick();assert.equal(f.poses.length,2);
    assert.ok(Math.hypot(f.poses[1].x-first.x,f.poses[1].z-first.z)>.1,'the next sample carries actual accumulated travel');
    f.world.setInput(0,0);f.tick();assert.equal(f.poses.length,3,'stopping bypasses that new travel interval');
    assert.equal(f.poses.at(-1)?.moving,false);
    f.tick(12);assert.equal(f.poses.length,3,'unchanged idle frames add no redundant samples');
  }finally{f.close();}
});

test('an active frame stall advances the jump clock without catching physical travel up unsafely',()=>{
  const f=fixture();try{
    f.world.setPose({x:-20,z:4,rotation:0,moving:false});f.tick();
    f.world.setInput(1,0);assert.equal(f.world.jump(),true);
    let before=f.world.getPose();f.tick(1,600);let after=f.world.getPose();
    near(after.actionProgress,.625);
    assert.ok(Math.hypot(after.x-before.x,after.z-before.z)<=.250001,'600ms of action time retains the bounded 250ms movement budget');
    before=after;f.tick(1,500);after=f.world.getPose();
    assert.equal(after.action,undefined,'the .96s jump has finished after 1.1s of active wall time');
    assert.ok(Math.hypot(after.x-before.x,after.z-before.z)<=.250001,'landing never releases discarded movement time');
    assert.deepEqual(f.actionSounds.filter(event=>event.type==='jump'||event.type==='land').map(event=>event.type),['jump','land']);
  }finally{f.close();}
});

test('an active frame stall advances and completes a local emote at its real duration',()=>{
  const f=fixture();try{
    f.world.setPose({x:-20,z:4,rotation:0,moving:false,action:'emote',emote:'wave',actionProgress:.65});f.tick();
    f.world.setPose({x:-20,z:4,rotation:0,moving:false,action:'emote',emote:'wave',actionProgress:.65});
    f.tick(1,600);near(f.world.getPose().actionProgress,.8642857142857143);
    f.tick(1,500);assert.equal(f.world.getPose().action,undefined,'the remaining .98s of waving has finished after 1.1s');
  }finally{f.close();}
});

test('remote jump, emote and mining clocks retain real elapsed time across active frame stalls',()=>{
  const f=fixture();try{
    f.world.setLocalAvatar({id:'self'});f.world.setPose({x:-20,z:4,rotation:0,moving:false});f.tick();
    const roster=[
      {id:'jumping',x:2,z:4,rotation:0,moving:false,action:'jump',actionId:'11111111-1111-4111-8111-111111111111',actionProgress:0},
      {id:'dancing',x:5,z:4,rotation:0,moving:false,action:'emote',emote:'dance',actionId:'22222222-2222-4222-8222-222222222222',actionProgress:.8},
      {id:'mining',x:MINING_SITE.x+1.5,z:MINING_SITE.z,rotation:0,moving:false,action:'mine',actionId:'33333333-3333-4333-8333-333333333333',actionProgress:.5},
    ];
    f.world.syncPlayers(roster);f.tick(1,600);
    const last=(id:string):any=>f.animationCalls.findLast(call=>call.id===id);
    near(last('jumping').motion.actionProgress,.625);near(last('dancing').motion.actionProgress,.92);near(last('mining').motion.actionProgress,.575);
    f.world.syncPlayers(roster);f.tick(1,500);
    assert.equal(last('jumping').motion.action,'idle');assert.equal(last('dancing').motion.action,'idle');
    near(last('mining').motion.actionProgress,.6375);
  }finally{f.close();}
});

test('resuming a local jump excludes paused and hidden time from the next active frame delta',()=>{
  const f=fixture();try{
    f.world.setPose({x:-20,z:4,rotation:0,moving:false});f.tick();f.world.jump();f.tick(1,100);
    const before=f.world.getPose().actionProgress;
    f.world.setPaused(true);f.tick(1,1100);f.world.setPaused(false);f.tick();
    near(f.world.getPose().actionProgress,before+.016/JUMP_DURATION);
    const resumed=f.world.getPose().actionProgress;f.hide(true);f.tick(1,1100);f.hide(false);f.tick();
    near(f.world.getPose().actionProgress,resumed+.016/JUMP_DURATION);
  }finally{f.close();}
});

test('a newly selected action does not inherit the frame gap before its button press',()=>{
  for(const [action,duration] of [['jump',.96],['emote',2.8]] as const){
    const f=fixture();try{
      f.world.setPose({x:-20,z:4,rotation:0,moving:false});f.tick();f.advanceClock(1100);
      assert.equal(action==='jump'?f.world.jump():f.world.emote('wave'),true);f.tick();
      assert.equal(f.world.getPose().action,action,'the new action remains available after the stalled frame resumes');
      near(f.world.getPose().actionProgress,.016/duration);
    }finally{f.close();}
  }
});

test('a completed jump after a frame stall plays contact without overlapping a stale takeoff sound',()=>{
  const f=fixture();try{
    f.world.setPose({x:-20,z:4,rotation:0,moving:false});f.tick();assert.equal(f.world.jump(),true);
    f.tick(1,1100);
    assert.equal(f.world.getPose().action,undefined);
    assert.deepEqual(f.actionSounds.filter(event=>event.type==='jump'||event.type==='land').map(event=>event.type),['land']);
    f.tick(20);
    assert.deepEqual(f.actionSounds.filter(event=>event.type==='jump'||event.type==='land').map(event=>event.type),['land'],'contact remains a single event');
  }finally{f.close();}
});

test('a camera-only control lock preserves an advancing emote while movement remains locked',()=>{
  const f=fixture();try{
    f.world.setPose({x:-20,z:4,rotation:0,moving:false});assert.equal(f.world.emote('dance'),true);f.tick(10);
    const before=f.world.getPose();f.poses.length=0;
    f.world.setControlsLocked(true,{preserveEmote:true});f.world.setInput(1,0);
    assert.equal(f.world.setRunning(true),false);assert.equal(f.world.jump(),false);f.tick(10);
    const locked=f.world.getPose();assert.equal(locked.action,'emote');assert.equal(locked.emote,'dance');assert.equal(locked.actionId,before.actionId);
    assert.ok(locked.actionProgress>before.actionProgress,'camera controls leave the current gesture clock running');
    near(locked.x,before.x);near(locked.z,before.z);assert.equal(locked.moving,false);
    assert.ok(f.poses.length>0);assert.ok(f.poses.every((pose:any)=>pose.action==='emote'&&pose.actionId===before.actionId),'opening camera controls cannot publish an idle cancellation');
    f.world.setControlsLocked(false);f.tick(10);const unlocked=f.world.getPose();
    assert.equal(unlocked.actionId,before.actionId);assert.ok(unlocked.actionProgress>locked.actionProgress);
    f.world.setControlsLocked(true);assert.equal(f.world.getPose().action,undefined,'ordinary panels retain their default gesture cancellation');
    assert.ok(f.poses.some((pose:any)=>pose.action===undefined));
  }finally{f.close();}
});

test('coastal shadows follow the avatar and the quality budget keeps its real buffer ratio',()=>{
  const f=fixture({width:3840,height:2160,devicePixelRatio:2});
  try{
    const sun=f.scene().children.find((obj:any)=>obj.isDirectionalLight&&obj.castShadow);
    assert.ok(sun);
    const area=3840*2160;
    const actual=()=>f.world.getQualityReport().pixelRatio;
    assert.ok(actual()**2*area<=3200001);
    assert.equal(f.pixelRatios.at(-1),actual());
    assert.ok(f.scene().getObjectByName('walkable-beach').receiveShadow);
    assert.equal(f.scene().getObjectByName('Harbor cedar deck').count,29);
    assert.ok(f.scene().environment?.isDataTexture);
    f.world.setPose({x:-7,z:5,rotation:0});f.tick(12);
    assert.ok(Math.abs(sun.target.position.x+7)<.03 && Math.abs(sun.target.position.z-5)<.03);
    f.world.setQuality('save');f.tick(2);
    assert.ok(!sun.castShadow && actual()**2*area<=1800001);
    assert.ok(f.scene().getObjectByName('Ground contact').visible);
    f.world.setQuality('clear');f.tick(2);
    assert.ok(sun.castShadow);assert.equal(actual(),1.6);
    f.world.setQuality('auto');f.resize(390,844);
    assert.equal(f.pixelRatios.at(-1),1.6);
  }finally{f.close();}
});

test('world quality reports only rendered sessions and exposes safe manual renderer controls',()=>{
  const f=fixture({devicePixelRatio:3});try{
    assert.equal(typeof f.world.setQuality,'function');
    assert.equal(f.pixelRatios.at(-1),1.6);
    assert.equal(f.world.setQuality('save'),true);assert.equal(f.pixelRatios.at(-1),1);
    assert.equal(f.world.setQuality('clear'),true);assert.equal(f.pixelRatios.at(-1),1.6);
    assert.equal(f.world.setQuality('invalid'),false);
    f.tick(150);assert.ok(f.world.getQualityReport().fps>60);
    assert.ok(f.qualityReports.some(report=>report.status==='measuring'));
    f.world.setPaused(true);assert.equal(f.world.getQualityReport().status,'paused');
    assert.equal(f.world.getQualityReport().fps,null);
    f.tick(100,1000);f.world.setPaused(false);f.tick(20);
    assert.equal(f.world.getQualityReport().fps,null);
    f.tick(130);assert.ok(f.world.getQualityReport().fps>60);
    f.hide(true);assert.equal(f.world.getQualityReport().status,'paused');
    f.tick(100,1000);f.hide(false);f.tick(20);
    assert.equal(f.world.getQualityReport().fps,null);
    f.tick(130);assert.ok(f.world.getQualityReport().fps>60);
    f.world.setQuality('auto');f.tick(150,40);
    assert.equal(f.pixelRatios.at(-1),1.25,'automatic decisions reach the actual renderer boundary');
    f.world.destroy();assert.equal(f.world.getQualityReport().status,'paused');
    assert.equal(f.world.setQuality('save'),false);
  }finally{f.close();}
});

test('clearing an owner quick-chat bubble disposes it without changing a remote position or another bubble',()=>{
  const f=fixture();try{
    assert.equal(typeof f.world.clearQuickChat,'function');
    f.world.syncPlayers([{id:'friend',nickname:'Friend',x:0,z:3,rotation:0},{id:'other',nickname:'Other',x:2,z:3,rotation:0}]);
    const at=Date.now()/1000;
    assert.equal(f.world.showQuickChat({playerId:'friend',phraseId:'hello',at}),true);
    assert.equal(f.world.showQuickChat({playerId:'other',phraseId:'hello',at}),true);
    const friend=f.scene().children.find((item:any)=>item.userData.oseyPlayerId==='friend');
    const other=f.scene().children.find((item:any)=>item.userData.oseyPlayerId==='other');
    const position=friend.position.clone(),bubble=friend.getObjectByName('speech-bubble');
    let materials=0,textures=0;bubble.material.addEventListener('dispose',()=>materials++);bubble.material.map.addEventListener('dispose',()=>textures++);
    assert.equal(f.world.clearQuickChat('friend'),true);
    assert.equal(friend.getObjectByName('speech-bubble'),undefined);
    assert.ok(other.getObjectByName('speech-bubble'));
    assert.ok(friend.position.equals(position));assert.equal(materials,1);assert.equal(textures,1);
    assert.equal(f.world.clearQuickChat('friend'),false);assert.equal(f.world.clearQuickChat('missing'),false);
    f.tick();assert.equal(materials,1);assert.equal(textures,1);
  }finally{f.close();}
});

/** Native pointer roles remain distinct; only the renderer and DOM event surfaces are stubbed. */
function touchControls(world: any) {
  class Stick extends EventTarget {
    dataset: Record<string,string> = {};
    props = new Map<string,string>();
    style = {setProperty:(name:string,value:string)=>this.props.set(name,value)};
    captures = new Set<number>();
    getBoundingClientRect(){return{left:20,top:300,width:116,height:116};}
    querySelector(){return{getBoundingClientRect:()=>({width:44,height:44})};}
    setPointerCapture(id:number){this.captures.add(id);}
    hasPointerCapture(id:number){return this.captures.has(id);}
    releasePointerCapture(id:number){this.captures.delete(id);}
  }
  const target=new EventTarget(),stick=new Stick(),jumpButton=new EventTarget();
  const controls=bindSeaControls({target,buttons:[],joystick:stick,isEnabled:()=>true,
    onMove:(x:number,z:number)=>world.setInput(x,z),onJump:()=>world.jump(),onInteract:()=>{}});
  jumpButton.addEventListener('click',()=>world.jump());
  function emit(node:EventTarget,type:string,values:Record<string,unknown>={}){
    const event=new Event(type,{cancelable:true});for(const [key,value]of Object.entries(values))Object.defineProperty(event,key,{value});node.dispatchEvent(event);
  }
  return{stick,
    thumb(type:string,id=11){emit(stick,type,{pointerId:id,button:0,clientX:110,clientY:358,pointerType:'touch'});},
    finger(type:string,id:number){emit(target,type,{pointerId:id,pointerType:'touch'});},
    jump(){emit(jumpButton,'pointerdown',{pointerId:33,pointerType:'touch'});emit(jumpButton,'pointerup',{pointerId:33,pointerType:'touch'});emit(jumpButton,'click');emit(target,'pointerup',{pointerId:33,pointerType:'touch'});},
    close(){controls.destroy();}
  };
}

function beachTap(f:ReturnType<typeof fixture>){
  const pose=f.world.getPose(),point=new THREE.Vector3(pose.x+1.5,groundHeightAt(pose.x+1.5,pose.z+2),pose.z+2);
  f.camera().updateMatrixWorld(true);point.project(f.camera());
  assert.ok(Math.abs(point.x)<.95&&Math.abs(point.y)<.95,'the control case is a real visible beach tap');
  return{clientX:(point.x+1)*205,clientY:(1-point.y)*325,pointerId:22,button:0,pointerType:'touch'};
}

test('three touch roles keep moving through camera rotation and jump, then the released thumb stops on the next frame',()=>{
  for(const release of ['pointerup','pointercancel','lostpointercapture']){
    const f=fixture(),input=touchControls(f.world);try{
      f.world.setPose({x:-20,z:8,rotation:0});f.tick(100);
      input.thumb('pointerdown');f.tick(8);const before=f.world.getPose(),yaw=f.world.getCameraState().yaw;
      f.pointer('pointerdown',{pointerId:22,pointerType:'touch',button:0,clientX:210,clientY:260});
      f.pointer('pointermove',{pointerId:22,pointerType:'touch',clientX:270,clientY:240});input.jump();f.tick(12);
      const airborne=f.world.getPose();assert.equal(airborne.action,'jump');
      assert.ok(Math.hypot(airborne.x-before.x,airborne.z-before.z)>.1,'jump and the third finger do not consume the held stick');
      assert.ok(Math.abs(f.world.getCameraState().yaw-yaw)>.1,'the second finger really rotates the production camera');
      input.thumb(release);const released=f.world.getPose();f.tick();near(f.world.getPose().x,released.x);near(f.world.getPose().z,released.z);
      assert.equal(input.stick.dataset.active,'false');assert.equal(input.stick.props.get('--joystick-x'),'0px');assert.equal(input.stick.captures.size,0);
      f.pointer('pointermove',{pointerId:22,pointerType:'touch',clientX:300,clientY:240});f.tick(8);
      near(f.world.getPose().x,released.x);near(f.world.getPose().z,released.z);
      f.pointer('pointerup',{pointerId:22,pointerType:'touch',clientX:300,clientY:240});input.finger('pointerup',22);f.tick(80);
      near(f.world.getPose().x,released.x);near(f.world.getPose().z,released.z);assert.equal(f.navigationStarts.length,0);
    }finally{input.close();f.close();}
  }
});

test('losing a camera capture leaves the thumb moving and the next camera finger is not a phantom pinch',()=>{
  const f=fixture(),input=touchControls(f.world);try{
    f.world.setPose({x:-20,z:8,rotation:0});f.tick(100);input.thumb('pointerdown');f.tick(5);
    f.pointer('pointerdown',{pointerId:22,pointerType:'touch',button:0,clientX:210,clientY:260});
    f.pointer('pointermove',{pointerId:22,pointerType:'touch',clientX:270,clientY:240});f.tick(8);
    f.pointer('lostpointercapture',{pointerId:22,pointerType:'touch'});const before=f.world.getPose();f.tick(6);
    assert.ok(Math.hypot(f.world.getPose().x-before.x,f.world.getPose().z-before.z)>.04,'camera capture loss does not release the other thumb');
    const yaw=f.world.getCameraState().yaw,distance=f.world.getCameraState().distance;
    f.pointer('pointerdown',{pointerId:44,pointerType:'touch',button:0,clientX:210,clientY:260});
    f.pointer('pointermove',{pointerId:44,pointerType:'touch',clientX:270,clientY:260});f.tick(8);
    assert.ok(Math.abs(f.world.getCameraState().yaw-yaw)>.05,'the replacement single finger rotates instead of pinching against a stale contact');
    near(f.world.getCameraState().distance,distance);
    input.thumb('pointerup');const released=f.world.getPose();
    f.pointer('pointerup',{pointerId:44,pointerType:'touch',clientX:270,clientY:260});f.tick(30);
    near(f.world.getPose().x,released.x);near(f.world.getPose().z,released.z);assert.equal(f.navigationStarts.length,0);
  }finally{input.close();f.close();}
});

for(const thumbFirst of [true,false])test('a brief camera-finger contact never queues walking when '+(thumbFirst?'the thumb starts first':'the camera finger starts first'),()=>{
    const f=fixture(),input=touchControls(f.world);try{
      f.world.setPose({x:-20,z:8,rotation:0});f.tick(100);const tap=beachTap(f);
      if(thumbFirst)input.thumb('pointerdown');
      f.pointer('pointerdown',tap);
      if(!thumbFirst)input.thumb('pointerdown');
      f.pointer('pointermove',{...tap,clientX:tap.clientX+2});f.tick(6);
      input.thumb('pointerup');const released=f.world.getPose();
      f.pointer('pointerup',{...tap,clientX:tap.clientX+2});input.finger('pointerup',22);f.tick(30);
      assert.equal(f.navigationStarts.length,0,'a look touch cannot replace thumb control with automatic walking');
      near(f.world.getPose().x,released.x);near(f.world.getPose().z,released.z);
    }finally{input.close();f.close();}
});

test('an ordinary idle beach tap still starts click-to-walk after combined touch controls release',()=>{
  const f=fixture(),input=touchControls(f.world);try{
    f.world.setPose({x:-20,z:8,rotation:0});f.tick(100);input.thumb('pointerdown');f.tick(4);input.thumb('pointerup');f.tick(80);
    const start=f.world.getPose(),tap=beachTap(f);f.pointer('pointerdown',tap);f.pointer('pointerup',tap);f.tick(30);
    assert.equal(f.navigationStarts.length,1);assert.ok(Math.hypot(f.world.getPose().x-start.x,f.world.getPose().z-start.z)>.15);
  }finally{input.close();f.close();}
});

test('park surfaces clear the actual rendered terrain while distant beach cells retain their original grid',(context)=>{
  const f=fixture();try{f.tick();const scene=f.scene();scene.updateMatrixWorld(true);
    const terrain=scene.getObjectByName('walkable-beach'),lawn=scene.getObjectByName('OseyBitcoinParkLawn');
    // Spatially indexed vertical triangle intersections inspect the actual mesh,
    // including interpolation between its vertices, rather than the height field.
    function surfaceHeight(mesh:any){
      const buckets=new Map<string,number[][]>(),positions=mesh.geometry.attributes.position,index=mesh.geometry.index;
      for(let i=0;i<index.count;i+=3){const vertices:number[]=[];for(let j=0;j<3;j++){const p=new THREE.Vector3().fromBufferAttribute(positions,index.getX(i+j)).applyMatrix4(mesh.matrixWorld);vertices.push(p.x,p.y,p.z);}
        const xs=[vertices[0],vertices[3],vertices[6]],zs=[vertices[2],vertices[5],vertices[8]];
        for(let x=Math.floor(Math.min(...xs));x<=Math.floor(Math.max(...xs));x++)for(let z=Math.floor(Math.min(...zs));z<=Math.floor(Math.max(...zs));z++){const key=x+','+z,list=buckets.get(key)||[];list.push(vertices);buckets.set(key,list);}
      }
      return(x:number,z:number)=>{let y=-Infinity;for(const v of buckets.get(Math.floor(x)+','+Math.floor(z))||[]){const [ax,ay,az,bx,by,bz,cx,cy,cz]=v,den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(den)<1e-12)continue;const a=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/den,b=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/den;if(a>=-1e-6&&b>=-1e-6&&a+b<=1+1e-6)y=Math.max(y,a*ay+b*by+(1-a-b)*cy);}return y;};
    }
    const terrainAt=surfaceHeight(terrain),lawnAt=surfaceHeight(lawn);let minLawn=Infinity,minPaving=Infinity,minPavingOverLawn=Infinity;
    scene.traverse((node:any)=>{if(node!==lawn&&!node.userData.oseyParkPath)return;const positions=node.geometry.attributes.position,index=node.geometry.index;
      for(let i=0;i<index.count;i+=3){const p=new THREE.Vector3();for(let j=0;j<3;j++)p.add(new THREE.Vector3().fromBufferAttribute(positions,index.getX(i+j)).applyMatrix4(node.matrixWorld));p.multiplyScalar(1/3);
        if(node===lawn)minLawn=Math.min(minLawn,p.y-terrainAt(p.x,p.z));else{minPaving=Math.min(minPaving,p.y-terrainAt(p.x,p.z));minPavingOverLawn=Math.min(minPavingOverLawn,p.y-lawnAt(p.x,p.z));}
      }
    });
    assert.ok(minLawn>0,'Lawn clears rendered terrain; minimum='+minLawn);assert.ok(minPaving>.012,'Paving clears rendered terrain; minimum='+minPaving);assert.ok(minPavingOverLawn>.012,'Paving clears the triangulated lawn; minimum='+minPavingOverLawn);
    const terrainPositions=terrain.geometry.attributes.position;for(let i=0;i<terrainPositions.count;i++){const x=terrainPositions.getX(i),z=terrainPositions.getZ(i)+20.8;if(x>1&&z<20){assert.ok(Math.abs(x-Math.round(x))<1e-5&&Math.abs(z-.8-Math.round(z-.8))<1e-5,'Distant beach keeps the original one-metre vertices');}}
    assert.ok(terrainPositions.count<=20000,'The local refinement has bounded geometry cost');
    context.diagnostic(JSON.stringify({minLawn,minPaving,minPavingOverLawn,terrainVertices:terrainPositions.count,lawnVertices:lawn.geometry.attributes.position.count}));
  }finally{f.close();}
});

test('the sky view looks up without moving the guest and restores the previous orbit and atmosphere',()=>{
 const f=fixture();try{
  f.world.setAtmosphere('day',true);f.drag(85);f.tick(80);
  const pose=f.world.getPose(),camera=f.camera().position.clone();
  assert.equal(f.world.setStargazing(true),true);f.tick(130);
  assert.equal(f.world.getAtmosphere(),'night');assert.equal(f.world.getCameraState().stargazing,true);
  const gaze=new THREE.Vector3();f.camera().getWorldDirection(gaze);assert.ok(gaze.y>.35,'the sky, not a top-down beach, fills the view');
  f.world.setInput(1,0);f.tick(10);near(f.world.getPose().x,pose.x);near(f.world.getPose().z,pose.z);
  f.world.setStargazing(false);f.tick(160);assert.equal(f.world.getAtmosphere(),'day');
  assert.ok(f.camera().position.distanceTo(camera)<.01,'return to the view the guest chose before entering');
 }finally{f.close();}
});

test('a nearby lamp clears the sky viewing frame and returns with the original scenery',()=>{
 const f=fixture();try{f.world.setPose({x:-2.5,z:4,rotation:0});const lamp=f.scene().children.find((item:any)=>item.isGroup&&item.position.x===-3&&item.position.z===3);assert.ok(lamp);f.world.setStargazing(true);f.tick(130);assert.equal(lamp.visible,false,'a large nearby lamp must not occupy the quiet star view');f.world.setStargazing(false);f.tick(130);assert.equal(lamp.visible,true);}finally{f.close();}
});

test('a collision correction during a camera drag does not snap to the eventual orbit',()=>{
 const f=fixture();try{f.drag(180);f.tick();const before=f.world.getCameraState().yaw;f.world.setPose(f.world.getPose(),{preserveInput:true});const after=f.world.getCameraState().yaw;assert.ok(Math.abs(after-before)<.3,'an accepted position update must not complete the whole camera rotation');}finally{f.close();}
});

test('camera presets remain repeatable and nameplates follow the actual jumping head',()=>{
 const f=fixture();try{
  f.world.adjustCamera('preset-wide');f.tick(100);f.world.adjustCamera('preset-near');f.tick(100);near(f.world.getCameraState().distance,7.8);
  f.world.adjustCamera('preset-near');f.tick(100);near(f.world.getCameraState().distance,7.8);
  f.world.jump();f.tick(30);const actor=f.scene().children.find((item:any)=>item.userData.oseyLocal),tag=actor.getObjectByName('name-tag');
  assert.ok(actor.children[0].position.y>.2,'sample a real airborne frame');near(tag.position.y-2.02,actor.children[0].position.y);
 }finally{f.close();}
});

test('two touch pointers pinch to zoom without turning the released fingers into a walking tap',()=>{
 const f=fixture();try{
  const start=f.world.getPose();
  f.pointer('pointerdown',{pointerId:1,pointerType:'touch',clientX:100,clientY:100,button:0});
  f.pointer('pointerdown',{pointerId:2,pointerType:'touch',clientX:200,clientY:100,button:0});
  f.pointer('pointermove',{pointerId:2,pointerType:'touch',clientX:280,clientY:100});
  f.pointer('pointerup',{pointerId:2,clientX:280,clientY:100});f.pointer('pointerup',{pointerId:1,clientX:100,clientY:100});
  f.tick(80);const after=f.world.getPose();near(after.x,start.x);near(after.z,start.z);
  assert.ok(f.world.getCameraState().distance<9,'spreading fingers actually zooms in');
 }finally{f.close();}
});

test('chosen badges identify nearby guests and overlapping nameplates separate on screen',()=>{
 const f=fixture();try{
  f.world.setLocalAvatar({id:'self',nickname:'Same name',badge:'moon',color:'#1755e8'});f.world.setPose({x:0,z:5,rotation:0});
  f.world.syncPlayers([{id:'friend',nickname:'Same name',badge:'crab',color:'#d5a8a7',x:0,z:6.4}]);f.tick(120);
  assert.ok(f.labels.includes('🌙')&&f.labels.includes('🦀'),'chosen symbols are actually painted');
  const own=f.scene().children.find((item:any)=>item.userData.oseyLocal),friend=f.scene().children.find((item:any)=>item.userData.oseyPlayerId==='friend');
  const first=own.getObjectByName('name-tag'),second=friend.getObjectByName('name-tag');assert.ok(first&&second);
  f.camera().updateMatrixWorld(true);f.scene().updateMatrixWorld(true);
  const a=new THREE.Vector3(),b=new THREE.Vector3();first.getWorldPosition(a).project(f.camera());second.getWorldPosition(b).project(f.camera());
  assert.ok(Math.abs(a.y-b.y)>.045,'front/back guests do not get the same overlaid nameplate row');
 }finally{f.close();}
});

test('only public preset chat appears above its owner and the transient bubble expires',()=>{
 const f=fixture();try{
  f.world.setLocalAvatar({id:'self'});f.world.syncPlayers([{id:'friend',nickname:'Friend',x:4,z:5}]);
  assert.equal(f.world.showQuickChat({playerId:'friend',phraseId:'hello',at:Date.now()/1000}),true);
  assert.ok(f.labels.includes('안녕!'));
  const friend=f.scene().children.find((item:any)=>item.userData.oseyPlayerId==='friend');assert.ok(friend.getObjectByName('speech-bubble'));
  assert.equal(f.world.showQuickChat({playerId:'friend',phraseId:'arbitrary user text',at:Date.now()/1000}),false);
  f.tick(280);assert.equal(friend.getObjectByName('speech-bubble'),undefined,'speech does not remain as permanent clutter');
 }finally{f.close();}
});

test('a distant beach toy is approached before its public action and only the server reply moves it',()=>{
 const f=fixture();try{
  f.world.setPose({x:1.8,z:3.2,rotation:0});const ball=f.scene().getObjectByName('beach-life-volleyball');assert.ok(ball);
  assert.equal(f.world.interactBeachLife('volleyball'),true);assert.equal(f.beachActions.length,0,'no remote activation before approaching');
  f.tick(240);assert.equal(f.beachActions.length,1);const request=f.beachActions[0];assert.equal(request.id,'volleyball');assert.match(request.actionId,/^[a-f\d-]{36}$/i);
  assert.deepEqual(Object.keys(request).sort(),['actionId','id','rotation','type']);const start=ball.position.clone();
  assert.equal(f.world.applyBeachAction({type:'beach-life',id:'volleyball',action:'kick',...request,x:start.x,z:start.z,at:Date.now()/1000}),true);
  assert.equal(f.world.applyBeachAction({type:'beach-life',id:'volleyball',action:'kick',...request,x:start.x,z:start.z,at:Date.now()/1000}),false,'a duplicate socket event does not replay');
 }finally{f.close();}
});

test('a deliberate same-expression restart has a new public action instance and clears it on exit',()=>{
 const f=fixture();try{
  f.world.emote('dance');f.tick(30);const first=f.world.getPose();
  assert.match(first.actionId||'',/^[a-f\d-]{36}$/i,'expression instances must be identifiable');
  assert.equal(f.world.emote('dance'),true,'pressing the same expression deliberately restarts it');
  const next=f.world.getPose();assert.notEqual(next.actionId,first.actionId);assert.equal(next.actionProgress,0);
  f.tick();const call:any=f.animationCalls.at(-1);assert.equal(call.motion.actionId,next.actionId);
  f.world.jump();const jumped=f.world.getPose();assert.notEqual(jumped.actionId,next.actionId);assert.equal(jumped.emote,undefined);
  f.tick(70);assert.equal(f.world.getPose().actionId,undefined);
 }finally{f.close();}
});

test('remote instances distinguish a rapid restart while normal packet jitter never rewinds a pose',()=>{
 const f=fixture();try{
  f.world.setLocalAvatar({id:'self'});
  const first={id:'friend',nickname:'Friend',x:5,z:4,action:'emote',emote:'dance',actionId:'11111111-1111-4111-8111-111111111111',actionProgress:.2};
  f.world.syncPlayers([first]);f.tick(30);const shown:any=f.animationCalls.findLast(call=>call.id==='friend');
  f.world.syncPlayers([{...first,actionProgress:.21}]);f.tick();const jitter:any=f.animationCalls.findLast(call=>call.id==='friend');
  assert.ok(jitter.motion.actionProgress>=shown.motion.actionProgress,'same-instance late samples must not rewind the body');
  const restarted={...first,actionId:'22222222-2222-4222-8222-222222222222',actionProgress:.2};
  f.world.syncPlayers([restarted]);f.tick();const reset:any=f.animationCalls.findLast(call=>call.id==='friend');
  assert.equal(reset.motion.actionId,restarted.actionId);assert.ok(reset.motion.actionProgress<.21,'new instance at the same raw phase must be recognized');
 }finally{f.close();}
});

test('a collision correction keeps held movement available while ordinary restoration clears it',()=>{
 const f=fixture();try{
  f.world.setPose({x:-20,z:4,rotation:0,moving:false});f.world.setInput(1,0);f.tick(4);
  const stop=f.world.getPose();f.world.setPose({...stop,moving:false},{preserveInput:true});f.tick(4);
  assert.ok(f.world.getPose().x>stop.x+.03,'held input must resume once the path is clear');
  const restore=f.world.getPose();f.world.setPose({...restore,moving:false});f.tick(4);near(f.world.getPose().x,restore.x);
 }finally{f.close();}
});

test('a collision correction preserves an intentional click route so walking can continue after a friend passes',()=>{
 const f=fixture();try{
  f.world.goToZone('dock');f.tick(5);const start=f.world.getPose();
  f.world.setPose({...start,moving:false},{preserveInput:true});f.tick(30);
  assert.ok(Math.hypot(f.world.getPose().x-start.x,f.world.getPose().z-start.z)>.2,'a position correction cannot silently eat the destination');
 }finally{f.close();}
});

test('a friend claiming the requested bench seat redirects the arriving guest to its free neighbor',()=>{
 const f=fixture();try{
  const seat=HARBOR_SEATS.find(item=>item.id==='east-left')!,approach=benchApproach(seat);
  f.world.setPose({x:approach.x+Math.sin(seat.rotation)*1.1,z:approach.z+Math.cos(seat.rotation)*1.1,rotation:seat.rotation,moving:false});
  f.world.goToZone('bench');f.tick(5);
  f.world.syncPlayers([{id:'friend',nickname:'Friend',x:seat.x,z:seat.z,rotation:seat.rotation,moving:false,action:'sit',seatId:seat.id,actionProgress:1}]);
  for(let i=0;i<900&&f.world.getPose().actionProgress!==1;i++)f.tick();
  assert.equal(f.world.getPose().action,'sit','a changed seat claim must not silently consume the bench destination');
  assert.equal(f.world.getPose().seatId,'east-right');
 }finally{f.close();}
});

test('each finite emote stops a route, stays planted, publishes its ID and ends without stale state', () => {
  const f=fixture();
  try {
    for(const item of EMOTES) {
      f.world.goToZone('dock');f.tick(5);
      assert.equal(typeof f.world.emote,'function','the world exposes an emote action');
      assert.equal(f.world.emote(item.id),true);
      const start=f.world.getPose();
      assert.equal(start.action,'emote');assert.equal(start.emote,item.id);assert.equal(start.moving,false);assert.equal(start.running,undefined);
      f.tick(Math.floor(item.duration/.016/2));
      const mid=f.world.getPose();near(mid.x,start.x);near(mid.z,start.z);
      assert.ok(mid.actionProgress>.4&&mid.actionProgress<.6,`${item.id}: midpoint ${mid.actionProgress}, action ${mid.action}`);
      const call:any=f.animationCalls.at(-1);assert.equal(call.motion.emote,item.id);assert.equal(call.moving,false);
      f.tick(Math.ceil(item.duration/.016/2)+2);
      const ended=f.world.getPose();assert.equal(ended.action,undefined);assert.equal(ended.emote,undefined);
      assert.equal((f.poses.at(-1) as any).emote,undefined,'the last public update clears the emote');
      near(ended.x,start.x);near(ended.z,start.z);
    }
    assert.deepEqual(f.actionSounds,[],'gestures do not spam movement or action sounds');
  }finally{f.close();}
});

test('movement, jump and navigation interrupt an emote; seated, jumping, paused and locked input reject it', () => {
  const f=fixture();
  try {
    assert.equal(f.world.emote('bogus'),false);
    f.world.emote('dance');f.world.setInput(0,0);assert.equal(f.world.getPose().action,'emote','a release event must not cancel the new pose');
    f.world.setInput(1,0);f.tick();assert.equal(f.world.getPose().action,undefined);assert.equal(f.world.getPose().emote,undefined);
    f.world.setInput(0,0);f.world.emote('wave');assert.equal(f.world.jump(),true);assert.equal(f.world.getPose().action,'jump');assert.equal(f.world.getPose().emote,undefined);
    assert.equal(f.world.emote('heart'),false);f.tick(70);
    f.world.emote('laugh');f.world.goToZone('dock');assert.equal(f.world.getPose().emote,undefined);
    f.world.setControlsLocked(true);assert.equal(f.world.emote('cheer'),false);f.world.setControlsLocked(false);
    f.world.setPaused(true);assert.equal(f.world.emote('sad'),false);f.world.setPaused(false);
    const seat=HARBOR_SEATS[0];f.world.setPose({...seat,action:'sit',seatId:seat.id,actionProgress:1,moving:false});
    assert.equal(f.world.emote('dance'),false);assert.equal(f.world.getPose().action,'sit');
  }finally{f.close();}
});

test('remote emotes advance from received progress, ignore unrelated roster refreshes and expire', () => {
  const f=fixture();
  try {
    f.world.setLocalAvatar({id:'self'});
    const friend={id:'friend',nickname:'friend',x:5,z:4,action:'emote',emote:'wave',actionProgress:.25};
    f.world.syncPlayers([friend]);f.tick(20);
    const first:any=f.animationCalls.findLast(call=>call.id==='friend');
    assert.equal(first.motion.action,'emote');assert.equal(first.motion.emote,'wave');
    assert.ok(first.motion.actionProgress>.35);
    f.world.syncPlayers([friend,{id:'other',nickname:'other',x:8,z:7}]);f.tick(20);
    const second:any=f.animationCalls.findLast(call=>call.id==='friend');assert.ok(second.motion.actionProgress>first.motion.actionProgress+.1,'another guest cannot restart the action clock');
    f.tick(150);
    const ended:any=f.animationCalls.findLast(call=>call.id==='friend');assert.equal(ended.motion.action,'idle');assert.equal(ended.motion.emote,undefined);
    f.world.syncPlayers([{...friend,emote:'bogus'}]);f.tick();
    const invalid:any=f.animationCalls.findLast(call=>call.id==='friend');assert.equal(invalid.motion.action,'idle');
  }finally{f.close();}
});

test('ten-fps frames preserve real walking speed and jump duration instead of slowing the whole beach', () => {
  const f=fixture();
  try {
    f.world.setPose({x:-20,z:4,rotation:0,moving:false});f.tick();const start=f.world.getPose();
    f.world.setInput(1,0);f.tick(10,100);
    const walked=f.world.getPose();assert.ok(Math.abs(Math.hypot(walked.x-start.x,walked.z-start.z)-1)<1e-6,'one second must walk one real world unit even at10fps');
    f.world.setInput(0,0);assert.equal(f.world.jump(),true);
    let count=0;while(f.world.getPose().action==='jump'&&count<30){f.tick(1,100);count++;}
    assert.ok(count*.1>=JUMP_DURATION&&count*.1<JUMP_DURATION+.101,'a jump follows the shared real duration within one rendered frame');
    assert.deepEqual(f.actionSounds.filter(event=>event.type==='jump'||event.type==='land').map(event=>event.type),['jump','land'],'slow frames cannot skip or repeat contact sounds');
  } finally {f.close();}
});

test('a long visible frame catches up a bounded quarter second without a huge movement teleport', () => {
  const f=fixture();
  try {
    f.world.setPose({x:-20,z:4,rotation:0,moving:false});f.tick();const start=f.world.getPose();
    f.world.setInput(1,0);f.tick(1,2000);const end=f.world.getPose();
    assert.ok(Math.abs(Math.hypot(end.x-start.x,end.z-start.z)-.25)<1e-6,'catch up normal slow frames while bounding a multi-second stall');
    assert.equal(isStandable(end.x,end.z),true);
  } finally {f.close();}
});

test('dragging or zooming exposes the existing view reset and reset clears that state', () => {
  const f=fixture();
  try {
    f.drag(70);assert.equal(f.viewChanges.at(-1),true);
    f.world.resetView();assert.equal(f.viewChanges.at(-1),false);
    f.wheel(200);assert.equal(f.viewChanges.at(-1),true);
    f.world.resetView();assert.equal(f.viewChanges.at(-1),false);
    assert.deepEqual(f.viewChanges,[true,false,true,false]);
  } finally {f.close();}
});

test('bench context distinguishes entering, seated and leaving and cannot restart an active exit', () => {
  const f=fixture();
  try {
    const seat=HARBOR_SEATS[0],approach=benchApproach(seat);
    f.world.setPose({...approach,rotation:seat.rotation,moving:false});f.world.sitOnBench(seat.benchId);
    assert.equal(f.world.getInteraction().phase,'entering');
    for(let i=0;i<250&&f.world.getPose().actionProgress!==1;i++)f.tick();
    assert.equal(f.world.getInteraction().phase,'seated');
    assert.equal(f.world.standUp(),true);assert.equal(f.world.getInteraction().phase,'leaving');
    const exit=f.world.getPose();assert.equal(f.world.standUp(),false);assert.deepEqual(f.world.getPose(),exit);
    f.tick(100);assert.notEqual(f.world.getInteraction().type,'stand');
    assert.ok(f.interactions.some(context=>context.phase==='entering'));
    assert.ok(f.interactions.some(context=>context.phase==='seated'));
    assert.ok(f.interactions.some(context=>context.phase==='leaving'));
  } finally {f.close();}
});

test('jump sounds follow actual takeoff and contact once, not the button press or remote avatars', () => {
  const f = fixture();
  try {
    f.world.setLocalAvatar({ id: 'self', nickname: 'me' });
    f.world.syncPlayers([{ id: 'friend', nickname: 'friend', x: 5, z: 4, action: 'jump', actionProgress: 0 }]);
    assert.equal(f.world.jump(), true);
    const beforeTakeoff=Math.floor(JUMP_DURATION*JUMP_TAKEOFF/.016);
    const beforeLanding=Math.floor(JUMP_DURATION*JUMP_LANDING/.016);
    f.tick(beforeTakeoff);
    assert.equal(f.actionSounds.length, 0, 'anticipation and remote jumps are silent');
    f.tick();
    assert.deepEqual(f.actionSounds.map(event => event.type), ['jump']);
    f.tick(beforeLanding-beforeTakeoff-1);
    assert.deepEqual(f.actionSounds.map(event => event.type), ['jump']);
    f.tick();
    assert.deepEqual(f.actionSounds.map(event => event.type), ['jump', 'land']);
    assert.equal(f.actionSounds[1].surface, 'sand');
  } finally { f.close(); }
});

test('local landing can resume stride contacts only after the real jump touches the ground', () => {
  const f = fixture();
  try {
    f.world.setLocalAvatar({ id: 'self', nickname: 'me' });
    f.world.setInput(1, 0); f.world.jump(); f.tick(25);
    const airborne: any = f.animationCalls.findLast(call => call.id === 'self');
    airborne.motion.onFootstep({ foot: 'left', running: false, strength: .62 });
    assert.equal(f.actionSounds.filter(event => event.type === 'step').length, 0);
    f.tick(Math.ceil(JUMP_DURATION*JUMP_LANDING/.016)-25);
    assert.equal(f.world.getPose().action, 'jump', 'the landing recovery still belongs to the current jump');
    assert.ok(f.world.getPose().actionProgress >= JUMP_LANDING);
    const grounded: any = f.animationCalls.findLast(call => call.id === 'self');
    grounded.motion.onFootstep({ foot: 'right', running: false, strength: .62 });
    assert.equal(f.actionSounds.filter(event => event.type === 'step').length, 1);
    assert.ok(f.actionSounds.some(event => event.type === 'land'));
  } finally { f.close(); }
});

test('seating and standing sound at completion and foot contacts belong only to the local avatar', () => {
  const f = fixture();
  try {
    f.world.setLocalAvatar({ id: 'self', nickname: 'me' });
    f.world.syncPlayers([{ id: 'friend', nickname: 'friend', x: 5, z: 4, moving: true }]);
    f.tick();
    const local: any = f.animationCalls.findLast(call => call.id === 'self');
    const remote: any = f.animationCalls.findLast(call => call.id === 'friend');
    assert.equal(typeof local.motion.onFootstep, 'function');
    assert.equal(remote.motion.onFootstep, undefined, 'remote footsteps cannot crowd the soundscape');
    local.motion.onFootstep({ foot: 'left', running: false, strength: .62 });
    assert.deepEqual(f.actionSounds.map(event => [event.type, event.surface]), [['step', 'sand']]);
    f.actionSounds.length = 0;
    f.world.setPose({ x: -5, z: 3.6, rotation: 0, moving: false });
    f.world.goToZone('bench'); f.tick(20);
    assert.equal(f.actionSounds.filter(event => event.type === 'sit').length, 0);
    for (let i = 0; i < 500 && f.world.getPose().actionProgress !== 1; i++) f.tick();
    assert.equal(f.actionSounds.filter(event => event.type === 'sit').length, 1);
    assert.equal(f.world.standUp(), true);
    f.tick(8);
    assert.equal(f.actionSounds.filter(event => event.type === 'stand').length, 0);
    f.tick(50);
    assert.equal(f.actionSounds.filter(event => event.type === 'stand').length, 1);
  } finally { f.close(); }
});

test('bench entry uses backward footfalls, a stationary settle and lowering; exit rises before walking', () => {
  const f = fixture();
  try {
    const seat = HARBOR_SEATS[0], approach = benchApproach(seat);
    f.world.setPose({ ...approach, rotation: seat.rotation, moving: false });
    assert.equal(f.world.sitOnBench(seat.benchId), true);
    f.tick(45);
    let call: any = f.animationCalls.at(-1);
    assert.equal(f.world.getPose().action, 'sit', 'the public seat claim stays reserved throughout the steps');
    assert.equal(call.moving, true); assert.equal(call.motion.action, 'idle'); assert.equal(call.motion.backward, true);
    assert.equal(call.motion.careful,true,'bench foot placement stays narrow when normal walking becomes faster');
    f.tick(55);
    call = f.animationCalls.at(-1);
    assert.equal(call.moving, false); assert.equal(call.motion.action, 'idle', 'let planted recovery finish before lowering');
    assert.equal(call.motion.careful,true);
    f.tick(30);
    call = f.animationCalls.at(-1);
    assert.equal(call.moving, false); assert.equal(call.motion.action, 'sit');
    for (let i = 0; i < 200 && f.world.getPose().actionProgress !== 1; i++) f.tick();
    assert.equal(f.world.standUp(), true);
    f.tick(15); call = f.animationCalls.at(-1);
    assert.equal(call.moving, false); assert.equal(call.motion.action, 'sit');
    f.tick(30); call = f.animationCalls.at(-1);
    assert.equal(call.moving, true); assert.equal(call.motion.action, 'idle'); assert.equal(call.motion.backward, false);
    assert.equal(call.motion.careful,true,'forward exit also retains the calibrated bench step');
    f.tick(90);
    assert.equal(f.world.getPose().action, undefined);
  } finally { f.close(); }
});

test('interrupting a backward seat approach preserves the root and settles before reversing direction', () => {
  const f = fixture();
  try {
    const seat = HARBOR_SEATS[0], approach = benchApproach(seat);
    f.world.setPose({ ...approach, rotation: seat.rotation, moving: false });
    f.world.sitOnBench(seat.benchId); f.tick(65);
    const before = f.world.getPose();
    assert.equal(f.world.standUp(), true); f.tick();
    const reversed = f.world.getPose();
    assert.ok(Math.hypot(reversed.x-before.x,reversed.z-before.z)<.001, 'the direction change must not teleport the guest');
    f.tick(25);
    const settled = f.world.getPose();
    assert.ok(Math.hypot(settled.x-before.x,settled.z-before.z)<.001, 'finish the planted recovery before starting forward');
    f.tick(150);
    assert.equal(f.world.getPose().action, undefined);
    assert.ok(Math.hypot(f.world.getPose().x-approach.x,f.world.getPose().z-approach.z)<.001);
  } finally { f.close(); }
});

test('cancelling the initial bench turn leaves the current standing rotation intact', () => {
  const f = fixture();
  try {
    const seat = HARBOR_SEATS[0], approach = benchApproach(seat);
    f.world.setPose({ ...approach, rotation: seat.rotation - Math.PI, moving: false });
    f.world.sitOnBench(seat.benchId); f.tick(8);
    const turning = f.world.getPose();
    assert.equal(turning.actionProgress, 0);
    assert.equal(f.world.standUp(), true); f.tick();
    assert.equal(f.world.getPose().action, undefined);
    near(f.world.getPose().rotation, turning.rotation);
  } finally { f.close(); }
});

test('a friend stays at its real turn or settling position until a new seat-progress packet arrives', () => {
  const f = fixture();
  try {
    f.world.setLocalAvatar({ id: 'self', nickname: 'me' });
    const seat = HARBOR_SEATS[0], approach = benchApproach(seat);
    const friend = { id: 'friend', nickname: 'friend', x: seat.x, z: seat.z, rotation: seat.rotation, moving: false, action: 'sit', seatId: seat.id, actionProgress: 0 };
    f.world.syncPlayers([friend]); f.tick(20);
    const person = f.scene().children.find((node: any) => node.userData.oseyPlayerId === 'friend');
    near(person.position.x, approach.x); near(person.position.z, approach.z);
    f.world.syncPlayers([{ ...friend, actionProgress: .5 }]); f.tick(30);
    const paused = person.position.clone();
    f.tick(60);
    assert.ok(person.position.distanceTo(paused)<.005, 'cached snapshots cannot invent continued seat movement');
  } finally { f.close(); }
});

test('a remote seat approach retains careful feet and its own half-unit pace when normal walking is faster', () => {
  const f=fixture();
  try {
    f.world.setLocalAvatar({id:'self',nickname:'me'});
    const seat=HARBOR_SEATS[0];
    const friend={id:'friend',nickname:'friend',x:seat.x,z:seat.z,rotation:seat.rotation,moving:false,action:'sit',seatId:seat.id,actionProgress:0};
    f.world.syncPlayers([friend]);f.tick();
    let call:any=f.animationCalls.findLast(value=>value.id==='friend');
    assert.equal(call.motion.careful,true,'turning and planted holds also retain the narrow bench stance');
    f.world.syncPlayers([{...friend,actionProgress:.3}]);f.tick();
    call=f.animationCalls.findLast(value=>value.id==='friend');
    assert.equal(call.moving,true);assert.equal(call.motion.backward,true);assert.equal(call.motion.careful,true);
    assert.ok(call.motion.distance>0&&call.motion.distance<=SEAT_STEP_SPEED*call.motion.dt*1.5,'network catch-up uses the calibrated bench pace, not the new walking speed');
    assert.ok(call.motion.speed<=.75);
  } finally {f.close();}
});

test('click navigation escapes a reconciled guest overlap before continuing to the dock',()=>{
  const f=fixture();
  try {
    f.world.setLocalAvatar({id:'self',nickname:'me'});
    f.world.setPose({x:1.8,z:3.2,rotation:0,moving:false});
    f.world.syncPlayers([{id:'guest',nickname:'Guest',x:1.8,z:2.7,rotation:0,moving:false}]);
    assert.equal(f.world.goToZone('dock'),true);
    f.tick(1400);
    const pose=f.world.getPose();assert.ok(Math.hypot(pose.x,pose.z+5.9)<.02,'accepted route reaches the dock');
  }finally{f.close();}
});

test('the rendered sand and actual controls share the beach and extended dune elevations',()=>{
  const f=fixture();
  try {
    for(const [x,z]of [[-33,3],[33,4],[-32,39],[32,39],[0,39]]){
      assert.equal(f.world.setPose({x,z,rotation:0,moving:false}),true);
      const actor=f.scene().children.find((node:any)=>node.userData.oseyLocal);
      near(actor.position.y,groundHeightAt(x,z));
    }
    const sand=f.scene().getObjectByName('walkable-beach');
    assert.ok(sand,'clickable terrain is the actual visible sand');
    const p=sand.geometry.attributes.position;
    for(let i=0;i<p.count;i+=37)assert.ok(Math.abs(p.getY(i)+sand.position.y-groundHeightAt(p.getX(i)+sand.position.x,p.getZ(i)+sand.position.z))<1e-6,'Float32 terrain vertices match the shared height field');
    const dune=f.scene().getObjectByName('coastal-inland-dunes');
    const ray=new THREE.Raycaster();
    for (const { x, z } of [SLED_COURSE.start, SLED_COURSE.approach, SLED_COURSE.finish, { x: -16.5, z: 60 }, { x: -5, z: 50 }]) {
      ray.set(new THREE.Vector3(x,12,z),new THREE.Vector3(0,-1,0));
      const [surface]=ray.intersectObject(dune,false);
      assert.ok(surface && Math.abs(surface.point.y-groundHeightAt(x,z))<.025,`Rendered dune supports the sled at ${x}, ${z}`);
    }
  }finally{f.close();}
});

test('running increases real travel speed, publishes only while moving and resets with locked controls',()=>{
  const f=fixture();
  try {
    assert.equal(typeof f.world.setRunning,'function');
    const start={x:-30,z:4,rotation:0,moving:false};f.world.setPose(start);
    f.world.setInput(1,0);f.tick(100);const walk=Math.hypot(f.world.getPose().x-start.x,f.world.getPose().z-start.z);
    f.world.setPose(start);f.world.setRunning(true);f.world.setInput(1,0);f.tick(100);
    const run=Math.hypot(f.world.getPose().x-start.x,f.world.getPose().z-start.z);
    const targetRatio=engine.SEA_RUN_SPEED/engine.SEA_WALK_SPEED;
    assert.ok(run>walk*(targetRatio-.15)&&run<walk*(targetRatio+.05),'run approaches its configured target with a short acceleration blend');
    assert.equal(f.world.getPose().running,true);
    f.world.setInput(0,0);f.tick(2);assert.equal(f.world.getPose().running,undefined);
    f.world.setControlsLocked(true);assert.equal(f.world.setRunning(true),false);
    f.world.setControlsLocked(false);f.world.setInput(1,0);f.tick(5);assert.equal(f.world.getPose().running,undefined);
  }finally{f.close();}
});

test('jump lifts only the visual rig, publishes an action and settles before another jump', () => {
  const f = fixture();
  try {
    assert.equal(typeof f.world.jump, 'function');
    const actor = f.scene().children.find((node: any) => node.userData.oseyLocal);
    assert.equal(f.world.jump(), true);
    assert.equal(f.world.jump(), false, 'held Space cannot stack jumps');
    f.tick(22);
    assert.equal(f.world.getPose().action, 'jump');
    assert.ok(actor.children[0].position.y > .25, 'visual model leaves the floor');
    near(actor.position.y, -.03);
    f.tick(50);
    assert.equal(f.world.getPose().action, undefined, 'idle uses the backwards-compatible pose');
    near(actor.children[0].position.y, 0);
    f.world.setControlsLocked(true);
    assert.equal(f.world.jump(), false);
  } finally { f.close(); }
});

test('bench destination sits, claims a canonical seat and movement stands before walking away', () => {
  const f = fixture();
  try {
    assert.equal(typeof f.world.sitOnBench, 'function');
    f.world.setPose({x:-5,z:3.6,rotation:0,moving:false});
    f.world.goToZone('bench');
    for (let i = 0; i < 500 && f.world.getPose().actionProgress !== 1; i++) f.tick();
    const seated = f.world.getPose();
    assert.equal(seated.action, 'sit');
    assert.match(seated.seatId, /^west-(left|right)$/);
    assert.equal(seated.moving, false);
    assert.equal(f.world.getInteraction().type, 'stand');
    const call: any = f.animationCalls.at(-1);
    assert.equal(call.motion.action, 'sit');
    assert.ok(call.motion.seatHeight > .27 && call.motion.seatHeight < .29);
    f.world.setInput(0, 1); f.tick(120);
    assert.equal(f.world.getPose().action, undefined);
    assert.notEqual(f.world.getPose().z, seated.z);
  } finally { f.close(); }
});

test('nearby real guest takes E priority and occupied seats cannot be reused', () => {
  const f = fixture();
  try {
    assert.equal(typeof f.world.getInteraction, 'function');
    f.world.setLocalAvatar({id:'self',nickname:'me'});
    f.world.setPose({x:-5,z:3.6,rotation:0,moving:false});
    f.world.syncPlayers([{id:'friend',nickname:'Guest · A123',gender:'female',color:'#1755e8',x:-4.9,z:3.5,rotation:0,moving:false}]);
    assert.equal(f.world.getInteraction().type, 'player');
    assert.equal(f.world.getInteraction().player.id, 'friend');
    f.world.syncPlayers([]);
    assert.equal(f.world.getInteraction().type, 'bench');
    assert.equal(f.world.sitOnBench('west'), true); f.tick(240);
    const first = f.world.getPose();
    f.world.standUp(); f.tick(120);
    f.world.syncPlayers([{id:'friend',nickname:'Guest',x:first.x,z:first.z,rotation:first.rotation,moving:false,action:'sit',seatId:first.seatId,actionProgress:1}]);
    assert.equal(f.world.sitOnBench('west'), true); f.tick(420);
    assert.notEqual(f.world.getPose().seatId, first.seatId);
  } finally { f.close(); }
});

test('a full west bench falls back to the east bench and all occupied seats reject another route', () => {
  const f=fixture();
  try {
    const guest=(seat: any,index: number)=>({id:'guest-'+index,nickname:'Guest',x:seat.x,z:seat.z,rotation:seat.rotation,moving:false,action:'sit',actionProgress:1,seatId:seat.id});
    f.world.syncPlayers(HARBOR_SEATS.filter(seat=>seat.benchId==='west').map(guest));
    f.world.setPose({x:6.7,z:6.15,rotation:0,moving:false});
    assert.equal(f.world.getPosition().zone,'bench','both rendered benches are recognized as destinations');
    f.world.goToZone('bench'); f.tick(120);
    assert.match(f.world.getPose().seatId,/^east-/);
    f.world.standUp();
    f.world.syncPlayers(HARBOR_SEATS.map(guest));
    assert.equal(f.world.goToZone('bench'),false);
    for (let i = 0; i < 200 && f.world.getPose().action === 'sit'; i++) f.tick();
    assert.equal(f.world.getPose().action,undefined);
  } finally {f.close();}
});

test('camera axes keep right/up/down directions and diagonal speed through full orbit turns', () => {
  assert.equal(typeof engine.cameraRelativeDirection, 'function');
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.32, -1.7, 8.2]) {
    for (const [x, z] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1]]) {
      const movement = engine.cameraRelativeDirection(x, z, yaw), length = Math.max(1, Math.hypot(x, z));
      near(movement.x * Math.cos(yaw) - movement.z * Math.sin(yaw), x / length);
      near(movement.x * Math.sin(yaw) + movement.z * Math.cos(yaw), z / length);
      near(Math.hypot(movement.x, movement.z), 1);
    }
  }
});

test('orbiting keeps the follow radius instead of cutting through the character', () => {
  const f=fixture();
  try {
    f.world.setPose({x:0,z:5,rotation:0,moving:false});
    f.drag(420); f.tick(2);
    const target=new THREE.Vector3(0,.67,5);
    assert.ok(f.camera().position.distanceTo(target)>8.5,'a large orbit must not temporarily zoom into the avatar');
  } finally {f.close();}
});

test('the portrait follow camera keeps the avatar centered through side and rear orbits',()=>{
  const f=fixture();
  try {
    f.world.setPose({x:0,z:5,rotation:0,moving:false});
    for(const dx of [205,205,-410,-205]){
      f.drag(dx);f.tick(80);f.camera().updateMatrixWorld(true);
      const actor=f.scene().children.find((node:any)=>node.userData.oseyLocal);
      const projected=actor.position.clone().add(new THREE.Vector3(0,.9,0)).project(f.camera());
      assert.ok(Math.abs(projected.x)<.15,'orbit must not push the character off a narrow screen');
    }
  }finally{f.close();}
});

test('an open sheet locks local movement and cancels its route without freezing friends or the sea', () => {
  const f = fixture();
  try {
    assert.equal(typeof f.world.setControlsLocked, 'function');
    f.world.setLocalAvatar({ id: 'self', nickname: 'me' });
    f.world.syncPlayers([{ id: 'friend', nickname: 'friend', x: 2, z: 4, rotation: 0, moving: false }]);
    f.world.goToZone('dock'); f.tick(10);
    assert.equal(f.world.getPose().moving, true);
    f.world.setControlsLocked(true);
    const stopped = f.world.getPose();
    assert.equal(stopped.moving, false);
    assert.equal(f.poses.at(-1)?.moving, false, 'the room receives the stop immediately');
    f.world.setPose(stopped); // Settle the real follow camera before trying a locked drag.
    const cameraBefore = f.camera().position.clone();
    f.world.syncPlayers([{ id: 'friend', nickname: 'friend', x: 4, z: 4, rotation: 0, moving: true }]);
    const friend = f.scene().children.find((node: any) => node.userData.oseyPlayerId === 'friend');
    const water = f.scene().children.find((node: any) => node.geometry?.parameters?.width === 120);
    const waveBefore = water.geometry.attributes.position.array[1];
    f.world.setInput(1, 1); f.world.goToZone('bench'); f.drag(160); f.tick(20);
    assert.deepEqual(f.world.getPose(), stopped, 'new movement and destinations are ignored while locked');
    assert.ok(f.camera().position.distanceTo(cameraBefore) < 1e-8, 'a locked drag cannot rotate the scene');
    assert.ok(friend.position.x > 2, 'a real remote avatar still advances');
    assert.notEqual(water.geometry.attributes.position.array[1], waveBefore, 'ocean animation still advances');
    f.world.setControlsLocked(false); f.tick(20);
    assert.deepEqual(f.world.getPose(), stopped, 'closing the sheet cannot resume the previous route or held input');
    f.world.setInput(1, 0); f.tick();
    assert.notEqual(f.world.getPose().x, stopped.x, 'new movement resumes after closing');
  } finally { f.close(); }
});

test('foreground palm foliage clears the default character sightline and returns when the camera turns away', () => {
  const f = fixture();
  try {
    const crowns: any[] = [];
    f.scene().traverse((node: any) => {
      if (node.isGroup && node.userData.oseyFoliageCrown === true) crowns.push(node);
    });
    const newCrowns=crowns.filter(crown=>crown.parent.name==='Park planter palm');
    assert.equal(crowns.length-newCrowns.length, 4, 'the four existing beach palms remain');
    assert.equal(newCrowns.length,5);
    for(const crown of newCrowns){
      const anchor=crown.parent.position;
      assert.ok(MINING_INSTALLATION.planters.some(bed=>Math.hypot(bed.x-anchor.x,bed.z-anchor.z)<.01));
    }
    const foreground = crowns.find(crown => crown.parent.position.x === 4.6 && crown.parent.position.z === 11);
    assert.ok(foreground, 'the real palm from the reported view is present');
    assert.equal(foreground.visible, false, 'near-camera palm leaves must not cover the player');
    f.drag(450); f.tick(90);
    assert.equal(foreground.visible, true, 'foliage is preserved when it is outside the view corridor');
  } finally { f.close(); }
});

test('the actual near-camera palm trunk reveals nearby friends and restores outside their sightline',()=>{
 const f=fixture();try{
  f.world.setLocalAvatar({id:'self'});f.world.syncPlayers([{id:'friend',nickname:'Friend',x:3.3,z:3.2,moving:false}]);f.tick(30);
  const palm=f.scene().children.find((node:any)=>node.isGroup&&node.position.x===4.6&&node.position.z===11);
  assert.ok(palm,'the palm that obscured the actual two-person review exists');
  const trunk=palm.children.find((node:any)=>node.isMesh&&node.geometry.type==='CylinderGeometry');
  assert.ok(trunk.material.opacity<.20,'the foreground trunk must not hide either guest');
  const otherPalm=f.scene().children.find((node:any)=>node.isGroup&&node.position.x===-7.9&&node.position.z===7.6);
  assert.equal(otherPalm.children.find((node:any)=>node.isMesh).material.opacity,1,'unrelated scenery keeps its material');
  f.drag(450);f.tick(90);assert.ok(trunk.material.opacity>.99,'restore the palm after orbiting away');
 }finally{f.close();}
});

test('a foreground lamp fades across the avatar sightline without dimming other scenery or its light', () => {
  const f = fixture();
  try {
    const lamp = f.scene().children.find((node: any) => node.isGroup && node.position.x === -3 && node.position.z === 3);
    const pole = lamp.children[0];
    const light = f.scene().children.find((node: any) => node.isPointLight && node.position.x === -3 && node.position.z === 3);
    const intensity = light.intensity;
    const bench = f.scene().children.find((node: any) => node.isGroup && node.position.x === -5 && node.position.z === 4.5);
    const distantLamp = f.scene().children.find((node: any) => node.isGroup && node.position.x === -1.4 && node.position.z === -6.8);
    f.world.setPose({ x: -5, z: 3.5, rotation: 0, moving: false });
    f.drag(-221); f.tick(100);
    assert.ok(pole.material.opacity >= 0.02 && pole.material.opacity <= 0.03, 'the foreground pole clears the view without leaving a broad translucent veil');
    assert.equal(light.intensity, intensity, 'the pool of light stays lit');
    assert.equal(distantLamp.children[0].material.opacity, 1, 'background lamps stay opaque');
    assert.ok(bench.children.every((node: any) => node.material.opacity === 1), 'shared scenery materials must remain opaque');
    f.drag(221); f.tick(100);
    assert.ok(pole.material.opacity > 0.99, 'the lamp restores when it no longer blocks the avatar');
  } finally { f.close(); }
});

test('the folded museum canopy clears a real rotated mining sightline without fading the rest of the park',()=>{
  const f=fixture();try{
    f.world.setPose({x:MINING_SITE.x,z:MINING_SITE.z-1.6,rotation:0});f.drag(174);f.tick(100);
    near(f.world.getCameraState().yaw,.32-174*.006);
    const scene=f.scene(),pavilion=scene.getObjectByName('OseyMiningPavilion'),roof:any[]=[];
    pavilion.traverse((node:any)=>{if(node.userData.oseyParkRoof===true)roof.push(node);});
    scene.updateMatrixWorld(true);const actor=scene.children.find((node:any)=>node.userData.oseyLocal),target=actor.position.clone();target.y+=.65;
    const range=target.distanceTo(f.camera().position),ray=new THREE.Raycaster(f.camera().position,target.sub(f.camera().position).normalize(),0,range-.20);
    const hit=ray.intersectObjects(roof,true)[0];assert.ok(hit,'the exact camera ray passes through a rendered canopy triangle before reaching the avatar');
    assert.ok(hit.object.material.opacity>=.02&&hit.object.material.opacity<.04,'the foreground canopy must reveal the avatar and working ore');
    assert.equal(hit.object.material.depthWrite,false,'a faded roof cannot keep occluding the character through the depth buffer');
    const sign=scene.getObjectByName('OseyMiningWorkSignBacking'),bed=scene.getObjectByName('OseyBitcoinParkBedRim'),plinth=scene.getObjectByName('OseyMiningPavilionWelcomePlinth');
    assert.notEqual(sign.material,bed.material,'only isolated overhead material copies may fade');
    assert.equal(bed.material.opacity,1);assert.equal(plinth.material.opacity,1);assert.equal(bed.material.depthWrite,true);
    const position=f.world.getPose();assert.equal(f.world.focusMining(),true);f.tick(100);
    assert.ok(roof.every(node=>node.material.opacity>.99),'the intentional whole-park overview retains the full pavilion');
    near(f.world.getPose().x,position.x);near(f.world.getPose().z,position.z);
    f.world.resetView();f.drag(-174);f.tick(100);
    assert.ok(roof.every(node=>node.material.opacity>.99),'the pavilion becomes opaque again when the normal orbit clears it');
  }finally{f.close();}
});

test('the museum back wall clears the actual guest sightline and retains the intentional park overview',()=>{
  const f=fixture();try{
    f.world.setPose({x:-22,z:35,rotation:0});f.tick(100);
    const scene=f.scene(),gallery=scene.getObjectByName('OseyBitcoinMuseumWall');assert.ok(gallery);
    scene.updateMatrixWorld(true);const actor=scene.children.find((node:any)=>node.userData.oseyLocal),target=actor.position.clone();target.y+=.65;
    const range=target.distanceTo(f.camera().position),ray=new THREE.Raycaster(f.camera().position,target.sub(f.camera().position).normalize(),0,range-.20);
    const hit=ray.intersectObject(gallery,true)[0];assert.ok(hit,'the actual gallery lies between the camera and the guest');
    assert.ok(hit.object.material.opacity<.04,'the museum cannot cover a guest walking in front of it');assert.equal(hit.object.material.depthWrite,false);
    const bed=scene.getObjectByName('OseyBitcoinParkBedRim');assert.equal(bed.material.opacity,1,'shared garden ivory stays opaque');
    f.world.focusMining();f.tick(100);assert.ok(hit.object.material.opacity>.99,'the overview restores the museum facade');
  }finally{f.close();}
});

test('the entrance sign fades when it covers the actual head ray while the body still sees its open arch',()=>{
  const f=fixture();try{
    f.world.setPose({x:-19.1,z:30.8,rotation:0});f.drag((.32-2.4)/.006);f.tick(100);
    const scene=f.scene(),entrance=scene.getObjectByName('OseyBitcoinParkEntrance'),actor=scene.children.find((node:any)=>node.userData.oseyLocal);
    scene.updateMatrixWorld(true);
    const hits=(height:number)=>{const target=actor.position.clone();target.y+=height;const range=target.distanceTo(f.camera().position),ray=new THREE.Raycaster(f.camera().position,target.sub(f.camera().position).normalize(),0,range-.20);return ray.intersectObject(entrance,true);};
    assert.equal(hits(.65).length,0);assert.equal(hits(1.35).length,0,'Ordinary torso checks alone miss the foreground lintel');
    const headHit=hits(1.85)[0];assert.ok(headHit,'An actual sign triangle covers the head and nameplate corridor');
    assert.ok(headHit.object.material.opacity>=.02&&headHit.object.material.opacity<.04,'The entrance must reveal a guest below its large sign');
    assert.equal(headHit.object.material.depthWrite,false);
    const bed=scene.getObjectByName('OseyBitcoinParkBedRim'),plinth=scene.getObjectByName('OseyMiningPavilionWelcomePlinth');
    assert.equal(bed.material.opacity,1);assert.equal(plinth.material.opacity,1,'Shared ivory elsewhere must stay opaque');
    assert.notEqual(headHit.object.material,bed.material);
    assert.equal(f.world.focusMining(),true);f.tick(100);
    entrance.traverse((node:any)=>{if(node.isMesh)assert.ok(node.material.opacity>.99,'The intentional park overview restores the complete entrance');});
  }finally{f.close();}
});

test('looking through the actual entrance opening keeps it opaque despite intersecting the enclosing bounds',()=>{
  const f=fixture();try{
    f.world.setPose({x:-15,z:30.5,rotation:0});f.drag((.32-Math.PI)/.006);f.tick(100);
    const scene=f.scene(),entrance=scene.getObjectByName('OseyBitcoinParkEntrance'),actor=scene.children.find((node:any)=>node.userData.oseyLocal);scene.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(entrance);
    for(const height of [.65,1.35,1.85,2.05]){
      const target=actor.position.clone();target.y+=height;const range=target.distanceTo(f.camera().position),ray=new THREE.Raycaster(f.camera().position,target.sub(f.camera().position).normalize(),0,range-.20),point=new THREE.Vector3();
      assert.ok(ray.ray.intersectBox(bounds,point)&&point.distanceTo(f.camera().position)<range-.20,'The enclosing box really crosses the camera corridor');
      assert.equal(ray.intersectObject(entrance,true).length,0,'The visible gap has no occluding triangles');
    }
    entrance.traverse((node:any)=>{if(node.isMesh){assert.ok(node.material.opacity>.999,'An empty arch opening must not cause fading after the orbit settles');assert.equal(node.material.depthWrite,true);}});
  }finally{f.close();}
});

test('the live movement loop follows the dragged camera instead of the avatar facing', () => {
  const f = fixture();
  try {
    f.world.setPose({ x: 0, z: 5, rotation: Math.PI, moving: false });
    f.drag(200); f.tick(30);
    const yaw = 0.32 - 200 * 0.006;
    for (const [x, z] of [[1, 0], [0, -1], [1, -1]]) {
      f.world.setPose({ x: 0, z: 5, rotation: 2.7, moving: false });
      const before = f.world.getPose();
      f.world.setInput(x, z); f.tick();
      const after = f.world.getPose(), expected = engine.cameraRelativeDirection(x, z, yaw);
      near(after.x - before.x, expected.x * 0.016 * engine.SEA_WALK_SPEED);
      near(after.z - before.z, expected.z * 0.016 * engine.SEA_WALK_SPEED);
    }
  } finally { f.close(); }
});

test('blocked boundary input stops the public walking pose and passes zero gait distance', () => {
  const f = fixture();
  try {
    f.world.setLocalAvatar({ id: 'self', nickname: 'me' });
    f.world.setPose({ x: 0, z: 5, rotation: 0, moving: false });
    const before = f.world.getPose();
    f.world.setInput(1, 0); f.tick();
    const walked = f.world.getPose();
    assert.equal(walked.moving, true);
    const movingCall = f.animationCalls.filter(call => call.id === 'self').at(-1)!;
    assert.ok(movingCall.motion, 'the controller receives world movement metadata');
    near(movingCall.motion.distance, Math.hypot(walked.x - before.x, walked.z - before.z));
    near(movingCall.motion.dt, 0.016);
    f.world.setPose({ x: BEACH_BOUNDS.maxX, z: BEACH_BOUNDS.maxZ, rotation: 0, moving: false });
    f.world.setInput(1, 1); f.tick(3);
    assert.deepEqual(f.world.getPose(), { x: BEACH_BOUNDS.maxX, z: BEACH_BOUNDS.maxZ, rotation: 0, moving: false });
    const blockedCall = f.animationCalls.filter(call => call.id === 'self').at(-1)!;
    assert.equal(blockedCall.moving, false);
    assert.equal(blockedCall.motion?.distance, 0);
    assert.equal(f.movementEvents.filter(event => event === 'start').length, 1, 'blocked input cannot repeatedly start walking');
    assert.equal(f.poses.at(-1)?.moving, false);
  } finally { f.close(); }
});

test('remote gait follows observed displacement, bounds catch-up strides and ignores teleports', () => {
  const f = fixture();
  try {
    f.world.setLocalAvatar({ id: 'self', nickname: 'me' });
    const friend = { id: 'friend', nickname: 'friend', x: 2, z: 4, rotation: 0, moving: true };
    f.world.syncPlayers([friend]); f.tick();
    let call = f.animationCalls.filter(value => value.id === 'friend').at(-1)!;
    assert.equal(call.moving, false, 'a stale network moving flag cannot walk in place');
    assert.equal(call.motion?.distance, 0);
    f.world.syncPlayers([{ ...friend, x: 4 }]); f.tick();
    call = f.animationCalls.filter(value => value.id === 'friend').at(-1)!;
    assert.equal(call.moving, true);
    assert.ok(call.motion && call.motion.distance > 0 && call.motion.distance <= engine.SEA_WALK_SPEED * call.motion.dt * 1.5, 'packet catch-up cannot create a huge gait step');
    f.tick(180);
    call = f.animationCalls.filter(value => value.id === 'friend').at(-1)!;
    assert.equal(call.moving, false, 'the avatar settles when its accepted position stops changing');
    f.world.syncPlayers([{ ...friend, x: -7 }]); f.tick();
    call = f.animationCalls.filter(value => value.id === 'friend').at(-1)!;
    assert.equal(call.moving, false);
    assert.equal(call.motion?.distance, 0, 'a snapshot teleport must not advance the foot phase');
  } finally { f.close(); }
});

test('unchanged cached peer actions finish while other peers keep updating', () => {
  const f = fixture();
  try {
    f.world.setLocalAvatar({ id: 'self', nickname: 'me' });
    const jumping = { id: 'jumping', nickname: 'jumping', x: 2, z: 4, rotation: 0, moving: false, action: 'jump', actionProgress: .4 };
    const walking = { id: 'walking', nickname: 'walking', x: -2, z: 5, rotation: 0, moving: true };
    f.world.syncPlayers([jumping, walking]);
    // The host sends the whole cached roster after each individual pose packet.
    // An unchanged peer may stop sending temporarily while its socket remains open.
    for (let packet = 1; packet <= 30; packet++) {
      f.tick(6);
      f.world.syncPlayers([jumping, { ...walking, x: walking.x + packet * .1 }]);
    }
    f.tick(6);
    const call: any = f.animationCalls.filter(value => value.id === 'jumping').at(-1);
    assert.equal(call.motion.action, 'idle', 'another peer cannot restart an unchanged cached jump');
    const actor = f.scene().children.find((node: any) => node.userData.oseyPlayerId === 'jumping');
    near(actor.children[0].position.y, 0);
  } finally { f.close(); }
});

test('a route arrives without a final stride larger than the configured walking step', () => {
  const f = fixture();
  try {
    f.world.setLocalAvatar({ id: 'self', nickname: 'me' });
    f.world.setPose({ x: 0, z: -5.87, rotation: Math.PI, moving: false });
    f.world.goToZone('dock'); f.tick(5);
    const pose = f.world.getPose();
    near(pose.x, 0); near(pose.z, -5.9);
    assert.equal(pose.moving, false);
    const strides = f.animationCalls.filter(call => call.id === 'self' && call.motion && call.motion.dt > 0);
    assert.ok(strides.some(call => call.moving), 'the route actually walks its remaining distance');
    for (const call of strides) assert.ok(call.motion!.distance <= engine.SEA_WALK_SPEED * call.motion!.dt + 1e-8, 'arrival cannot snap ahead of the feet');
  } finally { f.close(); }
});

test('avatar feet sit within one centimeter of the actual sand and dock geometry', () => {
  const f = fixture();
  try {
    const sand = f.scene().children.find((node: any) => node.geometry?.parameters?.width === 70 && node.geometry?.parameters?.height === 0.55);
    const plank = f.scene().children.find((node: any) => node.geometry?.parameters?.width === 2.72 && node.geometry?.parameters?.height === 0.13);
    assert.ok(sand && plank, 'the rendered beach and dock surfaces are present');
    for (const [x, z, floor] of [[2, 3.2, sand], [0, -5.9, plank]] as const) {
      f.world.setPose({ x, z, rotation: 0, moving: false });
      f.tick();
      const avatar = f.scene().children.find((node: any) => node.userData.oseyLocal === true);
      const floorTop = floor.position.y + floor.geometry.parameters.height / 2;
      const gap = avatar.position.y - floorTop;
      assert.ok(gap >= -1e-8 && gap <= 0.010001, `feet must contact the actual surface, gap was ${gap}`);
    }
  } finally { f.close(); }
});

test('getPose is immediately usable and server pose restoration rejects invalid points and clears a queued route', () => {
  const f = fixture();
  try {
    assert.deepEqual(f.world.getPose(), { x: 1.8, z: 3.2, rotation: 0, moving: false });
    f.world.goToZone('dock'); f.tick(10);
    assert.equal(f.world.setPose({ x: -5, z: 3.5, rotation: 1.2, moving: true }), true);
    assert.deepEqual(f.world.getPose(), { x: -5, z: 3.5, rotation: 1.2, moving: false });
    f.tick(30);
    assert.deepEqual(f.world.getPose(), { x: -5, z: 3.5, rotation: 1.2, moving: false });
    f.world.setInput(1, 1);
    assert.equal(f.world.setPose({ x: -5, z: 3.5, rotation: 1.2 }), true);
    f.tick(10);
    assert.deepEqual(f.world.getPose(), { x: -5, z: 3.5, rotation: 1.2, moving: false });
    for (const invalid of [null, {}, { x: NaN, z: 4, rotation: 0 }, { x: 4, z: -5, rotation: 0 }, { x: 0, z: 5, rotation: Infinity }]) {
      assert.equal(f.world.setPose(invalid), false);
      assert.deepEqual(f.world.getPose(), { x: -5, z: 3.5, rotation: 1.2, moving: false });
    }
    assert.deepEqual(Object.keys(f.poses.at(-1)!).sort(), ['moving', 'rotation', 'x', 'z']);
  } finally { f.close(); }
});

test('16 emoji names retain the distinguishing remote suffix and snapshots interpolate/remove actual players', () => {
  const f = fixture();
  try {
    f.world.setLocalAvatar({ id: 'self', nickname: 'me' });
    const nickname = '🌊'.repeat(16) + ' · A9F2';
    f.world.syncPlayers([{ id: 'self', nickname: 'me', x: 0, z: 5 }, { id: 'friend', nickname, x: 2, z: 4, rotation: 0, moving: false }]);
    assert.ok(f.labels.includes(nickname), 'remote label must not cut an emoji surrogate or the suffix');
    const remote = f.scene().children.find((node: any) => node.userData.oseyPlayerId === 'friend');
    assert.ok(remote, 'one actual remote rig is created');
    assert.equal(f.scene().children.filter((node: any) => node.userData.oseyLocal === false).length, 1);
    f.world.syncPlayers([{ id: 'friend', nickname, x: 4, z: 4, rotation: 0, moving: true }]);
    f.tick(); assert.ok(remote.position.x > 2 && remote.position.x < 4);
    f.tick(60); near(Math.round(remote.position.x * 1000) / 1000, 4);
    f.world.syncPlayers([]); assert.equal(f.scene().children.includes(remote), false);
  } finally { f.close(); }
});

test('the local identity label renders above a friend at the shared initial spawn', () => {
  const f = fixture();
  try {
    f.world.setLocalAvatar({ id: 'self', nickname: 'me' });
    f.world.syncPlayers([{ id: 'friend', nickname: 'friend', ...f.world.getPose() }]);
    const people = f.scene().children.filter((node: any) => typeof node.userData.oseyLocal === 'boolean');
    const local = people.find((node: any) => node.userData.oseyLocal);
    const remote = people.find((node: any) => !node.userData.oseyLocal);
    const localTag = local.children.find((node: any) => node.isSprite);
    const remoteTag = remote.children.find((node: any) => node.isSprite);
    assert.equal(local.position.x, remote.position.x);
    assert.equal(local.position.z, remote.position.z);
    assert.ok(localTag.renderOrder > remoteTag.renderOrder, 'the local “me” label wins when identities overlap');
  } finally { f.close(); }
});

test('paper boats share a single colored body mesh and release shared resources after the final user', () => {
  const f = fixture();
  let geometryDisposals = 0, materialDisposals = 0;
  try {
    f.world.addBoat({ id: 'paper-a', color: '#1755e8' });
    f.world.addBoat({ id: 'paper-b', color: '#1755e8', mine: true });
    f.world.addBoat({ id: 'paper-c', color: '#ead8ae' });
    const body = (id: string) => f.scene().children.find((node: any) => node.userData.oseyBoatId === id).getObjectByName('paper-boat-body');
    const first = body('paper-a'), second = body('paper-b'), third = body('paper-c');
    assert.ok(first?.isMesh, 'all twelve paper folds render in one body mesh');
    assert.equal(first.geometry.attributes.position.count, 36);
    assert.equal(first.geometry, second.geometry, 'same-color boats share their immutable folded geometry');
    assert.notEqual(first.geometry, third.geometry, 'each paper color retains its own face shades');
    assert.equal(first.material, second.material);
    assert.equal(first.material, third.material);
    assert.equal(first.material.vertexColors, true);
    const base = new THREE.Color('#1755e8'), bright = base.clone().lerp(new THREE.Color(0xffffff), .25);
    const colors = first.geometry.attributes.color;
    near(colors.getX(0), Math.fround(base.r));
    near(colors.getY(0), Math.fround(base.g));
    near(colors.getX(6), Math.fround(bright.r));
    first.geometry.addEventListener('dispose', () => geometryDisposals++);
    first.material.addEventListener('dispose', () => materialDisposals++);
    assert.equal(f.world.removeBoat('paper-a'), true);
    assert.equal(geometryDisposals, 0, 'removing one boat leaves another boat’s shared body valid');
    f.tick();
    assert.equal(f.world.removeBoat('paper-b'), true);
    assert.equal(geometryDisposals, 1, 'unused body geometry is released immediately');
    assert.equal(materialDisposals, 0, 'the common material remains available for other colors');
  } finally { f.close(); }
  assert.equal(geometryDisposals, 1, 'world cleanup does not dispose an already removed geometry twice');
  assert.equal(materialDisposals, 1);
});

test('identity labels update their own ancestors without traversing the entire scene before rendering', () => {
  const f = fixture();
  try {
    const scene = f.scene(), updateMatrixWorld = scene.updateMatrixWorld;
    let fullTraversals = 0;
    scene.updateMatrixWorld = function(...args: any[]) { fullTraversals++; return updateMatrixWorld.apply(this, args); };
    f.world.addBoat({ id: 'label-check' });
    f.world.syncPlayers([{ id: 'friend', nickname: 'friend', x: 2, z: 4, rotation: 0, moving: false }]);
    f.tick(3);
    assert.equal(fullTraversals, 0, 'the renderer owns the full traversal, labels only need avatar ancestors');
    const friend = scene.children.find((node: any) => node.userData.oseyPlayerId === 'friend');
    assert.ok(friend.children.find((node: any) => node.isSprite).visible);
  } finally { f.close(); }
});

test('deleting a colliding boat leaves the same placement as a freshly restored snapshot', () => {
  let livePosition: { x: number; z: number };
  const f = fixture();
  try {
    // These two IDs share the same initial hash slot and require collision resolution.
    f.world.addBoat({ id: 'boat-1', mine: false });
    f.world.addBoat({ id: 'boat-30', mine: true, animate: true });
    f.tick(210); // Let the real launch finish before the other boat is deleted.
    const remaining = f.scene().children.find((node: any) => node.userData.oseyBoatId === 'boat-30');
    assert.equal(f.world.removeBoat('boat-1'), true);
    f.tick();
    livePosition = { x: remaining.position.x, z: remaining.position.z };
    const next = { ...livePosition };
    f.tick();
    assert.deepEqual({ x: remaining.position.x, z: remaining.position.z }, next, 'allocation must not restart the finished launch');
  } finally { f.close(); }
  const restored = fixture();
  try {
    restored.world.addBoat({ id: 'boat-30', mine: true });
    restored.tick();
    const boat = restored.scene().children.find((node: any) => node.userData.oseyBoatId === 'boat-30');
    near(livePosition!.x, boat.position.x);
    near(livePosition!.z, boat.position.z);
  } finally { restored.close(); }
});


test('mining approaches a safe rock anchor, emits one request and holds its finished pose until acknowledged',()=>{
 const f=fixture(),now=Date.now;let time=100000;Date.now=()=>time;
 try{
  assert.equal(typeof f.world.requestMining,'function');
  f.world.setPose({x:MINING_SITE.x,z:MINING_SITE.z-MINING_SITE.approachRadius,rotation:0});
  assert.equal(f.world.requestMining(),true);assert.equal(f.miningRequests.length,1);
  const actionId=f.miningRequests[0].actionId;
  assert.equal(f.world.beginMining({actionId,startedAt:time,endsAt:time+MINING_DURATION_MS}),true);
  f.tick();assert.equal(f.world.getPose().action,'mine');assert.equal(f.world.getPose().actionId,actionId);
  const initial=f.world.getPose().actionProgress;time+=1000000;f.tick(16,250);near(f.world.getPose().actionProgress-initial,.5);
  time-=2000000;f.tick(16,250);f.tick(4);assert.equal(f.miningFinished.length,1);assert.equal(f.world.getPose().action,'mine');
  f.world.cancelMining();assert.equal(f.world.getPose().action,undefined);assert.equal(f.miningCancels.length,0,'app acknowledgement must not cancel a finished reward');
 }finally{Date.now=now;f.close();}
});
test('movement immediately interrupts mining and a late start acknowledgement cannot freeze a moving guest',()=>{
 const f=fixture(),now=Date.now;Date.now=()=>100000;
 try{
  f.world.setPose({x:MINING_SITE.x,z:MINING_SITE.z-MINING_SITE.approachRadius,rotation:0});f.world.requestMining();
  const active={actionId:f.miningRequests[0].actionId,startedAt:100000,endsAt:108000};
  f.world.setInput(1,0);assert.equal(f.world.beginMining(active),false);f.world.setInput(0,0);
  f.world.requestMining();active.actionId=f.miningRequests.at(-1).actionId;assert.equal(f.world.beginMining(active),true);
  f.world.setInput(1,0);assert.equal(f.miningCancels.length,2,'the pending start and the later active attempt each cancel once');assert.equal(f.miningCancels.at(-1).actionId,active.actionId);assert.equal(f.world.getPose().action,undefined);f.tick(5);assert.notEqual(f.world.getPose().x,MINING_SITE.x);
 }finally{Date.now=now;f.close();}
});
test('glowing boat metadata creates a bounded cosmetic trail without changing ordinary boats',()=>{
 const f=fixture();try{f.world.addBoat({id:'glow',color:'#1755e8',effect:'mining-glow',animate:true});f.world.addBoat({id:'plain'});f.tick();
 const glow=f.scene().children.find((x:any)=>x.userData.oseyBoatId==='glow'),plain=f.scene().children.find((x:any)=>x.userData.oseyBoatId==='plain');
 assert.ok(glow.getObjectByName('mining-boat-glow'));assert.ok(!plain.getObjectByName('mining-boat-glow'));
 f.world.removeBoat('glow');assert.ok(!f.scene().children.some((x:any)=>x.userData.oseyBoatId==='glow'));
 }finally{f.close();}
});

test('a friend occupying the chosen mining anchor mid-route redirects us to another safe working position',()=>{
 const f=fixture();try{
  f.world.setPose({x:MINING_SITE.x+5,z:MINING_SITE.z+2.4,rotation:Math.PI});assert.equal(f.world.requestMining(),true);
  f.tick(45);
  f.world.syncPlayers([{id:'mining-neighbor',nickname:'친구',gender:'male',x:MINING_SITE.x+MINING_SITE.approachRadius,z:MINING_SITE.z,rotation:Math.PI,moving:false}]);
  f.tick(900);
  assert.equal(f.miningRequests.length,1,'arriving at a blocked anchor must retry a free anchor rather than starting too far away');
  const pose=f.world.getPose();assert.ok(Math.hypot(pose.x-MINING_SITE.x,pose.z-MINING_SITE.z)<=MINING_SITE.approachRadius+.08);
  assert.ok(Math.hypot(pose.x-(MINING_SITE.x+MINING_SITE.approachRadius),pose.z-MINING_SITE.z)>=PLAYER_CLEARANCE-.001);
 }finally{f.close();}
});

test('a player-blocked correction retains deliberate mining navigation from the dock and requests work once beside a friend',()=>{
  const f=fixture();try{
    f.world.setPose({x:0,z:-5.9,rotation:0});
    const friend={id:'working-neighbor',nickname:'Friend',x:MINING_SITE.x,z:MINING_SITE.z-MINING_SITE.approachRadius,rotation:0,moving:false};f.world.syncPlayers([friend]);
    assert.equal(f.world.goToZone('mining'),true);f.world.setRunning(true);f.tick(45);
    const corrected=f.world.getPose();assert.equal(f.world.getInteraction().type,'walk-mining');
    assert.equal(f.world.setPose({...corrected,moving:false},{preserveInput:true}),true);
    assert.equal(f.world.getInteraction().type,'walk-mining','the correction retains the explicit destination and its arrival action');
    f.tick(2000);assert.equal(f.miningRequests.length,1,'arrival emits exactly one fresh work request');
    const atRock=f.world.getPose();assert.ok(Math.hypot(atRock.x-MINING_SITE.x,atRock.z-MINING_SITE.z)<=MINING_SITE.approachRadius+.08);
    assert.ok(Math.hypot(atRock.x-friend.x,atRock.z-friend.z)>=PLAYER_CLEARANCE-.001,'the arriving guest keeps the occupied working position clear');
    const active={actionId:f.miningRequests[0].actionId,startedAt:100000,endsAt:100000+MINING_DURATION_MS};
    assert.equal(f.world.beginMining(active),true);f.tick(120);assert.equal(f.world.getPose().action,'mine');assert.equal(f.miningRequests.length,1);
  }finally{f.close();}
});

test('ordinary snapshot restoration still cancels an earlier mining destination rather than inventing arrival work',()=>{
  const f=fixture();try{
    f.world.setPose({x:0,z:-5.9,rotation:0});f.world.goToZone('mining');f.tick(45);const restored=f.world.getPose();
    f.world.setPose({...restored,moving:false});assert.notEqual(f.world.getInteraction().type,'walk-mining');f.tick(2000);
    near(f.world.getPose().x,restored.x);near(f.world.getPose().z,restored.z);assert.equal(f.miningRequests.length,0);
  }finally{f.close();}
});

test('a correction never turns canceled active mining into pending navigation or accepts the stale work acknowledgement',()=>{
  for(const preserveInput of [false,true]){
    const f=fixture();try{
      f.world.setPose({x:MINING_SITE.x,z:MINING_SITE.z-MINING_SITE.approachRadius,rotation:0});f.world.requestMining();
      const active={actionId:f.miningRequests[0].actionId,startedAt:100000,endsAt:100000+MINING_DURATION_MS};assert.equal(f.world.beginMining(active),true);f.tick(10);
      const pose=f.world.getPose();f.world.setPose({x:pose.x,z:pose.z,rotation:pose.rotation,moving:false},{preserveInput});
      assert.equal(f.world.getPose().action,undefined);assert.notEqual(f.world.getInteraction().type,'walk-mining');assert.equal(f.world.beginMining(active),false);
      f.tick(700);assert.equal(f.miningRequests.length,1);assert.equal(f.miningFinished.length,0,'canceled work cannot finish in the background');assert.equal(f.miningCancels.length,1);
    }finally{f.close();}
  }
});


test('mine overview frames the installation without moving the guest and restores the selected orbit',()=>{
 const f=fixture();try{
  f.drag(70);f.tick(90);const before=f.camera().position.clone(),pose=f.world.getPose();
  assert.equal(f.world.focusMining(),true);f.tick(100);
  assert.ok(f.camera().position.distanceTo(before)>3);near(f.world.getPose().x,pose.x);near(f.world.getPose().z,pose.z);
  f.world.resetView();f.tick(150);assert.ok(f.camera().position.distanceTo(before)<.03,'return to the exact chosen orbit, not a new preset');
 }finally{f.close();}
});
test('mine information is contextual and successful navigation announces its destination once',()=>{
 const f=fixture();try{
  const node=MINING_INSTALLATION.info.find(item=>item.id==='nodes')!;f.world.setPose({x:node.x+1.3,z:node.z,rotation:0});assert.equal(f.world.getInteraction().type,'mining-info');assert.equal(f.world.getInteraction().id,'nodes');
  assert.equal(f.world.readMiningInfo('nodes'),true);assert.equal(f.miningInfo[0].id,'nodes');
  assert.equal(f.world.readMiningInfo('forged'),false);
  f.world.goToZone('dock');assert.equal(f.navigationStarts.length,1);assert.deepEqual(f.navigationStarts[0],{x:0,z:-5.9});
 }finally{f.close();}
});


test('moving between overview visits retains the original chosen camera until return',()=>{
 const f=fixture();try{f.drag(65);f.tick(90);const saved=f.world.getCameraState();f.world.focusMining();f.tick(90);f.world.setInput(1,0);f.tick(5);f.world.setInput(0,0);f.world.focusMining();f.tick(90);f.world.resetView();f.tick(130);const restored=f.world.getCameraState();near(restored.yaw,saved.yaw);near(restored.elevation,saved.elevation);near(restored.distance,saved.distance);}finally{f.close();}
});

test('a dock occupied by a friend chooses another real launch spot and reroutes when occupancy changes',()=>{
 for(const arrivesLater of [false,true]){const f=fixture();try{
  const friend={id:'dock-neighbor',nickname:'친구',gender:'male',x:0,z:-5.9,rotation:0,moving:false};
  if(!arrivesLater)f.world.syncPlayers([friend]);assert.equal(f.world.goToZone('dock'),true);f.tick(100);
  if(arrivesLater)f.world.syncPlayers([friend]);f.tick(1100);
  const pose=f.world.getPose();assert.ok(f.world.getPosition().nearDock);assert.ok(Math.hypot(pose.x,pose.z+5.9)>=PLAYER_CLEARANCE-.001);assert.ok(Math.hypot(pose.x-f.navigationStarts.at(-1).x,pose.z-f.navigationStarts.at(-1).z)<.01);
 }finally{f.close();}}
});


test('park navigation keeps its own walking context and leaves the old beach clear',()=>{
 const f=fixture();try{f.world.setPose({x:-12,z:7.4,rotation:0});assert.equal(f.world.getPosition().zone,'shore');assert.equal(f.world.requestMining(),true);assert.equal(f.world.getInteraction().type,'walk-mining');assert.ok(f.viewChanges.includes(true),'guided camera exposes the return control');f.world.setInput(1,0);assert.notEqual(f.world.getInteraction().type,'walk-mining');}finally{f.close();}
});

const PET_TEST_SELF='a'.repeat(64),PET_TEST_FRIEND='b'.repeat(64);
function acceptedPetEvent(f: ReturnType<typeof fixture>, playerId?: string) {
  const dog=f.scene().getObjectByName('beach-life-dog');
  return {type:'beach-life',id:'dog',action:'pet',actionId:'12345678-1234-4234-8234-123456789abc',at:Date.now()/1000-.6,x:dog.position.x,z:dog.position.z,rotation:0,...(playerId?{playerId}:{})};
}

test('an accepted dog action animates only its identified local actor from the accepted clock',()=>{
  const f=fixture();try{
    f.world.setLocalAvatar({id:PET_TEST_SELF});f.tick();
    const event=acceptedPetEvent(f,PET_TEST_SELF);
    f.world.setPose({x:event.x,z:event.z+.95,rotation:Math.PI,moving:false});
    assert.equal(f.world.applyBeachAction(event),true);f.tick();
    const call:any=f.animationCalls.findLast(item=>item.id===PET_TEST_SELF);
    assert.ok(call.motion.petProgress>.18&&call.motion.petProgress<.22,'the server event age is retained instead of replaying the bend from zero');
    assert.equal(call.moving,false);assert.equal(call.motion.action,'idle');
    f.tick(210);
    const ended:any=f.animationCalls.findLast(item=>item.id===PET_TEST_SELF);
    assert.equal(ended.motion.petProgress,undefined,'the brief accepted pet action expires');
  }finally{f.close();}
});

for(const interrupt of ['move','jump','restore'] as const)test(`a local dog pet yields to ${interrupt} and does not resume afterward`,()=>{
  const f=fixture();try{
    f.world.setLocalAvatar({id:PET_TEST_SELF});f.tick();
    const event=acceptedPetEvent(f,PET_TEST_SELF);
    f.world.setPose({x:event.x,z:event.z+.95,rotation:Math.PI,moving:false});f.world.applyBeachAction(event);f.tick();
    const latest=():any=>f.animationCalls.findLast(item=>item.id===PET_TEST_SELF);
    assert.ok(Number.isFinite(latest().motion.petProgress));
    if(interrupt==='move'){f.world.setInput(1,0);f.tick();f.world.setInput(0,0);}
    else if(interrupt==='jump'){assert.equal(f.world.jump(),true);f.tick();}
    else {const pose=f.world.getPose();assert.equal(f.world.setPose({...pose,x:pose.x+.12}),true);f.tick();}
    assert.equal(latest().motion.petProgress,undefined,'the interrupted action releases the pet overlay');
    f.tick(interrupt==='jump'?70:8);
    assert.equal(latest().motion.petProgress,undefined,'returning to idle must not resurrect the old pet clock');
  }finally{f.close();}
});

test('peer petting is visible to the other guest, clears on movement and never animates the bystander',()=>{
  const f=fixture();try{
    f.world.setLocalAvatar({id:PET_TEST_SELF});f.world.setPose({x:-20,z:4,rotation:0});f.tick();
    const event=acceptedPetEvent(f,PET_TEST_FRIEND),friend={id:PET_TEST_FRIEND,nickname:'Peer',x:event.x-.95,z:event.z,rotation:Math.PI/2,moving:false};
    f.world.syncPlayers([friend]);assert.equal(f.world.applyBeachAction(event),true);f.tick();
    const latest=(id:string):any=>f.animationCalls.findLast(item=>item.id===id);
    assert.ok(Number.isFinite(latest(PET_TEST_FRIEND).motion.petProgress),'the peer receives the same identified gesture');
    assert.equal(latest(PET_TEST_SELF).motion.petProgress,undefined,'the nearby activity cannot assign a gesture to its observer');
    f.world.syncPlayers([{...friend,x:friend.x-.25,moving:true}]);f.tick();
    assert.equal(latest(PET_TEST_FRIEND).motion.petProgress,undefined);
    f.world.syncPlayers([{...friend,x:friend.x-.25,moving:false}]);f.tick(90);
    assert.equal(latest(PET_TEST_FRIEND).motion.petProgress,undefined,'cached accepted pet events cannot restart when the peer stops');
  }finally{f.close();}
});

test('a legacy dog reaction without an actor keeps the dog response without guessing who to animate',()=>{
  const f=fixture();try{
    f.world.setLocalAvatar({id:PET_TEST_SELF});f.tick();const event=acceptedPetEvent(f);
    f.world.setPose({x:event.x,z:event.z+.95,rotation:Math.PI,moving:false});
    assert.equal(f.world.applyBeachAction(event),true);f.tick();
    const call:any=f.animationCalls.findLast(item=>item.id===PET_TEST_SELF);
    assert.equal(call.motion.petProgress,undefined);
    assert.equal(f.scene().getObjectByName('beach-dog-hearts').visible,true,'legacy public events still animate the corgi');
  }finally{f.close();}
});

test('an explicit short peer teleport snaps once and does not invent a walking stride or retain a pet',()=>{
  const f=fixture();try{
    f.world.setLocalAvatar({id:PET_TEST_SELF});f.world.setPose({x:-20,z:4,rotation:0});f.tick();
    const event=acceptedPetEvent(f,PET_TEST_FRIEND),friend={id:PET_TEST_FRIEND,nickname:'Peer',x:event.x-.95,z:event.z,rotation:Math.PI/2,moving:false};
    f.world.syncPlayers([friend]);f.world.applyBeachAction(event);f.tick();
    const target={...friend,x:friend.x-.65,z:friend.z+.25};
    f.world.syncPlayers([target]);assert.equal(f.world.snapPlayer(target),true);
    const peer=f.scene().children.find((item:any)=>item.userData.oseyPlayerId===PET_TEST_FRIEND);
    near(peer.position.x,target.x);near(peer.position.z,target.z);f.tick();
    const call:any=f.animationCalls.findLast(item=>item.id===PET_TEST_FRIEND);
    near(peer.position.x,target.x);near(peer.position.z,target.z);
    assert.equal(call.moving,false);assert.equal(call.motion.distance,0,'a sub-eight-unit instant move does not interpolate into a giant walk');
    assert.equal(call.motion.petProgress,undefined,'travel clears the old location-bound gesture');
  }finally{f.close();}
});

for(const edge of ['move','emote'] as const)test(`a ${edge} input edge between two frames permanently cancels the local pet gesture`,()=>{
  const f=fixture();try{
    f.world.setLocalAvatar({id:PET_TEST_SELF});f.tick();const event=acceptedPetEvent(f,PET_TEST_SELF);
    f.world.setPose({x:event.x,z:event.z+.95,rotation:Math.PI,moving:false});f.world.applyBeachAction(event);f.tick();
    if(edge==='move'){f.world.setInput(1,0);f.world.setInput(0,0);}
    else{assert.equal(f.world.emote('wave'),true);assert.equal(f.world.cancelEmote(),true);}
    f.tick();const call:any=f.animationCalls.findLast(item=>item.id===PET_TEST_SELF);
    assert.equal(call.motion.petProgress,undefined,'a deliberate different action owns cancellation even when no intervening frame was rendered');
  }finally{f.close();}
});

test('opening camera controls preserves an accepted pet while stopping movement input',()=>{
  const f=fixture();try{
    f.world.setLocalAvatar({id:PET_TEST_SELF});f.tick();const event=acceptedPetEvent(f,PET_TEST_SELF);
    f.world.setPose({x:event.x,z:event.z+.95,rotation:Math.PI,moving:false});f.world.applyBeachAction(event);f.tick();
    f.world.setControlsLocked(true,{preserveEmote:true});f.world.setInput(1,0);f.tick(3);
    let call:any=f.animationCalls.findLast(item=>item.id===PET_TEST_SELF);
    assert.ok(Number.isFinite(call.motion.petProgress),'viewing camera controls leaves the short accepted gesture visible');
    assert.equal(call.moving,false,'camera controls still own movement input');
    f.world.setControlsLocked(false);f.tick();call=f.animationCalls.findLast(item=>item.id===PET_TEST_SELF);
    assert.ok(Number.isFinite(call.motion.petProgress),'closing the camera menu keeps the same gesture clock');
  }finally{f.close();}
});

for(const step of [16,100])test(`moving-dog approach survives real pose transport and authoritative room acceptance at ${step}ms frames`,async()=>{
  const {DatabaseSync}=await import('node:sqlite');
  const {SeaRoom}=await import('../worker/sea-room.ts');
  // @ts-expect-error Actual production semantic-edge sender.
  const {createSeaPoseSender}=await import('../public/sea/pose-transport.js');
  const originalNow=Date.now;let now=10000;Date.now=()=>now;
  const db=new DatabaseSync(':memory:'),incoming:string[]=[],outgoing:any[]=[],peerEvents:any[]=[],blocked:any[]=[],closed:string[]=[];
  const data={player:{id:PET_TEST_SELF,nickname:'Test',gender:'male',color:'blue',badge:'moon',x:1.8,z:3.2,rotation:0,moving:false},lastPoseAt:now,windowAt:now,messages:0};
  const socket={data,deserializeAttachment(){return structuredClone(this.data);},serializeAttachment(value:any){this.data=structuredClone(value);},send(message:string){outgoing.push(JSON.parse(message));},close(_code:number,reason:string){closed.push(reason);}};
  const peer={...socket,data:{...data,player:{...data.player,id:PET_TEST_FRIEND,x:-20,z:4}},send(message:string){peerEvents.push(JSON.parse(message));}};
  const ctx:any={storage:{sql:{exec(query:string,...bindings:any[]){const statement=db.prepare(query);if(statement.columns().length)return statement.all(...bindings);statement.run(...bindings);return[];}},transactionSync(fn:()=>any){db.exec('BEGIN');try{const result=fn();db.exec('COMMIT');return result;}catch(error){db.exec('ROLLBACK');throw error;}}},getWebSockets:()=>[socket,peer]};
  const room=new SeaRoom(ctx),client={readyState:1,bufferedAmount:0,send:(message:string)=>incoming.push(message)};
  const timers=new Map<number,{at:number;callback:()=>void}>();let timerId=0;
  const sender=createSeaPoseSender({getSocket:()=>client,isVisible:()=>true,now:()=>performance.now(),schedule:(callback:()=>void,delay:number)=>{timers.set(++timerId,{at:performance.now()+delay,callback});return timerId;},cancel:(id:number)=>timers.delete(id)});
  const f=fixture({onPose:pose=>sender.send(pose),onBeachAction:request=>{incoming.push(JSON.stringify(request));return true;}});
  const flush=()=>{while(incoming.length)room.webSocketMessage(socket,incoming.shift()!);while(outgoing.length){const event=outgoing.shift();if(event.type==='beach-life'){const before=f.scene().getObjectByName('beach-life-dog').position.clone();accepted.push(event);f.world.applyBeachAction(event);const after=f.scene().getObjectByName('beach-life-dog').position;assert.ok(before.distanceTo(after)<1e-8,'accepted pet retains the already displayed authoritative root without a snap');}else if(event.type==='creature-motion')f.world.applyCreatureMotion(event.creatures);else if(event.type==='beach-action-blocked')blocked.push(event);else if(event.type==='pose-correction')f.world.setPose(event.player,{preserveInput:true});}};
  const accepted:any[]=[];
  const tick=()=>{now+=step;f.tick(1,step);for(const[id,timer]of timers)if(timer.at<=performance.now()){timers.delete(id);timer.callback();}flush();};
  try{
    f.world.setLocalAvatar({id:PET_TEST_SELF});f.world.setPose({x:1.8,z:3.2,rotation:0,moving:false});flush();tick();
    assert.equal(f.world.interactBeachLife('dog'),true);
    for(let i=0;i<Math.ceil(12000/step)&&!accepted.length;i++)tick();
    assert.equal(closed.length,0,'synthetic native transport stays inside the production rate limit');
    assert.equal(accepted.length,1,'walking to the moving corgi must produce a server-accepted pet rather than silently chase it: '+JSON.stringify(blocked));
    assert.equal(blocked.length,0,'the resting approach sends no premature requests rejected as moving or out of range');
    tick();const call:any=f.animationCalls.findLast(item=>item.id===PET_TEST_SELF);
    assert.ok(Number.isFinite(call.motion.petProgress),'the accepted gesture survives the final arrival frame and server pose updates');
    assert.equal(f.scene().getObjectByName('beach-dog-hearts').visible,true);
    const petIndex=peerEvents.findIndex(event=>event.type==='beach-life');
    assert.ok(petIndex>=0,'the actual peer receives the accepted event');
    assert.equal(peerEvents.slice(petIndex+1).some(event=>event.type==='pose'&&event.player.moving),false,'the final approach step must not publish a moving edge after the accepted pet and cancel it for the observer');
  }finally{sender.reset();f.close();db.close();Date.now=originalNow;}
});

for(const edge of ['move','jump'] as const)test(`a peer ${edge} edge before rendering permanently cancels an accepted pet`,()=>{
  const f=fixture();try{
    f.world.setLocalAvatar({id:PET_TEST_SELF});f.world.setPose({x:-20,z:4,rotation:0});f.tick();
    const event=acceptedPetEvent(f,PET_TEST_FRIEND),friend={id:PET_TEST_FRIEND,x:event.x-.95,z:event.z,rotation:Math.PI/2,moving:false};
    f.world.syncPlayers([friend]);f.world.applyBeachAction(event);f.tick();
    f.world.syncPlayers([{...friend,...(edge==='move'?{moving:true}:{action:'jump',actionProgress:0,actionId:'87654321-4321-4321-8321-cba987654321'})}]);
    f.world.syncPlayers([friend]);f.tick();
    const call:any=f.animationCalls.findLast(item=>item.id===PET_TEST_FRIEND);
    assert.equal(call.motion.petProgress,undefined,'a peer cancellation edge cannot disappear between two visual frames');
  }finally{f.close();}
});

for(const distance of [.81,.83])test(`a corgi within the ${distance}-unit pet band is requested without an unnecessary extra approach`,()=>{
  const f=fixture();try{
    f.world.setLocalAvatar({id:PET_TEST_SELF});f.tick();const dog=f.scene().getObjectByName('beach-life-dog');
    f.world.setPose({x:dog.position.x,z:dog.position.z+distance,rotation:Math.PI,moving:false});
    assert.equal(f.world.interactBeachLife('dog'),true);
    assert.equal(f.beachActions.length,1,'small corgi movement inside the accepted band cannot restart a chase');
    assert.equal(f.beachActions[0].id,'dog');
  }finally{f.close();}
});

test('an accepted corgi pet ignores repeated presses until its gesture finishes',()=>{
  const f=fixture();try{
    f.world.setLocalAvatar({id:PET_TEST_SELF});f.tick();const dog=f.scene().getObjectByName('beach-life-dog');
    f.world.setPose({x:dog.position.x,z:dog.position.z+.83,rotation:Math.PI,moving:false});
    assert.equal(f.world.interactBeachLife('dog'),true);assert.equal(f.beachActions.length,1);
    const event={...acceptedPetEvent(f,PET_TEST_SELF),actionId:f.beachActions[0].actionId,at:Date.now()/1000};
    assert.equal(f.world.applyBeachAction(event),true);f.tick();
    for(let i=0;i<3;i++){assert.equal(f.world.interactBeachLife('dog'),true);f.tick(20);}
    assert.equal(f.beachActions.length,1,'pressing again cannot send another request and restart the same accepted pet');
    const call:any=f.animationCalls.findLast(item=>item.id===PET_TEST_SELF);
    assert.ok(call.motion.petProgress>.28&&call.motion.petProgress<.35,'the original gesture clock continues through repeated presses');
    f.tick(150);assert.equal(f.world.interactBeachLife('dog'),true);
    assert.equal(f.beachActions.length,2,'a new deliberate pet is available after the previous gesture expires');
  }finally{f.close();}
});

for(const [width,height] of [[410,650],[390,844],[360,780]])test('portrait skipping view keeps the full standing character above its bottom controls '+width+'x'+height,()=>{
 const f=fixture({width,height});try{
  const spot=SKIPPING_SPOTS[0];f.world.setSkippingMode(true,{spot});f.tick(90);
  const feet=new THREE.Vector3(spot.x,groundHeightAt(spot.x,spot.z),spot.z).project(f.camera());
  const head=new THREE.Vector3(spot.x,groundHeightAt(spot.x,spot.z)+1.8,spot.z).project(f.camera());
  const feetFraction=(1-feet.y)/2,headFraction=(1-head.y)/2;
  assert.ok(feetFraction<.49,'the bottom panel starts at 49% of portrait height; feet projected at '+feetFraction);
  assert.ok(headFraction>.10&&headFraction<feetFraction,'the head stays below the top bar and above the feet');
  assert.ok(feetFraction-headFraction>.12,'the toy character remains large enough to read its throwing gesture');
 }finally{f.close();}
});

for(const [width,height] of [[390,844],[360,780],[1280,800]])test('the skipping camera clears the flight corridor and restores the local name on exit '+width+'x'+height,()=>{
 const f=fixture({width,height});try{
  f.world.setLocalAvatar({id:SKIP_SELF,nickname:'Camera review'});
  const spot=SKIPPING_SPOTS[0];f.world.setSkippingMode(true,{spot});f.tick(90);
  const own=f.scene().children.find((item:any)=>item.userData.oseyLocal),tag=own.getObjectByName('name-tag');
  assert.equal(tag.visible,false,'the owner label must not cover the throwing corridor');
  const event={...skipEvent(),aim:0,at:Date.now()/1000-1.3};f.world.applySkippingThrow(event);f.tick(30);
  const sample=sampleSkippingReplay(event,1.3)!;
  const projectile=new THREE.Vector3(sample.x,sample.y,sample.z).project(f.camera());
  const head=new THREE.Vector3(spot.x,groundHeightAt(spot.x,spot.z)+1.45,spot.z).project(f.camera());
  const headEdge=new THREE.Vector3(spot.x+.45,groundHeightAt(spot.x,spot.z)+1.45,spot.z).project(f.camera());
  assert.ok(projectile.x-head.x>Math.abs(headEdge.x-head.x)+.04,'the first visible skips must clear the head silhouette');
  assert.ok(Math.abs(projectile.x)<.90&&projectile.y>0&&projectile.y<.8,'the early flight remains inside the unobstructed upper scene');
  f.world.setSkippingMode(false);f.tick(90);assert.equal(tag.visible,true,'normal identity labels return with the beach view');
 }finally{f.close();}
});

test('marine school is attached to the world and disposed with it', () => {
  const f=fixture(); const scene=f.scene();
  try { f.tick(); assert.ok(scene.getObjectByName('OseyMarineLife')); }
  finally { f.close(); }
  assert.equal(scene.getObjectByName('OseyMarineLife'),undefined);
});

for(const phase of ['pending','active'])for(const transition of ['controls','pause'])test(phase+' confirmed pickup is cancelled by '+transition+' even when unlocked before any frame',async()=>{
 // Replace only the network asset boundary; exercise the real world, mining
 // site and reward controllers, including the delayed model install path.
 // @ts-expect-error Vendored browser loader used only at the network boundary.
 const {GLTFLoader}=await import('../public/sea/vendor/GLTFLoader.js');
 const original=GLTFLoader.prototype.loadAsync;let resolve:(value:any)=>void=()=>{};
 GLTFLoader.prototype.loadAsync=()=>new Promise(value=>{resolve=value;});
 const f=fixture();
 try{
  const own=f.scene().children.find((item:any)=>item.userData.oseyLocal),actor=own.userData.oseyAvatarController.root;
  const hand=new THREE.Object3D();hand.name='OseyPickupPalm';actor.add(hand);
  const model=new THREE.Group();model.add(new THREE.Mesh(new THREE.BoxGeometry(.52,.52,.06),new THREE.MeshStandardMaterial()));
  assert.equal(f.world.celebrateMiningReward('no-frame-'+phase+'-'+transition),true);
  await new Promise(done=>setImmediate(done));
  if(phase==='active'){resolve({scene:model});await new Promise(done=>setImmediate(done));assert.equal(f.scene().getObjectByName('OseyBitcoinReward').visible,true);}
  if(transition==='controls'){f.world.setControlsLocked(true);f.world.setControlsLocked(false);}
  else{f.world.setPaused(true);f.world.setPaused(false);}
  if(phase==='pending'){resolve({scene:model});await new Promise(done=>setImmediate(done));}
  f.tick();
  assert.equal(f.scene().getObjectByName('OseyBitcoinReward').visible,false,'A transient interruption must permanently cancel the cosmetic');
  const latest:any=f.animationCalls.at(-1);assert.equal(latest.motion.pickupProgress,undefined);
  assert.equal(f.world.celebrateMiningReward('no-frame-'+phase+'-'+transition),false,'Cancellation cannot replay the receipt');
 }finally{f.close();GLTFLoader.prototype.loadAsync=original;}
});

test('mining navigation skips an occupied work anchor and reaches the compact tool working ring',()=>{
 const f=fixture();try{
  f.world.setPose({x:MINING_SITE.x+.8,z:MINING_SITE.z+2.6,rotation:Math.PI,moving:false});
  const occupied={x:MINING_SITE.x,z:MINING_SITE.z+MINING_SITE.approachRadius};
  f.world.syncPlayers([{id:'occupied-work-anchor',nickname:'Friend',gender:'male',...occupied,rotation:Math.PI,moving:false}]);
  assert.equal(f.world.requestMining(),true);assert.equal(f.miningRequests.length,0,'A request waits until the clear working ring is reached');
  const target=f.navigationStarts.at(-1);assert.ok(target);assert.ok(isStandable(target.x,target.z));
  near(Math.hypot(target.x-MINING_SITE.x,target.z-MINING_SITE.z),MINING_SITE.approachRadius);
  assert.ok(Math.hypot(target.x-occupied.x,target.z-occupied.z)>=PLAYER_CLEARANCE,'The occupied candidate stays excluded');
  f.tick(300);assert.equal(f.miningRequests.length,1);near(Math.hypot(f.world.getPose().x-MINING_SITE.x,f.world.getPose().z-MINING_SITE.z),MINING_SITE.approachRadius);
 }finally{f.close();}
});

test('each block verification station is reachable and offers the matching node action',()=>{
  const f=fixture();
  try {
    const [a,b]=Object.values(BLOCK_VERIFICATION_NODES);
    f.world.setPose({...a.approach,rotation:0});
    assert.deepEqual(f.world.getInteraction(),{type:'block-verify',id:a.id});
    assert.equal(f.world.routeToBlockNode(b.id),true);
    f.tick(420);
    assert.deepEqual(f.world.getInteraction(),{type:'block-verify',id:b.id});
    assert.equal(f.world.routeToBlockNode('invalid'),false);
  } finally { f.close(); }
});

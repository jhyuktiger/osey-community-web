import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePlayerPoseCollision, playerPosePosition, type SeaPlayer } from '../worker/sea-core.ts';
// @ts-expect-error Browser module is plain JavaScript, exercised directly at runtime.
import * as worldModule from '../public/sea/world.js';
// @ts-expect-error The vendored Three.js distribution does not include declarations.
import * as THREE from '../public/sea/vendor/three.module.js';
import { HARBOR_SEATS, JUMP_DURATION, JUMP_TAKEOFF, JUMP_LANDING, SEAT_STEP_SPEED, EMOTES } from '../public/sea/harbor-actions.js';
import { BEACH_BOUNDS, groundHeightAt, isStandable, benchApproach, PLAYER_CLEARANCE } from '../public/sea/harbor-layout.js';

type Pose = { x: number; z: number; rotation: number; moving: boolean };
const engine = worldModule as {
  SEA_WALK_SPEED: number;
  createOseyWorld: (three: unknown, mount: unknown, callbacks: unknown) => any;
  cameraRelativeDirection: (x: number, z: number, yaw: number) => { x: number; z: number };
};

function fixture() {
  const saved = new Map<string, PropertyDescriptor | undefined>();
  const setGlobal = (key: string, value: unknown) => {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  };
  const labels: string[] = [], poses: Pose[] = [];
  const animationCalls: { id: unknown; moving: boolean; motion: { distance: number; dt: number } | undefined }[] = [];
  const movementEvents: string[] = [];
  const actionSounds: { type: string; surface?: string; foot?: string }[] = [];
  const viewChanges: boolean[] = [], interactions: any[] = [];
  const frames = new Map<number, (time: number) => void>();
  const listeners = new Map<string, (event: any) => void>();
  let frameId = 0, timestamp = 1000, scene: any, camera: any;
  const mount = { isConnected: true, clientWidth: 410, clientHeight: 650,
    appendChild(node: any) { node.parentNode = this; }, removeChild(node: any) { node.parentNode = null; } };
  const canvas = { style: {}, parentNode: null, setAttribute() {},
    addEventListener(type: string, listener: (event: any) => void) { listeners.set(type, listener); },
    removeEventListener(type: string) { listeners.delete(type); },
    setPointerCapture() {}, hasPointerCapture() { return false; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 410, height: 650 }; } };
  const context = new Proxy({}, { get(_target, key) { return key === 'fillText' ? (text: string) => labels.push(text) : () => {}; }, set() { return true; } });
  setGlobal('window', { devicePixelRatio: 1 });
  setGlobal('document', { hidden: false, body: null, addEventListener() {}, removeEventListener() {},
    createElement() { return { width: 0, height: 0, getContext() { return context; } }; } });
  setGlobal('ResizeObserver', undefined); setGlobal('MutationObserver', undefined);
  setGlobal('requestAnimationFrame', (callback: (time: number) => void) => { frames.set(++frameId, callback); return frameId; });
  setGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  class Renderer {
    domElement = canvas;
    setPixelRatio() {} setClearColor() {} setSize() {} dispose() {} forceContextLoss() {}
    render(value: unknown, view: unknown) { scene = value; camera = view; }
  }
  const world = engine.createOseyWorld({ ...THREE, WebGLRenderer: Renderer }, mount, {
    onPose: (pose: Pose) => poses.push(pose),
    onActionSound: (event: { type: string }) => actionSounds.push(event),
    onViewChange: (changed: boolean) => viewChanges.push(changed),
    onInteractionChange: (interaction: unknown) => interactions.push(interaction),
    onMoveStart: () => movementEvents.push('start'), onMoveStop: () => movementEvents.push('stop'),
    createAvatar: (identity: any) => ({ root: new THREE.Group(), animate(_time: number, moving: boolean, _reduced: boolean, motion?: { distance: number; dt: number }) { animationCalls.push({ id: identity.id, moving, motion: motion && { ...motion } }); }, dispose() {} }),
  });
  const scoped = new Map([...saved.keys()].map(key => [key, Object.getOwnPropertyDescriptor(globalThis,key)]));
  function activate() { for(const [key,descriptor] of scoped) if(descriptor)Object.defineProperty(globalThis,key,descriptor); }
  return { activate, world, labels, poses, animationCalls, movementEvents, actionSounds, viewChanges, interactions, scene: () => scene, camera: () => camera,
    tick(count = 1, stepMs = 16) { activate(); for (let i = 0; i < count; i++) { const ready = [...frames.values()]; frames.clear(); timestamp += stepMs; for (const callback of ready) callback(timestamp); } },
    drag(dx: number) { listeners.get('pointerdown')?.({ pointerId: 1, button: 0, clientX: 100, clientY: 100 }); listeners.get('pointermove')?.({ pointerId: 1, clientX: 100 + dx, clientY: 100 }); listeners.get('pointerup')?.({ pointerId: 1, clientX: 100 + dx, clientY: 100 }); },
    wheel(deltaY: number) { listeners.get('wheel')?.({deltaY,preventDefault() {}}); },
    close() { activate(); world.destroy(); for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key); } } };
}

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);


// Diagnostic regressions: production files remain untouched during investigation.
const remoteOf = (f: any, id = 'friend') => f.scene().children.find((node: any) => node.userData.oseyPlayerId === id);
const separation = (f: any) => { const a = f.world.getPose(), b = remoteOf(f).position; return Math.hypot(a.x-b.x,a.z-b.z); };

test('a remote crossing cannot interpolate straight through a stationary local avatar', () => {
  const f=fixture();
  try {
    f.world.setLocalAvatar({id:'self'}); f.world.setPose({x:-20,z:4,rotation:0,moving:false});
    f.world.syncPlayers([{id:'friend',nickname:'Friend',x:-18,z:4,rotation:0,moving:false}]); f.tick();
    f.world.syncPlayers([{id:'friend',nickname:'Friend',x:-22,z:4,rotation:-Math.PI/2,moving:true}]);
    let minimum=Infinity;
    for(let i=0;i<20;i++){f.tick();minimum=Math.min(minimum,separation(f));}
    assert.ok(minimum>=PLAYER_CLEARANCE-.001,`remote pass min separation=${minimum.toFixed(6)}, expected>=${PLAYER_CLEARANCE}`);
  }finally{f.close();}
});

test('head-on local movement and remote interpolation share the same collision boundary', () => {
  const f=fixture();
  try {
    f.world.setLocalAvatar({id:'self'}); f.world.setPose({x:-20,z:4,rotation:Math.PI/2,moving:false});
    f.world.syncPlayers([{id:'friend',nickname:'Friend',x:-18,z:4,rotation:-Math.PI/2,moving:true}]); f.tick();
    f.world.syncPlayers([{id:'friend',nickname:'Friend',x:-22,z:4,rotation:-Math.PI/2,moving:true}]);
    f.world.setInput(Math.cos(.32),Math.sin(.32));
    let minimum=Infinity;
    for(let i=0;i<20;i++){f.tick();minimum=Math.min(minimum,separation(f));}
    assert.ok(minimum>=PLAYER_CLEARANCE-.001,`head-on min separation=${minimum.toFixed(6)}, expected>=${PLAYER_CLEARANCE}`);
  }finally{f.close();}
});

test('a remote beginning a stationary dance does not keep translating with zero gait distance', () => {
  const f=fixture();
  try {
    f.world.setLocalAvatar({id:'self'}); f.world.setPose({x:-20,z:4,rotation:0,moving:false});
    f.world.syncPlayers([{id:'friend',nickname:'Friend',x:-17,z:4,rotation:0,moving:true}]); f.tick();
    f.world.syncPlayers([{id:'friend',nickname:'Friend',x:-17.18,z:4,rotation:0,moving:false,action:'emote',emote:'dance',actionProgress:0}]);
    f.tick();const start=remoteOf(f).position.clone();
    f.tick(20);const travel=remoteOf(f).position.distanceTo(start);
    const call:any=f.animationCalls.findLast(item=>item.id==='friend');
    assert.equal(call.motion.action,'emote');assert.equal(call.motion.emote,'dance');assert.equal(call.moving,false);assert.equal(call.motion.distance,0);
    assert.ok(travel<.01,`stationary dance translated ${travel.toFixed(6)} while its animation received moving=false/distance=0`);
  }finally{f.close();}
});

test('a seated avatar standing up cannot walk its scripted exit through a nearby guest', () => {
  const f=fixture();
  try {
    f.world.setLocalAvatar({id:'self'});
    const seat=HARBOR_SEATS[0],approach=benchApproach(seat);
    f.world.setPose({...seat,action:'sit',seatId:seat.id,actionProgress:1,moving:false});
    const dx=approach.x-seat.x,dz=approach.z-seat.z,length=Math.hypot(dx,dz);
    const blocker={x:approach.x+dx/length*.50,z:approach.z+dz/length*.50};
    assert.equal(isStandable(blocker.x,blocker.z),true);
    f.world.syncPlayers([{id:'friend',nickname:'Friend',...blocker,rotation:0,moving:false}]);f.tick();
    assert.ok(separation(f)>PLAYER_CLEARANCE,'initial seated actors are separate');
    assert.equal(f.world.standUp(),true);
    let minimum=Infinity;
    for(let i=0;i<120;i++){f.tick();minimum=Math.min(minimum,separation(f));}
    assert.ok(minimum>=PLAYER_CLEARANCE-.001,`scripted exit min separation=${minimum.toFixed(6)}, expected>=${PLAYER_CLEARANCE}`);
    assert.equal(f.world.getPose().action,'sit','a blocked exit waits instead of walking through the guest');
    assert.equal(f.world.getInteraction().phase,'leaving');
    f.world.syncPlayers([]);f.tick(160);
    assert.equal(f.world.getPose().action,undefined,'the exit continues once the guest moves away');
    assert.ok(Math.hypot(f.world.getPose().x-approach.x,f.world.getPose().z-approach.z)<.001);
  }finally{f.close();}
});


test('two actual engines with 96ms server admission preserve accepted and visible separation while walking or running/jumping', () => {
  for(const scenario of [{name:'walk',running:false,jump:false},{name:'run and jump',running:true,jump:true}]) {
    const a=fixture(),b=fixture();
    try {
      a.activate();a.world.setLocalAvatar({id:'a'});a.world.setPose({x:-21,z:4,rotation:Math.PI/2,moving:false});
      b.activate();b.world.setLocalAvatar({id:'b'});b.world.setPose({x:-19,z:4,rotation:-Math.PI/2,moving:false});
      const profiles={a:{id:'a',nickname:'A',gender:'male' as const,color:'blue' as const,badge:'moon' as const},b:{id:'b',nickname:'B',gender:'female' as const,color:'blue' as const,badge:'moon' as const}};
      const accepted:Record<'a'|'b',SeaPlayer>={a:{...profiles.a,...a.world.getPose()},b:{...profiles.b,...b.world.getPose()}};
      let serverMin=Infinity,visualAMin=Infinity,visualBMin=Infinity;
      const admittedDistance=()=>{const pa=playerPosePosition(accepted.a),pb=playerPosePosition(accepted.b);return Math.hypot(pa.x-pb.x,pa.z-pb.z);};
      const admit=(id:'a'|'b',f:any)=>{
        const result=resolvePlayerPoseCollision(accepted[id],f.world.getPose(),Object.values(accepted),id);
        accepted[id]={...profiles[id],...result.pose};
        serverMin=Math.min(serverMin,admittedDistance());
        if(result.blocked){f.activate();f.world.setPose(result.pose,{preserveInput:true});}
      };
      const deliver=()=>{
        admit('a',a);admit('b',b);
        a.activate();a.world.syncPlayers([accepted.b]);b.activate();b.world.syncPlayers([accepted.a]);
      };
      deliver();a.tick();b.tick();
      a.activate();a.world.setRunning(scenario.running);a.world.setInput(Math.cos(.32),Math.sin(.32));
      b.activate();b.world.setRunning(scenario.running);b.world.setInput(-Math.cos(.32),-Math.sin(.32));
      for(let frame=0;frame<125;frame++){
        if(frame===10&&scenario.jump){a.activate();assert.equal(a.world.jump(),true);b.activate();assert.equal(b.world.jump(),true);}
        if(frame%6===0)deliver();
        a.tick();b.tick();
        const pa=a.world.getPose(),pb=b.world.getPose(),rb=remoteOf(a,'b').position,ra=remoteOf(b,'a').position;
        visualAMin=Math.min(visualAMin,Math.hypot(pa.x-rb.x,pa.z-rb.z));
        visualBMin=Math.min(visualBMin,Math.hypot(pb.x-ra.x,pb.z-ra.z));
      }
      assert.ok(serverMin>=PLAYER_CLEARANCE-.001&&visualAMin>=PLAYER_CLEARANCE-.001&&visualBMin>=PLAYER_CLEARANCE-.001,
        `${scenario.name}: admittedMin=${serverMin.toFixed(6)}, viewA=${visualAMin.toFixed(6)}, viewB=${visualBMin.toFixed(6)}, expected>=${PLAYER_CLEARANCE}`);
      if(scenario.jump)for(const f of [a,b])assert.ok(f.animationCalls.some((call:any)=>call.motion?.action==='jump'&&call.motion.actionProgress>.3),'collision corrections cannot erase the active jump');
      a.activate();assert.equal(a.world.emote('dance'),true);b.activate();assert.equal(b.world.emote('dance'),true);deliver();
      const danceStarts=[a.world.getPose(),b.world.getPose()];
      for(let frame=0;frame<60;frame++){if(frame%6===0)deliver();a.tick();b.tick();}
      for(const [index,f] of [a,b].entries()){
        const pose=f.world.getPose();assert.equal(pose.emote,'dance');assert.ok(Math.hypot(pose.x-danceStarts[index].x,pose.z-danceStarts[index].z)<.001,'both dancing roots stay anchored');
        const localId=index===0?'a':'b',peerId=index===0?'b':'a';
        for(const id of [localId,peerId]){const call:any=f.animationCalls.findLast(item=>item.id===id);assert.equal(call.motion.action,'emote');assert.equal(call.motion.emote,'dance');assert.equal(call.moving,false);assert.equal(call.motion.distance,0);}
      }
      assert.ok(admittedDistance()>=PLAYER_CLEARANCE-.001,'simultaneous dance cannot bypass authoritative separation');
    }finally{b.close();a.close();}
  }
});


test('a guest beside a bench pauses the final seat entry and clearing the guest resumes it', () => {
  const f=fixture();
  try {
    f.world.setLocalAvatar({id:'self'});
    const seat=HARBOR_SEATS[0],approach=benchApproach(seat),benchYaw=seat.rotation-Math.PI;
    const blocker={x:seat.x-.99*Math.cos(benchYaw),z:seat.z+.99*Math.sin(benchYaw)};
    assert.equal(isStandable(blocker.x,blocker.z),true);
    f.world.setPose({...approach,rotation:seat.rotation,moving:false});
    f.world.syncPlayers([{id:'friend',nickname:'Friend',...blocker,rotation:0,moving:false}]);f.tick();
    assert.equal(f.world.sitOnBench(seat.benchId),true);
    let minimum=Infinity;
    for(let i=0;i<250;i++){f.tick();minimum=Math.min(minimum,separation(f));}
    assert.ok(minimum>=PLAYER_CLEARANCE-.001,`scripted entry min separation=${minimum.toFixed(6)}, expected>=${PLAYER_CLEARANCE}`);
    assert.equal(f.world.getPose().action,'sit');assert.ok(f.world.getPose().actionProgress<1,'blocked entry cannot finish inside another guest');
    f.world.syncPlayers([]);f.tick(200);
    assert.equal(f.world.getPose().actionProgress,1,'the entry continues after its path becomes free');
    assert.equal(f.world.getPose().seatId,seat.id);
  }finally{f.close();}
});


test('a remote held at the collision edge can still slide around a local guest to a clear endpoint', () => {
  const f=fixture();
  try {
    f.world.setLocalAvatar({id:'self'});f.world.setPose({x:-20,z:20,rotation:0,moving:false});
    f.world.syncPlayers([{id:'friend',nickname:'Friend',x:-21.5,z:20,rotation:0,moving:false}]);f.tick();
    f.world.syncPlayers([{id:'friend',nickname:'Friend',x:-19,z:20,rotation:0,moving:true}]);f.tick(30);
    const endpoint={x:-20,z:20+PLAYER_CLEARANCE+.08};
    assert.equal(isStandable(endpoint.x,endpoint.z,[{x:-20,z:20,radius:.52}]),true,'the target must lie outside the current animated-body clearance');
    f.world.syncPlayers([{id:'friend',nickname:'Friend',...endpoint,rotation:0,moving:true}]);
    let minimum=Infinity;for(let i=0;i<180;i++){f.tick();minimum=Math.min(minimum,separation(f));}
    assert.ok(minimum>=PLAYER_CLEARANCE-.001);
    const position=remoteOf(f).position;
    assert.ok(Math.hypot(position.x-endpoint.x,position.z-endpoint.z)<.03,'a safe endpoint around the guest must remain reachable after a contact');
  }finally{f.close();}
});

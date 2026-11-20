import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Browser module is exercised directly.
import * as photo from '../public/sea/photo-booth.js';
// @ts-expect-error Browser module is exercised directly.
import { createOseyWorld } from '../public/sea/world.js';
// @ts-expect-error Vendored Three.js has no declarations.
import * as THREE from '../public/sea/vendor/three.module.js';
import { isStandable } from '../public/sea/harbor-layout.js';

test('photo poses use the three existing gestures and the scenic spot is standable', () => {
  assert.deepEqual(photo.PHOTO_POSES.map((p: any) => p.id), ['wave', 'heart', 'cheer']);
  assert.ok(isStandable(photo.PHOTO_SPOT.x, photo.PHOTO_SPOT.z));
});

test('photo files use file sharing only when the platform supports that exact file', async () => {
  const file = new File(['png'], 'beach.png', {type:'image/png'});
  let shared: any;
  const native = {canShare:({files}:any) => files[0] === file, share: async (data:any) => {shared=data;}};
  assert.equal(await photo.sharePhotoFile(file, native), 'shared');
  assert.deepEqual(shared.files, [file]);
  assert.equal(Object.hasOwn(shared, 'url'), false, 'photo sharing never substitutes the invite link');
  assert.equal(await photo.sharePhotoFile(file, {canShare:()=>false}), 'unsupported');
  assert.equal(await photo.sharePhotoFile(file, {canShare:()=>true,share:async()=>{throw new DOMException('cancel','AbortError');}}), 'cancelled');
});

function fixture() {
  const saved = new Map<string, PropertyDescriptor|undefined>();
  const set = (key:string,value:any) => {saved.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});};
  const frames = new Map<number,Function>(), events = new Map<string,Function>();
  let index=0, clock=1000, scene:any, camera:any;
  const snapshots:{labels:boolean;rendered:boolean}[]=[];
  let rendered=false;
  const context = new Proxy({}, {get:()=>()=>{},set:()=>true});
  const mount={isConnected:true,clientWidth:390,clientHeight:844,appendChild(node:any){node.parentNode=this;},removeChild(node:any){node.parentNode=null;}};
  const canvas={style:{},width:390,height:844,parentNode:null,setAttribute(){},addEventListener(){},removeEventListener(){},hasPointerCapture(){return false;},getBoundingClientRect(){return {left:0,top:0,width:mount.clientWidth,height:mount.clientHeight};},toBlob(callback:Function){const tags:any[]=[];scene.traverse((node:any)=>{if(node.name==='name-tag')tags.push(node);});snapshots.push({labels:tags.some(tag=>tag.visible),rendered});callback(new Blob(['actual-render'],{type:'image/png'}));rendered=false;}};
  const documentSurface={hidden:false,body:null,addEventListener(type:string,fn:Function){events.set(type,fn);},removeEventListener(type:string){events.delete(type);},createElement(){return {width:0,height:0,getContext(){return context;}};}};
  set('window',{devicePixelRatio:1});set('document',documentSurface);set('performance',{now:()=>clock});set('ResizeObserver',undefined);set('MutationObserver',undefined);
  set('requestAnimationFrame',(fn:Function)=>{frames.set(++index,fn);return index;});set('cancelAnimationFrame',(id:number)=>frames.delete(id));
  class Renderer {domElement=canvas;setPixelRatio(){}setClearColor(){}setSize(w:number,h:number){canvas.width=w;canvas.height=h;}dispose(){}forceContextLoss(){}render(s:any,c:any){scene=s;camera=c;rendered=true;}}
  const world=createOseyWorld({...THREE,WebGLRenderer:Renderer},mount,{createAvatar:()=>({root:new THREE.Group(),animate(){},dispose(){}})});
  world.setLocalAvatar({id:'self'});
  return {world,snapshots,scene:()=>scene,camera:()=>camera,
    tick(n=1){for(let i=0;i<n;i++){const ready=[...frames.values()];frames.clear();clock+=16;ready.forEach(fn=>fn(clock));}},
    hide(){documentSurface.hidden=true;events.get('visibilitychange')?.();},
    resize(w:number,h:number){mount.clientWidth=w;mount.clientHeight=h;world.resize();},
    close(){world.destroy();for(const [key,descriptor] of saved){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}}};
}

test('photo mode holds a real gesture, locks walking and restores the saved action and camera', () => {
  const f=fixture();
  try {
    f.world.setPose({x:1,z:4,rotation:.7,action:'emote',emote:'heart',actionProgress:.3,actionId:'before'});
    f.world.adjustCamera('far');f.tick(100);
    const before=f.world.getPose(), view=f.world.getCameraState();
    assert.equal(f.world.beginPhoto({pose:'wave'}),true);
    f.world.setInput(1,1);f.tick(240);
    const posing=f.world.getPose();
    assert.equal(posing.emote,'wave');assert.equal(posing.actionProgress,.42);assert.equal(posing.moving,false);
    assert.equal(posing.x,before.x);assert.equal(posing.z,before.z);
    assert.equal(f.world.setPhotoPose('dance'),false);assert.equal(f.world.setPhotoPose('cheer'),true);
    assert.equal(f.world.endPhoto(),true);f.tick();
    const after=f.world.getPose();
    assert.equal(after.x,before.x);assert.equal(after.z,before.z);assert.equal(after.rotation,before.rotation);assert.equal(after.emote,before.emote);
    assert.ok(Math.abs(f.world.getCameraState().distance-view.distance)<.05);
  } finally {f.close();}
});

test('photo shutter renders immediately, omits all real name tags and restores labels', async () => {
  const f=fixture();
  try {
    f.world.syncPlayers([{id:'friend',nickname:'Private friend',x:5.2,z:7.9}]);
    f.world.beginPhoto({pose:'heart'});f.tick(2);
    const png=await f.world.capturePhoto();
    assert.equal(png.type,'image/png');assert.deepEqual(f.snapshots,[{labels:false,rendered:true}]);
    f.tick();
    const visible:any[]=[];f.scene().traverse((node:any)=>{if(node.name==='name-tag')visible.push(node.visible);});
    assert.ok(visible.every(Boolean));
  } finally {f.close();}
});

test('portrait/landscape resizing keeps photo framing finite and hiding cancels and restores it', async () => {
  const f=fixture();
  try {
    f.world.setPose({x:1,z:4,rotation:0});f.world.beginPhoto({pose:'wave'});
    for(const [width,height] of [[390,844],[844,390],[1024,1366],[1440,900]]){
      f.resize(width,height);f.tick(2);assert.ok(Number.isFinite(f.camera().position.y));assert.equal((await f.world.capturePhoto()).type,'image/png');
    }
    f.hide();assert.equal(f.world.isPhotoActive(),false);assert.equal(f.world.getPose().x,1);assert.equal(f.world.getPose().z,4);
    await assert.rejects(f.world.capturePhoto(),/photo/i);
  } finally {f.close();}
});

test('an authoritative correction keeps the chosen photo gesture and close keeps the accepted location', () => {
  const f=fixture();
  try {
    f.world.setPose({x:1,z:4,rotation:.7});
    f.world.beginPhoto({pose:'heart'});
    f.world.setPose({x:4,z:4,rotation:.3,moving:false});
    f.tick(2);
    assert.equal(f.world.getPose().emote,'heart');
    assert.equal(f.world.getPose().actionProgress,.42);
    f.world.endPhoto();
    assert.equal(f.world.getPose().x,4);
    assert.equal(f.world.getPose().z,4);
    assert.equal(f.world.getPose().action,undefined);
  } finally {f.close();}
});

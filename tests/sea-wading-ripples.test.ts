import test from 'node:test';import assert from 'node:assert/strict';
// @ts-expect-error Standalone rendering library.
import * as THREE from '../public/sea/vendor/three.module.js';
// @ts-expect-error Standalone visual module.
import {createWadingRipples} from '../public/sea/wading-ripples.js';
test('real shallow travel emits bounded ripples while dry travel, teleports and reduced motion do not',()=>{
 const scene=new THREE.Scene(),view=createWadingRipples(THREE,{scene});
 const update=(t:number,x:number,z:number,reduced=false)=>view.update(t,{players:[{id:'test',x,z,moving:true}],reduced});
 update(0,12,-1.7);assert.ok(view.root.children.every((m:any)=>!m.visible));
 update(.4,12.5,-1.7);assert.ok(view.root.children.some((m:any)=>m.visible));
 for(const mesh of view.root.children.filter((m:any)=>m.visible))assert.equal(mesh.position.y,-.255);
 update(2,12.5,-1.7);assert.ok(view.root.children.every((m:any)=>!m.visible));
 update(3,15,5);update(3.5,15.5,5);assert.ok(view.root.children.every((m:any)=>!m.visible));
 update(4,12,-1.7);update(4.5,12.5,-1.7,true);assert.ok(view.root.children.every((m:any)=>!m.visible));
 let disposed=0;view.root.children[0].geometry.addEventListener('dispose',()=>disposed++);view.dispose();view.dispose();assert.equal(disposed,1);assert.equal(scene.children.length,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Vendored Three.js.
import * as T from '../public/sea/vendor/three.module.js';
let createMarineLife:any;
try { ({createMarineLife}=await import('../public/sea/marine-life.js')); } catch {}

test('the small fish school stays underwater, off the pier and outside walkable sand with bounded drawing cost',()=>{
 assert.equal(typeof createMarineLife,'function');
 const scene=new T.Scene(),life=createMarineLife(T,{scene});
 const root=scene.getObjectByName('OseyMarineLife');assert.ok(root);
 let draws=0,count=0;root.traverse((o:any)=>{if(o.isMesh){draws++;assert.ok(o.isInstancedMesh,'school uses shared instancing');count=Math.max(count,o.count);assert.equal(o.material.depthWrite,false);}});
 assert.ok(draws<=4&&count<=16,'four draws maximum for a small school');
 const body=root.getObjectByName('OseyFishBodies'),matrix=new T.Matrix4(),p=new T.Vector3();
 for(let t=0;t<180;t+=.7){life.update(t,.016,{mode:'day'});for(let i=0;i<body.count;i++){body.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix);assert.ok([p.x,p.y,p.z,...matrix.elements].every(Number.isFinite));assert.ok(Math.abs(p.x)>2,'not inside the pier');assert.ok(p.y<-.34&&p.y>-.85,'all fish remain submerged');assert.ok(p.z<-.55&&p.z>-10,'bounded shallow-water habitat');}}
 life.dispose();assert.equal(root.parent,null);
});
test('fish motion is deterministic and reduced motion holds a calm stationary pose',()=>{
 assert.equal(typeof createMarineLife,'function');
 const a=createMarineLife(T,{scene:new T.Scene()}),b=createMarineLife(T,{scene:new T.Scene()});
 try{a.update(17,.016,{mode:'sunset'});b.update(17,.25,{mode:'sunset'});const ma=a.root.getObjectByName('OseyFishBodies').instanceMatrix.array,mb=b.root.getObjectByName('OseyFishBodies').instanceMatrix.array;assert.deepEqual(ma,mb);
 a.update(20,.016,{reduced:true,mode:'day'});const held=Array.from(ma);a.update(99,.016,{reduced:true,mode:'day'});assert.deepEqual(Array.from(ma),held);
 }finally{a.dispose();b.dispose();}
});
test('disposing the school releases every shared geometry and material once and subsequent updates do nothing',()=>{
 assert.equal(typeof createMarineLife,'function');const scene=new T.Scene(),life=createMarineLife(T,{scene}),resources=new Set<any>(),counts=new Map<any,number>();life.root.traverse((o:any)=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material);}});
 for(const r of resources)r.addEventListener('dispose',()=>counts.set(r,(counts.get(r)||0)+1));life.dispose();life.dispose();life.update(1,.1);for(const r of resources)assert.equal(counts.get(r),1);
 assert.equal(scene.children.length,0);
});

test('submerged fish respect opaque foreground depth and use a single pass per instance mesh',()=>{
 const life=createMarineLife(T,{scene:new T.Scene()});try{life.root.traverse((mesh:any)=>{if(!mesh.isMesh)return;assert.equal(mesh.material.depthTest,true,'pier, visitors and shore must occlude fish');assert.ok(mesh.renderOrder<0,'fish render before the translucent water film');assert.ok(mesh.material.side!==T.DoubleSide||mesh.material.forceSinglePass,'transparent double sides cannot double the mobile draw cost');});}finally{life.dispose();}
});

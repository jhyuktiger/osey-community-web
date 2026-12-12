import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
// @ts-expect-error Vendored Three has no declarations.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error Vendored GLTFLoader has no declarations.
import {GLTFLoader} from '../public/sea/vendor/GLTFLoader.js';
import {COMPANION_ASSETS,createCompanionAssetRig,createBeachCompanionAssets} from '../public/sea/beach-companion-assets.js';
function asset(size=[1,1,2]){const scene=new T.Group(),geometry=new T.BoxGeometry(...size),texture=new T.Texture({width:32,height:32}),material=new T.MeshStandardMaterial({map:texture});scene.add(new T.Mesh(geometry,material));return{scene,geometry,texture,material};}
const box=(a:number[],b:number[])=>[a,b] as [[number,number,number],[number,number,number]];

test('owned generated meshes normalize uniformly to ground or ball center without changing UVs',()=>{
 for(const kind of ['ball','corgi','crab'] as const){const source=asset([2,4,6]),uv=Array.from(source.geometry.attributes.uv.array);const rig=createCompanionAssetRig(T,source,{kind,rotation:[0,Math.PI/2,0]});try{
  const bounds=new T.Box3().setFromObject(rig.root),size=bounds.getSize(new T.Vector3());
  assert.ok(Math.abs(size.x/size.y-6/4)<1e-6,'normalization preserves mesh proportions');
  if(kind==='ball'){assert.ok(Math.abs(Math.max(size.x,size.y,size.z)-.56)<1e-6);assert.ok(bounds.getCenter(new T.Vector3()).length()<1e-6);}
  if(kind==='corgi'){assert.ok(size.y<=.800001&&size.z<=1.200001);assert.ok(Math.abs(bounds.min.y)<1e-6);}
  if(kind==='crab')assert.ok(Math.abs(size.x-.7)<1e-6);
  const visual=rig.root.children.find((n:any)=>n.isMesh);assert.deepEqual(Array.from(visual.geometry.attributes.uv.array),uv);
 }finally{rig.dispose();}}
});

test('explicit inspected head regions move rigidly while neck blending stays bounded over repeated strokes',()=>{
 const source=asset(),rig=createCompanionAssetRig(T,source,{kind:'corgi',profile:{joints:[
  {name:'head',parent:'body',pivot:[0,.35,.15],inner:box([-.4,.2,.2],[.4,.7,.7]),outer:box([-.4,.15,.1],[.4,.7,.7]),limits:[.10,.50,.12]},
  {name:'body',pivot:[0,.3,0],inner:box([-.4,-.1,-.7],[.4,.7,.7])},
 ]}});
 try {
  assert.equal(rig.metadata.rigged,true);const mesh=rig.root.children.find((node:any)=>node.isSkinnedMesh),head=rig.root.getObjectByName('Companion-head');
  const front:number[]=[],body:number[]=[];const positions=mesh.geometry.attributes.position;
  for(let i=0;i<positions.count;i++){if(positions.getZ(i)>.4&&positions.getY(i)>.4)front.push(i);if(positions.getZ(i)<-.4)body.push(i);}
  assert.ok(front.length>1&&body.length>1);
  const rest=front.map(i=>mesh.getVertexPosition(i,new T.Vector3())),back=body.map(i=>mesh.getVertexPosition(i,new T.Vector3()));
  for(let repeat=0;repeat<5;repeat++)for(let i=0;i<40;i++)rig.update({joints:{head:{rotation:[i%2?100:-100,0,.03]}}});
  assert.ok(Math.abs(head.rotation.x)<=.100001,'neck limits cannot accumulate across updates');
  const posed=front.map(i=>mesh.getVertexPosition(i,new T.Vector3()));
  for(let i=1;i<front.length;i++)assert.ok(Math.abs(rest[i].distanceTo(rest[0])-posed[i].distanceTo(posed[0]))<1e-5,'head vertices retain their rigid distances');
  body.forEach((index,i)=>assert.ok(mesh.getVertexPosition(index,new T.Vector3()).distanceTo(back[i])<1e-6,'the torso does not stretch with the face'));
  const weights=mesh.geometry.attributes.skinWeight;
  for(let i=0;i<weights.count;i++)assert.ok(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<1e-6);
 }finally{rig.dispose();}
});

test('shared GLTF resources and normalized geometry are released once without touching the parent scene',()=>{
 const source=asset(),parent=new T.Group();source.scene.add(new T.Mesh(source.geometry,source.material));let geos=0,mats=0,textures=0,closes=0;
 source.texture.image.close=()=>closes++;source.geometry.addEventListener('dispose',()=>geos++);source.material.addEventListener('dispose',()=>mats++);source.texture.addEventListener('dispose',()=>textures++);
 const rig=createCompanionAssetRig(T,source,{kind:'corgi'});parent.add(rig.root);let normalized=0;rig.root.traverse((node:any)=>node.geometry?.addEventListener('dispose',()=>normalized++));
 rig.dispose();rig.dispose();assert.equal(geos,1);assert.equal(mats,1);assert.equal(textures,1);assert.equal(closes,1);assert.equal(normalized,2);assert.equal(parent.children.length,0);
});

test('triangle and texture budgets reject an asset without leaking its loaded resources',()=>{
 for(const oversized of ['triangles','texture']){const source=asset();let geos=0;source.geometry.addEventListener('dispose',()=>geos++);if(oversized==='texture')source.texture.image.width=2048;
  assert.throws(()=>createCompanionAssetRig(T,source,{kind:'corgi',...(oversized==='triangles'?{maxTriangles:1}:{})}),/companion_.*_budget/);assert.equal(geos,1);
 }
});

test('late async success after manager disposal preserves fallbacks and disposes only that asset once',async()=>{
 const parent=new T.Group(),fallback=new T.Group();parent.add(fallback);const source=asset();let resolve!:(value:any)=>void,ready=0,disposed=0;source.geometry.addEventListener('dispose',()=>disposed++);
 const pending=new Promise<any>(yes=>{resolve=yes;});const manager=createBeachCompanionAssets(T,{parents:{dog:parent},assets:{dog:{url:'/corgi.glb',kind:'corgi'}},loadAsset:()=>pending,onReady:()=>ready++});
 manager.dispose();resolve(source);await manager.ready;manager.dispose();assert.equal(ready,0);assert.equal(disposed,1);assert.deepEqual(parent.children,[fallback]);assert.equal(manager.get('dog'),null);
});

test('successful manager install updates the independent asset transform and leaves fallback ownership to its caller',async()=>{
 const parent=new T.Group(),fallback=new T.Group();parent.add(fallback);let ready=0;
 const manager=createBeachCompanionAssets(T,{parents:{volleyball:parent},assets:{volleyball:{url:'/ball.glb',kind:'ball'}},loadAsset:async()=>asset(),onReady:id=>{assert.equal(id,'volleyball');ready++;fallback.visible=false;}});
 await manager.ready;assert.equal(ready,1);assert.equal(parent.children.length,2);manager.update(1,.016,{states:{volleyball:{position:[0,.4,0],rotation:[1,0,.3]}}});
 assert.equal(manager.get('volleyball')!.root.position.y,.4);assert.equal(manager.get('volleyball')!.root.rotation.x,1);manager.dispose();assert.deepEqual(parent.children,[fallback]);
});

test('without a browser or an injected loader the companion module remains a server-safe no-op',async()=>{
 const parent=new T.Group(),manager=createBeachCompanionAssets(T,{parents:{dog:parent},assets:{dog:{url:'/not-loaded.glb',kind:'corgi'}}});await manager.ready;assert.equal(parent.children.length,0);manager.dispose();
});

async function productionAsset(kind:string){
 const asset=Object.values(COMPANION_ASSETS).find(spec=>spec?.kind===kind);assert.ok(asset);
 const bytes=await readFile(new URL('../public'+asset.url,import.meta.url));
 const loader=new GLTFLoader();loader.register(()=>({name:'NODE_COMPANION_TEXTURE',loadTexture:()=>Promise.resolve(new T.Texture())}));
 return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
}

test('the inspected corgi keeps its face rigid and four paws separate through repeated production poses',async()=>{
 const spec=COMPANION_ASSETS.dog;assert.ok(spec,'the visually approved generated corgi is installed');
 const rig=createCompanionAssetRig(T,await productionAsset('corgi'),{...spec,kind:'corgi'});
 try{
  assert.equal(rig.metadata.triangles,15392);assert.ok(Math.abs(rig.metadata.bounds.size[1]-.8)<1e-6);
  assert.ok(Math.abs(rig.metadata.bounds.min[0]+rig.metadata.bounds.max[0])<1e-6,'profile geometry is centered after the oblique body yaw');
  assert.ok(rig.metadata.jointNames.includes('head')&&!rig.metadata.jointNames.includes('tail'),'the unisolated rump stays static');
  const mesh=rig.root.children.find((node:any)=>node.isSkinnedMesh),p=mesh.geometry.attributes.position;
  const face:number[]=[],torso:number[]=[],feet:number[][]=[[],[],[],[]];
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   if(y>.43)face.push(i);
   if(y>.18&&y<.27&&z<-.15)torso.push(i);
   if(y<.04&&Math.abs(x)>.035){const side=x<0?0:2;feet[side+(z>0?1:0)].push(i);}
  }
  assert.ok(face.length>1000&&torso.length>20);feet.forEach(v=>assert.ok(v.length>40));
  const headRest=face.map(i=>mesh.getVertexPosition(i,new T.Vector3())),backRest=torso.map(i=>mesh.getVertexPosition(i,new T.Vector3()));
  const pawRest=feet.map(paw=>paw.map(i=>mesh.getVertexPosition(i,new T.Vector3())));
  rig.update({joints:{head:{rotation:[-.075,.24,.09]}}});
  const headPose=face.map(i=>mesh.getVertexPosition(i,new T.Vector3()));
  for(let i=1;i<face.length;i++)assert.ok(Math.abs(headRest[i].distanceTo(headRest[0])-headPose[i].distanceTo(headPose[0]))<1e-5,'the whole face and ears follow one rigid head frame');
  torso.forEach((index,i)=>assert.ok(mesh.getVertexPosition(index,new T.Vector3()).distanceTo(backRest[i])<1e-6,'petting cannot pull the torso into the neck'));
  for(let frame=0;frame<64;frame++){
   const wave=Math.sin(frame*.41),joints:Record<string,{rotation:[number,number,number]}>={head:{rotation:[-.075*wave,.48*wave,.095*wave]}};
   for(let leg=0;leg<4;leg++)joints['leg'+leg]={rotation:[wave*(leg===0||leg===3?.35:-.35),0,0]};
   rig.update({joints});
   for(let i=0;i<p.count;i++){const v=mesh.getVertexPosition(i,new T.Vector3());assert.ok(v.toArray().every(Number.isFinite));if(p.getY(i)<.04)assert.ok(v.y>-.055&&v.y<.10,'a short paw stride stays close to the sand');}
   feet.forEach((paw,leg)=>{const origin=mesh.getVertexPosition(paw[0],new T.Vector3());for(let i=1;i<paw.length;i++)assert.ok(Math.abs(mesh.getVertexPosition(paw[i],new T.Vector3()).distanceTo(origin)-pawRest[leg][i].distanceTo(pawRest[leg][0]))<1e-5,'each paw remains a rigid, separate contact surface');});
  }
 }finally{rig.dispose();}
});

test('the inspected crab lifts two claws and moves eight toes without dragging its eyes or shell',async()=>{
 const spec=COMPANION_ASSETS.crab;assert.ok(spec);
 const rig=createCompanionAssetRig(T,await productionAsset('crab'),{...spec,kind:'crab'});
 try{
  assert.equal(rig.metadata.triangles,11690);assert.ok(Math.abs(rig.metadata.bounds.size[0]-.7)<1e-6);
  assert.equal(rig.metadata.jointNames.filter(name=>name.startsWith('leg')).length,8);
  const mesh=rig.root.children.find((node:any)=>node.isSkinnedMesh),p=mesh.geometry.attributes.position;
  const shell:number[]=[],claws:number[][]=[[],[]],feet:number[][]=Array.from({length:8},()=>[]);
  const toeCenters=[[-.115,.03,.18],[-.22,.055,.13],[-.27,.075,-.085],[-.15,.035,-.18],[.115,.03,.18],[.23,.055,.13],[.28,.075,-.085],[.15,.035,-.18]];
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   if(y>.165&&Math.abs(x)<.15)shell.push(i);
   if(y>.355&&Math.abs(x)>.235)claws[x>0?0:1].push(i);
   toeCenters.forEach(([tx,ty,tz],leg)=>{if(Math.hypot(x-tx,y-ty,z-tz)<.026)feet[leg].push(i);});
  }
  assert.ok(shell.length>1500);claws.forEach(indices=>assert.ok(indices.length>50));feet.forEach(indices=>assert.ok(indices.length>5));
  const shellRest=shell.map(i=>mesh.getVertexPosition(i,new T.Vector3())),clawRest=claws.map(indices=>indices.map(i=>mesh.getVertexPosition(i,new T.Vector3()))),footRest=feet.map(indices=>indices.map(i=>mesh.getVertexPosition(i,new T.Vector3())));
  const joints:Record<string,{rotation:[number,number,number]}>={claw0:{rotation:[0,0,.28]},claw1:{rotation:[0,0,-.28]}};
  for(let leg=0;leg<8;leg++)joints['leg'+leg]={rotation:[0,0,leg%2?.12:-.12]};
  rig.update({joints});
  shell.forEach((index,i)=>assert.ok(mesh.getVertexPosition(index,new T.Vector3()).distanceTo(shellRest[i])<1e-6,'the face and central shell stay in their rest frame'));
  claws.forEach((indices,claw)=>{
   const posed=indices.map(i=>mesh.getVertexPosition(i,new T.Vector3())),rest=clawRest[claw];
   for(let i=1;i<posed.length;i++)assert.ok(Math.abs(posed[i].distanceTo(posed[0])-rest[i].distanceTo(rest[0]))<1e-5,'each rounded claw cap remains rigid');
   assert.ok(posed.reduce((sum,v,i)=>sum+v.y-rest[i].y,0)/posed.length>.005,'both greeting claws lift upward');
  });
  feet.forEach((indices,leg)=>assert.ok(indices.some((index,i)=>mesh.getVertexPosition(index,new T.Vector3()).distanceTo(footRest[leg][i])>.001),'each of the eight distinct toes responds'));
  for(let repeat=0;repeat<20;repeat++)rig.update({joints:{claw0:{rotation:[0,0,100]},claw1:{rotation:[0,0,-100]}}});
  assert.ok(Math.abs(rig.root.getObjectByName('Companion-claw0').rotation.z)<=.300001);
  assert.ok(Math.abs(rig.root.getObjectByName('Companion-claw1').rotation.z)<=.300001);
 }finally{rig.dispose();}
});

test('all companion manifest entries load at their intended ground or sphere pivot',async()=>{
 for(const id of ['dog','crab','volleyball'] as const){
  const spec=COMPANION_ASSETS[id];assert.ok(spec?.kind);const rig=createCompanionAssetRig(T,await productionAsset(spec.kind),{...spec,kind:spec.kind});
  try{
   assert.ok(rig.metadata.triangles>0);assert.equal(rig.metadata.meshCount,1);
   if(id==='volleyball'){assert.equal(rig.metadata.rigged,false);assert.ok(Math.abs(Math.max(...rig.metadata.bounds.size)-.56)<1e-6);assert.ok(rig.metadata.bounds.min.every((value,axis)=>Math.abs(value+rig.metadata.bounds.max[axis])<1e-6));}
   else assert.ok(Math.abs(rig.metadata.bounds.min[1])<1e-6);
  }finally{rig.dispose();}
 }
});

test('authored GLBs store normalized skin weights, one draw surface and all seven clips',async()=>{
 for(const id of ['dog','crab'] as const){
  const entry=COMPANION_ASSETS[id];assert.ok(entry?.kind);
  const source=await productionAsset(entry.kind);
  const mesh=source.scene.children.find((node:any)=>node.isSkinnedMesh);
  assert.ok(mesh,'the delivered GLB is skinned before runtime setup');
  const rig=createCompanionAssetRig(T,source,{...entry,kind:entry.kind});
  try{
   assert.equal(rig.metadata.embeddedSkin,true);
   assert.equal(rig.root.children.find((n:any)=>n.isSkinnedMesh),mesh,'the runtime uses the authored mesh unchanged');
   assert.deepEqual(rig.metadata.clipNames,id==='dog'?['Idle','Walk','Trot','Pet']:['Idle','SideStep','Greet']);
   const {skinIndex:index,skinWeight:w}=mesh.geometry.attributes;
   const used=new Set<string>();
   for(let i=0;i<w.count;i++){
    let sum=0;
    for(let j=0;j<4;j++){
     const k=index.getComponent(i,j),weight=w.getComponent(i,j);
     assert.ok(k<mesh.skeleton.bones.length&&weight>=0);
     if(weight>0)used.add(mesh.skeleton.bones[k].name);
     sum+=weight;
    }
    assert.ok(Math.abs(sum-1)<1e-6);
   }
   for(const name of rig.metadata.jointNames)assert.ok(used.has('Companion-'+name),name+' deforms actual vertices');
  }finally{rig.dispose();}
 }
});

test('planted corgi paws and lateral crab toes cancel distance travelled, then lift on recovery',async()=>{
 for(const id of ['dog','crab'] as const){
  const entry=COMPANION_ASSETS[id];assert.ok(entry?.kind);
  const rig=createCompanionAssetRig(T,await productionAsset(entry.kind),{...entry,kind:entry.kind});
  try{
   const dog=id==='dog',mesh=rig.root.children.find((node:any)=>node.isSkinnedMesh);
   const a=mesh.geometry.attributes;
   const anchor=mesh.skeleton.bones.findIndex((b:any)=>b.name===(dog?'Companion-paw0':'Companion-leg0'));
   let lowest=Infinity,index=-1;
   for(let i=0;i<a.position.count;i++)if(a.skinIndex.getX(i)===anchor&&a.skinWeight.getX(i)>.99&&a.position.getY(i)<lowest){
    lowest=a.position.getY(i);index=i;
   }
   assert.ok(index>=0);
   for(const trot of dog?[0,1]:[0]){
    function sample(phase:number){
     rig.update({motion:{gait:{phase:phase*2*Math.PI,amount:1,trot}}},phase);
     const p=mesh.getVertexPosition(index,new T.Vector3());
     if(dog)p.z+=.29*phase;else p.x+=.16*phase;
     return p;
    }
    const touchdown=sample(0);
    const slip=Math.max(...Array.from({length:24},(_,i)=>sample((i+1)/48).distanceTo(touchdown)));
    assert.ok(slip<.002,id+' contact slipped '+slip+' from '+touchdown.toArray());
    assert.ok(sample(.75).y>touchdown.y+(dog&&trot?.035:.015),'clear the sand on the return stroke');
   }
  }finally{rig.dispose();}
 }
});

test('the beach drives baked idle, walk, trot, scuttle, pet and greeting, and suppresses cycles for reduced motion',async()=>{
 const {createBeachLife}=await import('../public/sea/beach-life.js');
 const scene=new T.Scene(),life=createBeachLife(T,{scene,
  companionAssets:{dog:COMPANION_ASSETS.dog,crab:COMPANION_ASSETS.crab},
  loadCompanionAsset:async(_url,id)=>productionAsset(COMPANION_ASSETS[id]!.kind!),
 });
 try{
  await life.assetsReady;
  const joint=(id:string,name:string)=>scene.getObjectByName('beach-life-'+id).getObjectByName('Companion-'+name);
  const paw=joint('dog','paw0'),toe=joint('crab','leg0');
  assert.ok(paw&&toe);
  const peak=(start:number,end:number)=>{
   let angle=0;
   for(let t=start;t<=end;t+=.01){life.update(t,.01,{});angle=Math.max(angle,Math.abs(paw.rotation.x));}
   return angle;
  };
  const walk=peak(3,4),trot=peak(19.5,20.1);
  assert.ok(walk>.17&&trot>walk*1.35);
  life.update(3,.016,{});assert.ok(Math.abs(toe.rotation.z)>.05);
  const stride=paw.position.clone(),angle=paw.rotation.x;
  life.update(3,.016,{reduced:true});assert.equal(paw.rotation.x,0);assert.equal(toe.rotation.z,0);
  life.update(3,.25,{});assert.ok(Math.abs(paw.rotation.x-angle)<1e-6&&paw.position.distanceTo(stride)<1e-6);
  life.update(9,.016,{});const breathing=joint('dog','body').position.y;
  life.update(9.6,.016,{});assert.ok(Math.abs(joint('dog','body').position.y-breathing)>.0001);
  for(const id of ['dog','crab']){
   const p=life.getPosition(id)!;
   assert.ok(life.interact(id,{position:{x:p.x,z:p.z+.8},at:9.6}));
  }
  life.update(10.3,.016,{});
  const ear=joint('dog','ear0'),claw=joint('crab','claw0');
  assert.ok(ear.rotation.z>.06&&joint('dog','head').rotation.x<-.05);
  assert.ok(claw.rotation.z>.2&&joint('crab','claw1').rotation.z<-.12);
  assert.ok(Math.abs(paw.rotation.x)<1e-6&&Math.abs(toe.rotation.z)<1e-6);
  life.update(10.3,.016,{reduced:true});assert.equal(claw.rotation.z,0);
  assert.ok(ear.rotation.z>0,'a quiet pet response remains available');
 }finally{life.dispose();}
});

test('baking is reproducible and preserves approved UVs and all material textures',async()=>{
 // @ts-expect-error The offline GLB baker is plain ESM.
 const {bakeCompanion}=await import('../scripts/bake-sea-companions.mjs');
 // @ts-expect-error The local GLB reader is plain ESM.
 const {readGlb}=await import('../scripts/recompress-sea-glb.mjs');
 for(const id of ['dog','crab'] as const){
  const entry=COMPANION_ASSETS[id];assert.ok(entry?.kind);
  const before=readGlb(await readFile(new URL('../public/sea/assets/companions/'+entry.kind+'-v1.glb',import.meta.url)));
  const bytes=await readFile(new URL('../public'+entry.url,import.meta.url)),after=readGlb(bytes);
  assert.ok(bytes.equals(await bakeCompanion(id)),'regenerate v2 assets after changing the authored weights or tracks');
  assert.ok(bytes.length<before.bytes.length*1.02,'the live mesh stays within two percent of the original download');
  assert.deepEqual(after.model.materials,before.model.materials);
  assert.deepEqual(after.model.images,before.model.images);
  const uv=before.model.accessors[before.model.meshes[0].primitives[0].attributes.TEXCOORD_0].bufferView;
  for(const view of [uv,...before.model.images.map((image:any)=>image.bufferView)])assert.ok(before.view(view).equals(after.view(view)));
 }
});

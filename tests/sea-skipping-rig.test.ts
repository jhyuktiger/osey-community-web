import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// @ts-expect-error Vendored browser Three.js.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error Decode the production character assets.
import {GLTFLoader} from '../public/sea/vendor/GLTFLoader.js';
// @ts-expect-error Exercise the actual rig animation controller.
import {createLibraryFromTemplates} from '../public/sea/avatar-library.js';

for(const gender of ['male','female'])test(`${gender} actual sidearm throw keeps the hand below the head, plants both feet and yields to other actions`,async()=>{
 const loader=new GLTFLoader();loader.register(()=>({name:'NODE_TEXTURE',loadTexture:()=>Promise.resolve(new T.Texture())}));
 const bytes=fs.readFileSync(new URL('../public/sea/characters/osey-'+gender+'-v2.glb',import.meta.url));
 const template=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 const library=createLibraryFromTemplates({male:template,female:template}),avatar=library.create({gender});
 const point=(name:string)=>{avatar.root.updateMatrixWorld(true);return avatar.root.worldToLocal(avatar.root.getObjectByName(name).getWorldPosition(new T.Vector3()));};
 const animate=(motion:Record<string,unknown>,moving=false,dt=0)=>{avatar.animate(1,moving,false,{dt,...motion});avatar.root.updateMatrixWorld(true);};
 const weighted:{mesh:any;head:number[];hands:number[]}[]=[];
 avatar.root.traverse((mesh:any)=>{
  if(!mesh.isSkinnedMesh)return;
  const indices=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight,headIds=new Set<number>(),handIds=new Set<number>();
  mesh.skeleton.bones.forEach((bone:any,index:number)=>{if(/^(Head|Neck)$/.test(bone.name))headIds.add(index);if(/^(Left|Right)Hand$/.test(bone.name))handIds.add(index);});
  const head:number[]=[],hands:number[]=[];
  for(let i=0;i<indices.count;i++){
   let h=0,a=0;for(let j=0;j<4;j++){const id=indices.array[i*4+j],w=weights.array[i*4+j];if(headIds.has(id))h+=w;if(handIds.has(id))a+=w;}
   if(h>.65)head.push(i);if(a>.6)hands.push(i);
  }
  if(head.length||hands.length)weighted.push({mesh,head,hands});
 });
 const vertex=(mesh:any,index:number)=>avatar.root.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(index,new T.Vector3())));
 try {
  animate({action:'idle'});const feet=['LeftFoot','RightFoot'].map(point),neutralHead=avatar.root.getObjectByName('Head').getWorldQuaternion(new T.Quaternion());
  let handSamples=0;
  for(let repeat=0;repeat<3;repeat++)for(let i=0;i<=50;i++){
   animate({action:'idle',skippingProgress:i/50},false,.016);
   const headPoints=weighted.flatMap(item=>item.head.map(index=>vertex(item.mesh,index)));
   const box=new T.Box3().setFromPoints(headPoints).expandByScalar(.015);
   for(const item of weighted)for(const index of item.hands){assert.equal(box.containsPoint(vertex(item.mesh,index)),false,'weighted mitten vertices stay outside the large hair/head volume');handSamples++;}
   assert.ok(point('RightHand').y<point('RightArm').y+.015,'the throw stays below the short character shoulder');
   ['LeftFoot','RightFoot'].forEach((name,index)=>assert.ok(point(name).distanceTo(feet[index])<.035,'the feet remain planted during the sidearm weight shift'));
   const q=avatar.root.getObjectByName('Head').getWorldQuaternion(new T.Quaternion());assert.ok(neutralHead.angleTo(q)<.5,'the head never twists over the shoulders');
  }
  assert.ok(handSamples>100,'the test checks the actual weighted hands, not only bone endpoints');
  animate({action:'idle',skippingProgress:.4,petProgress:.4});const throwing=point('RightHand');
  animate({action:'idle',skippingProgress:.4});assert.ok(point('RightHand').distanceTo(throwing)<.00001,'petting cannot stack on the throw');
  animate({action:'jump',actionProgress:.4,skippingProgress:.4});const jumping=point('RightHand');
  animate({action:'jump',actionProgress:.4});assert.ok(point('RightHand').distanceTo(jumping)<.00001,'jumping cancels the throw overlay');
  animate({action:'idle',skippingProgress:.4},true);const walking=point('RightHand');
  animate({action:'idle'},true);assert.ok(point('RightHand').distanceTo(walking)<.00001,'movement cancels the throw overlay');
 }finally{library.dispose();}
});

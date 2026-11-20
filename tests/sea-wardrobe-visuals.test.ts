import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// @ts-expect-error The browser's vendored Three.js is exercised directly.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error The browser GLTF loader has no declarations.
import { GLTFLoader } from '../public/sea/vendor/GLTFLoader.js';
// @ts-expect-error The real imported avatar assets define fit and animation.
import { createLibraryFromTemplates } from '../public/sea/avatar-library.js';
import { createWardrobeVisuals } from '../public/sea/wardrobe-visuals.js';

async function avatar(gender:string){
  const loader=new GLTFLoader();loader.register(()=>({name:'NO_TEXTURE',loadTexture:()=>Promise.resolve(new T.Texture())}));
  const bytes=fs.readFileSync(new URL('../public/sea/characters/osey-'+gender+'-v2.glb',import.meta.url));
  const template=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const library=createLibraryFromTemplates({male:template,female:template});return {library,model:library.create({gender})};
}

for(const gender of ['male','female'])test('the bucket hat fits the real '+gender+' head above its face and follows the animated rig',async()=>{
  const f=await avatar(gender),scene=new T.Scene();scene.add(f.model.root);
  const visuals=createWardrobeVisuals(T,{scene});
  try{
    visuals.attachAvatar('a',f.model.root);assert.equal(f.model.root.getObjectByName('OseyWardrobeBucketHat'),undefined);
    visuals.setAppearance('a',{hat:'beach-bucket-hat',trail:null,boat:null});scene.updateMatrixWorld(true);
    const hat=f.model.root.getObjectByName('OseyWardrobeBucketHat'),head=f.model.root.getObjectByName('Head');
    assert.equal(hat.parent,head);assert.equal(hat.visible,true);
    const bounds=new T.Box3().setFromObject(hat),size=bounds.getSize(new T.Vector3());
    assert.ok(bounds.min.y>1.57&&bounds.max.y<2.16,'the crown and brim clear the face without centimeter-scale errors');
    assert.ok(size.x>1&&size.x<1.45&&size.z>1&&size.z<1.45,'the soft brim frames the existing toy head');
    const local=hat.matrix.clone(),before=hat.getWorldPosition(new T.Vector3());
    for(let frame=1;frame<=60;frame++){f.model.animate(frame/60,true,false,{dt:1/60,distance:.02,speed:1.2});visuals.update(frame/60);}
    scene.updateMatrixWorld(true);assert.ok(hat.matrix.equals(local),'the hat stays attached rather than being reset against the animation');
    assert.ok(hat.getWorldPosition(new T.Vector3()).distanceTo(before)>.001,'head motion reaches the accessory');
    visuals.setAppearance('a',{hat:null});assert.equal(hat.visible,false);
  }finally{visuals.dispose();f.library.dispose();}
});

test('head replacement during lazy model loading reattaches the same hat with safe source scale',()=>{
  const scene=new T.Scene(),root=new T.Group();scene.add(root);
  function head(scale:number){const rig=new T.Group();rig.scale.setScalar(scale);const bone=new T.Bone();bone.name='Head';bone.position.y=1/scale;const form=new T.Mesh(new T.SphereGeometry(.4/scale,8,8),new T.MeshBasicMaterial());bone.add(form);rig.add(bone);root.add(rig);return {rig,bone};}
  const first=head(.01),visuals=createWardrobeVisuals(T,{scene});
  try{visuals.attachAvatar('a',root);visuals.setAppearance('a',{hat:'beach-bucket-hat'});const hat=first.bone.getObjectByName('OseyWardrobeBucketHat');first.rig.removeFromParent();const next=head(.0175);visuals.update(1);scene.updateMatrixWorld(true);assert.equal(hat.parent,next.bone);assert.ok(hat.getWorldScale(new T.Vector3()).x<1.5);assert.ok(hat.getWorldScale(new T.Vector3()).x>.8);}finally{visuals.dispose();}
});

test('footprints use a fixed instance pool, fade, and emit only for grounded sand movement',()=>{
  const scene=new T.Scene(),root=new T.Group();scene.add(root);const visuals=createWardrobeVisuals(T,{scene,groundHeightAt:()=>.5});
  try{
    visuals.attachAvatar('a',root);visuals.setAppearance('a',{trail:'shore-footprints'});
    const trail=scene.getObjectByName('OseyWardrobeFootprints'),player={id:'a',x:0,z:5,rotation:0,moving:true,grounded:true,surface:'sand'};
    const tick=(time:number,overrides:Record<string,unknown>={})=>visuals.update(time,{players:[{...player,...overrides}]});
    tick(0);tick(.2,{x:.4});const fade=trail.geometry.attributes.footprintFade.array;
    assert.ok(fade[0]>.19);const matrix=new T.Matrix4();trail.getMatrixAt(0,matrix);assert.ok(Math.abs(matrix.elements[13]-.512)<.00001);
    const written=()=>Array.from(fade).filter(value=>Number(value)>0).length;
    for(const overrides of [{surface:'water'},{surface:'wood'},{grounded:false},{moving:false}]){tick(.3,overrides);tick(.4,{...overrides,x:.8});assert.equal(written(),1);}
    visuals.update(.5,{paused:true,players:[{...player,x:1.2}]});visuals.update(.6,{players:[{...player,x:1.6}]});assert.equal(written(),1,'resuming does not bridge a pause with new prints');
    tick(5,{moving:false});assert.equal(written(),0);
    for(let frame=1;frame<600;frame++)tick(5+frame*.05,{x:frame*.4});
    assert.equal(trail.count,96);assert.ok(written()<=96);assert.equal(scene.children.filter((child:any)=>child.isInstancedMesh).length,1);
    visuals.update(40,{reduced:true});assert.equal(written(),0);
  }finally{visuals.dispose();assert.equal(scene.getObjectByName('OseyWardrobeFootprints'),undefined);}
});

test('boat stars follow owner appearance for existing and future boats and stay a small sail detail',()=>{
  const scene=new T.Scene(),visuals=createWardrobeVisuals(T,{scene}),one=new T.Group(),two=new T.Group();scene.add(one,two);
  try{
    visuals.attachBoat('one',one,'a');assert.equal(one.getObjectByName('OseyWardrobeBoatStars').visible,false);
    visuals.setAppearance('a',{boat:'paper-boat-stars'});visuals.attachBoat('two',two,'a');
    for(const group of [one,two]){const stars=group.getObjectByName('OseyWardrobeBoatStars');assert.equal(stars.visible,true);assert.equal(stars.children.length,6);const box=new T.Box3().setFromObject(stars);assert.ok(box.min.y>.20&&box.max.y<.56);assert.ok(box.min.z>-.009&&box.max.z<.009);}
    visuals.setAppearance('a',{boat:null});assert.equal(one.getObjectByName('OseyWardrobeBoatStars').visible,false);
    visuals.removeBoat('one');assert.equal(one.children.length,0);
  }finally{visuals.dispose();}
});

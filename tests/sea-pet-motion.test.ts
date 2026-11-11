import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// @ts-expect-error Vendored browser Three.js.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error Decode the actual approved avatar assets.
import { GLTFLoader } from '../public/sea/vendor/GLTFLoader.js';
// @ts-expect-error Exercise the real runtime controller.
import { createLibraryFromTemplates } from '../public/sea/avatar-library.js';
import { createCompanionAssetRig, COMPANION_ASSETS } from '../public/sea/beach-companion-assets.js';
let sampleChibiPet: any;
try {
  // @ts-expect-error Pure browser pose sampler.
  ({ sampleChibiPet } = await import('../public/sea/chibi-pet.js'));
} catch { /* The first red run checks the missing behavior. */ }

test('petting lowers the body before gentle strokes and returns to rest without foot lifting', () => {
  assert.equal(typeof sampleChibiPet, 'function');
  assert.equal(sampleChibiPet(0).weight, 0);
  assert.equal(sampleChibiPet(1).weight, 0);
  const first = sampleChibiPet(.3), next = sampleChibiPet(.38);
  assert.ok(first.weight > .99 && first.hips[1] < -.04);
  assert.ok(first.torsoPitch > .15 && first.headPitch > .1, 'the whole upper body bends to look at the dog');
  assert.notDeepEqual(first.arms[1].lower, next.arms[1].lower, 'the reaching hand actually strokes');
  assert.deepEqual(first.feet, [0, 0]);
  assert.deepEqual(sampleChibiPet(.3, true).arms[1].lower, sampleChibiPet(.38, true).arms[1].lower, 'reduced motion retains the reach without repetitive stroking');
  const bend=sampleChibiPet(.10),contact=sampleChibiPet(.34),withdraw=sampleChibiPet(.90);
  assert.ok(bend.arms[1].weight<.5&&bend.weight>.5,'the body lowers before the hand reaches out');
  assert.ok(contact.arms[1].weight>.99&&withdraw.arms[1].weight<.5,'the hand gently withdraws before the body stands');
  assert.ok(contact.headPitch<=.15&&contact.torsoPitch<=.28,'a small bow avoids forcing the neck over the shoulders');
  for (const p of [NaN, Infinity, -1, 2]) assert.ok(Number.isFinite(sampleChibiPet(p).weight));
});

for (const gender of ['male', 'female']) test(`${gender} petting reaches below the chest with planted shoes and yields to movement and jump`, async () => {
  const loader = new GLTFLoader();
  loader.register(() => ({ name:'NODE_TEXTURE', loadTexture:() => Promise.resolve(new T.Texture()) }));
  const bytes = fs.readFileSync(new URL('../public/sea/characters/osey-' + gender + '-v2.glb', import.meta.url));
  const template = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const library = createLibraryFromTemplates({ male:template, female:template }), avatar = library.create({ gender });
  const node = (name: string) => avatar.root.getObjectByName(name);
  const position = (name: string) => { avatar.root.updateMatrixWorld(true); return avatar.root.worldToLocal(node(name).getWorldPosition(new T.Vector3())); };
  const pose = (motion: Record<string,unknown>, moving = false, dt = 0) => { avatar.animate(1, moving, false, {dt, ...motion}); avatar.root.updateMatrixWorld(true); };
  try {
    pose({action:'idle'});
    const hips = position('Hips'), hands = position('RightHand'), feet = ['LeftFoot','RightFoot'].map(position);
    const restingHead=node('Head').getWorldQuaternion(new T.Quaternion());
    pose({action:'idle',petProgress:.35});
    assert.ok(position('Hips').y < hips.y - .04, 'the pelvis follows the bend');
    assert.ok(position('RightHand').y < position('RightArm').y - .06, 'the hand stays below the shoulder');
    assert.ok(position('RightHand').y > .63 && position('RightHand').y < .82, 'the mitten reaches the low corgi forehead height');
    assert.ok(position('RightHand').z > .28, 'the hand reaches forward toward the corgi');
    ['LeftFoot','RightFoot'].forEach((name,index) => assert.ok(position(name).distanceTo(feet[index]) < .025, 'both shoes remain planted'));
    for(let repeat=0;repeat<3;repeat++)for(let sample=0;sample<=40;sample++){
      pose({action:'idle',petProgress:sample/40},false,.016);
      const head=node('Head').getWorldQuaternion(new T.Quaternion());
      assert.ok(restingHead.angleTo(head)<.55,'successive strokes cannot compound a neck rotation');
      assert.ok(position('RightHand').y<position('Head').y-.20,'the mitten stays below the face throughout approach, contact and recovery');
      ['LeftFoot','RightFoot'].forEach((name,index)=>assert.ok(position(name).distanceTo(feet[index])<.03,'repeated bends keep the shoes planted'));
    }
    pose({action:'jump',actionProgress:.35,petProgress:.35});
    const jumping = position('RightHand');
    pose({action:'jump',actionProgress:.35});
    assert.ok(position('RightHand').distanceTo(jumping) < .00001, 'petting cannot stack on a jump');
    pose({action:'idle',petProgress:.35},true);
    const moving = position('RightHand');
    pose({action:'idle'},true);
    assert.ok(position('RightHand').distanceTo(moving) < .00001, 'movement cancels the pet overlay');
  } finally { library.dispose(); }
});

for (const gender of ['male', 'female']) test(`${gender} weighted petting palm reaches the corgi forehead at approach distance`, async () => {
  const loader = new GLTFLoader(); loader.register(() => ({ name:'NODE_TEXTURE', loadTexture:() => Promise.resolve(new T.Texture()) }));
  const bytes = fs.readFileSync(new URL('../public/sea/characters/osey-' + gender + '-v2.glb', import.meta.url));
  const template = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const library = createLibraryFromTemplates({ male:template, female:template }), avatar = library.create({ gender });
  try {
    avatar.animate(1, false, false, {dt:.016,action:'idle',petProgress:.35}); avatar.root.updateMatrixWorld(true);
    let sum = new T.Vector3(), count=0;
    avatar.root.traverse((mesh: any) => { if (!mesh.isSkinnedMesh) return; const indices=mesh.geometry.attributes.skinIndex, weights=mesh.geometry.attributes.skinWeight; if (!indices || !weights) return;
      for(let i=0;i<indices.count;i++){let w=0; for(let j=0;j<4;j++) if(mesh.skeleton.bones[indices.array[i*4+j]]?.name==='RightHand')w+=weights.array[i*4+j]; if(w<.75)continue; sum.add(avatar.root.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i,new T.Vector3())))); count++;}
    });
    assert.ok(count>20); const palm=sum.divideScalar(count); const forehead=new T.Vector3(-.10,.65,.60);
    assert.ok(palm.distanceTo(forehead)<.13, `weighted palm ${palm.toArray()} misses forehead ${forehead.toArray()}`);
    const dogBytes=fs.readFileSync(new URL('../public/sea/assets/companions/corgi-v1.glb',import.meta.url));
    const dogAsset=await loader.parseAsync(dogBytes.buffer.slice(dogBytes.byteOffset,dogBytes.byteOffset+dogBytes.byteLength),'');
    const dogEntry=COMPANION_ASSETS.dog;assert.ok(dogEntry);
    const dog=createCompanionAssetRig(T,dogAsset,{...dogEntry,kind:dogEntry.kind||'corgi'});
    try {
      let distance=Infinity, countHead=0;
      dog.root.traverse((mesh:any)=>{if(!mesh.isSkinnedMesh)return; const pos=mesh.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){const v=mesh.getVertexPosition(i,new T.Vector3());
          // Skull only: exclude the tall ears, muzzle, and body.
          if(v.y<.48||v.y>.67||v.z<.08||v.z>.32||Math.abs(v.x)>.20)continue;
          countHead++;const inVisitor=new T.Vector3(-v.x,v.y,.80-v.z); distance=Math.min(distance,inVisitor.distanceTo(palm));
        }
      });
      assert.ok(countHead>100,'measure generated skull surface');
      assert.ok(distance<.13,`weighted palm misses actual skull by ${distance}`);
    } finally {dog.dispose();}
  } finally { library.dispose(); }
});

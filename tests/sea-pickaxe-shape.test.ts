import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// @ts-expect-error Decode the production avatar that actually holds the prop.
import { GLTFLoader } from '../public/sea/vendor/GLTFLoader.js';
// @ts-expect-error Vendored browser Three.js.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error Inspect the production mining prop, not a test replica.
import { createLibraryFromTemplates } from '../public/sea/avatar-library.js';

async function heldPickaxe() {
  const loader = new GLTFLoader();
  loader.register(() => ({ name:'NODE_TEXTURE', loadTexture:() => Promise.resolve(new T.Texture()) }));
  const bytes = fs.readFileSync(new URL('../public/sea/characters/osey-male-v2.glb', import.meta.url));
  const template = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const library = createLibraryFromTemplates({ male:template, female:template }), avatar = library.create({ gender:'male' });
  avatar.animate(1.6, false, false, { dt:0, action:'mine', actionProgress:.20 });
  const tool = avatar.root.getObjectByName('OseyMiningPickaxe');
  assert.ok(tool?.visible);
  tool.updateWorldMatrix(true, true);
  const parts: any[] = [], points: any[] = [];
  tool.traverse((part: any) => {
    if (!part.isMesh || !part.userData.oseyMiningPickHead) return;
    parts.push(part);
    const attribute = part.geometry.attributes.position;
    for (let i = 0; i < attribute.count; i++) points.push(tool.worldToLocal(part.localToWorld(new T.Vector3().fromBufferAttribute(attribute, i))));
  });
  // The head now crosses the shaft in the sagittal Z/Y plane. Undo that
  // fixed quarter-turn before applying the original forged-profile checks.
  const profilePoint=(point:any)=>point.clone().applyAxisAngle(new T.Vector3(0,1,0),-Math.PI/2-(tool.userData.oseyMiningHeadYaw||0));
  const shapePoints=points.map(profilePoint);
  return { library, tool, parts, points, shapePoints, profilePoint };
}

// Catches a hammer-sized crossbar or a head aligned along the handle again.
test('the held pickaxe has a compact wooden handle and a clearly transverse forged head', async () => {
  const f = await heldPickaxe();
  try {
    const head = new T.Box3().setFromPoints(f.shapePoints), size = head.getSize(new T.Vector3());
    const wood = f.tool.children.filter((part: any) => part.isMesh && part.material.color.r > part.material.color.b * 1.3);
    const handle = new T.Box3();
    for (const part of wood) {
      part.geometry.computeBoundingBox();
      handle.union(part.geometry.boundingBox.clone().applyMatrix4(part.matrix));
    }
    const length = handle.max.y - handle.min.y;
    assert.ok(length >= .82 && length <= 1.02, 'The warm wood should read as a compact two-hand handle: ' + length);
    assert.ok(size.x >= length * .52 && size.x <= length * .68, 'The forged cross-head must stay proportionate to the handle: ' + size.x / length);
    assert.ok(size.x > size.y * 2.5 && size.x > size.z * 3, 'The head must cross the handle, not fork upward beside it');
    for (const part of f.parts) {
      const color = part.material.color;
      assert.ok(color.r < .12 && color.g < .16 && color.b < .20, 'Dark forged steel must stay distinct from the warm wooden shaft');
    }
  } finally { f.library.dispose(); }
});

// Catches the old two identical cone ends and blunt rectangular/toy heads.
test('one continuous curved head has a long tapered pick and a shorter flat adze', async () => {
  const f = await heldPickaxe();
  try {
    const box = new T.Box3().setFromPoints(f.shapePoints), span = box.max.x - box.min.x;
    const longPositive = box.max.x > -box.min.x;
    const longEnd = longPositive ? box.max.x : box.min.x, shortEnd = longPositive ? box.min.x : box.max.x;
    assert.ok(Math.abs(longEnd) > Math.abs(shortEnd) * 1.25, 'The pointed pick must be visibly longer than the opposing adze');
    const section = (lo: number, hi: number) => new T.Box3().setFromPoints(f.shapePoints.filter((point: any) => point.x >= lo && point.x <= hi));
    const endSection = (end: number) => section(end < 0 ? end : end - span * .035, end < 0 ? end + span * .035 : end);
    const root = section(-.045, .045), point = endSection(longEnd), adze = endSection(shortEnd);
    assert.ok(point.getSize(new T.Vector3()).y < .012 && point.getSize(new T.Vector3()).z < .012, 'The long end tapers to one sharp pick tip');
    assert.ok(adze.getSize(new T.Vector3()).z > .075 && adze.getSize(new T.Vector3()).y < .022, 'The opposite end is a broad thin adze edge');
    assert.ok(point.max.y < root.min.y - .045, 'The long point curves down from the central eye');
    assert.ok(adze.max.y < root.min.y - .015, 'The short blade also bends down from the eye');
    assert.ok(f.parts.some(part => {
      const attribute=part.geometry.attributes.position,points=[];
      for(let i=0;i<attribute.count;i++)points.push(f.profilePoint(f.tool.worldToLocal(part.localToWorld(new T.Vector3().fromBufferAttribute(attribute,i)))));
      const bounds=new T.Box3().setFromPoints(points);
      return bounds.max.x-bounds.min.x>=span*.95;
    }), 'Both ends must belong to a continuous forged head, rather than detached prongs');
  } finally { f.library.dispose(); }
});

// The previous head floated 10cm ahead of its wooden shaft, so the side view
// read as a bent hoe rather than a cross-head mounted through a handle eye.
test('the forged eye shares the wooden shaft axis instead of sitting on an offset bracket', async () => {
  const f = await heldPickaxe();
  try {
    const eyePoints:any[]=[];
    for(const part of f.parts){const attribute=part.geometry.attributes.position;
      for(let i=0;i<attribute.count;i++)if(Math.abs(attribute.getX(i))<.035)eyePoints.push(f.tool.worldToLocal(part.localToWorld(new T.Vector3().fromBufferAttribute(attribute,i))));
    }
    const center=new T.Box3().setFromPoints(eyePoints).getCenter(new T.Vector3());
    assert.ok(Math.hypot(center.x,center.z)<.015,'The actual central eye stays on the wooden shaft axis: '+JSON.stringify(center));
    const longTip=f.points.filter((point:any)=>point.z>.31);
    assert.ok(longTip.length&&longTip.every((point:any)=>Math.abs(point.x-.10)<.004),
      'The long point now lies in the forward strike plane at the same fixed distance from the shaft');
    const longAxis=new T.Vector3(1,0,-Math.tan(f.tool.userData.oseyMiningHeadYaw)).applyQuaternion(f.parts[0].quaternion).normalize();
    assert.ok(Math.abs(longAxis.y)<.015&&Math.abs(longAxis.z)>.94,'The forged head crosses the vertical shaft in its forward swing plane');
  } finally { f.library.dispose(); }
});

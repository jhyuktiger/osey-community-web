import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';

function glb(relative: string) {
  const bytes = fs.readFileSync(new URL(relative, import.meta.url));
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const size = bytes.readUInt32LE(12);
  const model = JSON.parse(bytes.toString('utf8', 20, 20 + size));
  assert.equal(bytes.readUInt32LE(24 + size), 0x004e4942);
  const bin = bytes.subarray(28 + size, 28 + size + bytes.readUInt32LE(20 + size));
  return { bytes, model, view(index: number) { const v = model.bufferViews[index]; return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); } };
}

for (const gender of ['male', 'female']) test(gender + ' avatar stays self-contained, compact and preserves the actual generated rig and walk', async () => {
  const file = glb('../public/sea/characters/osey-' + gender + '-v2.glb');
  const source = glb('../assets/sea/characters/osey-' + gender + '-rigged-source-v2.glb');
  assert.ok(file.bytes.length <= 1_500_000, 'Keep the reviewed per-character download budget');
  assert.equal(file.model.buffers.length, 1);
  assert.ok(file.model.buffers.every((buffer: { uri?: string }) => !buffer.uri));
  assert.ok(file.model.skins.length > 0);
  assert.deepEqual(file.model.skins, source.model.skins);
  assert.deepEqual(file.model.animations, source.model.animations);
  assert.deepEqual(file.model.nodes, source.model.nodes);
  assert.deepEqual(file.model.accessors, source.model.accessors);
  assert.deepEqual(file.model.extensionsRequired || [], []);
  const images = new Set<number>(file.model.images.map((image: { bufferView: number }) => image.bufferView));
  for (const [index] of file.model.bufferViews.entries()) if (!images.has(index)) assert.ok(file.view(index).equals(source.view(index)), 'Geometry, weights, bind matrices and animation keys remain byte-identical');
  for (const image of file.model.images) {
    assert.equal(image.uri, undefined);
    const metadata = await sharp(file.view(image.bufferView)).metadata();
    assert.ok(metadata.width! <= 1024 && metadata.height! <= 1024);
  }
  const triangles = file.model.meshes.flatMap((mesh: { primitives: unknown[] }) => mesh.primitives).reduce((total: number, primitive: { indices?: number; attributes: { POSITION: number } }) => total + file.model.accessors[primitive.indices ?? primitive.attributes.POSITION].count / 3, 0);
  assert.ok(triangles <= 15_000, 'Keep interactive avatar geometry within the reviewed budget');
});

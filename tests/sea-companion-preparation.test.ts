import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';

const script = new URL('../scripts/prepare-sea-companions.mjs', import.meta.url);

async function prepare(bytes: Buffer, options: { maxTexture?: number; maxDataTexture?: number; maxTriangles?: number } = { maxTexture: 32 }) {
  assert.ok(fs.existsSync(script), 'The companion GLB preparer must exist');
  const module = await import(script.href);
  assert.equal(typeof module.prepareCompanionGlb, 'function');
  return module.prepareCompanionGlb(bytes, options);
}

function pack(model: any, views: Buffer[]) {
  const parts: Buffer[] = []; let offset = 0;
  model.bufferViews = views.map(bytes => {
    const view = { buffer: 0, byteOffset: offset, byteLength: bytes.length };
    parts.push(bytes); offset += bytes.length;
    const padding = (4 - offset % 4) % 4;
    if (padding) { parts.push(Buffer.alloc(padding)); offset += padding; }
    return view;
  });
  model.buffers = [{ byteLength: offset }];
  const json = Buffer.from(JSON.stringify(model));
  const jsonPadded = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
  const bin = Buffer.concat(parts), header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
  header.write('glTF'); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + jsonPadded.length + bin.length, 8);
  header.writeUInt32LE(jsonPadded.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
  binHeader.writeUInt32LE(bin.length); binHeader.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, jsonPadded, binHeader, bin]);
}

function unpack(bytes: Buffer) {
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const jsonLength = bytes.readUInt32LE(12), model = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
  const bin = bytes.subarray(28 + jsonLength, 28 + jsonLength + bytes.readUInt32LE(20 + jsonLength));
  return { model, view(index: number) { const v = model.bufferViews[index]; return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); } };
}

async function fixture(alphaMode = 'OPAQUE', width = 64, height = 48) {
  const color = await sharp({ create: { width, height, channels: 4, background: { r: 221, g: 142, b: 88, alpha: .35 } } }).png().toBuffer();
  const normal = await sharp({ create: { width, height, channels: 3, background: { r: 127, g: 128, b: 255 } } }).png().toBuffer();
  const model: any = {
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, skin: 0 }, { name: 'RootJoint' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }, { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' }, { bufferView: 2, componentType: 5126, count: 1, type: 'MAT4' }, { bufferView: 3, componentType: 5126, count: 1, type: 'SCALAR' }, { bufferView: 4, componentType: 5126, count: 1, type: 'VEC3' }],
    skins: [{ joints: [1], inverseBindMatrices: 2 }],
    animations: [{ samplers: [{ input: 3, output: 4 }], channels: [{ sampler: 0, target: { node: 1, path: 'translation' } }] }],
    materials: [{ alphaMode, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 2 } }, normalTexture: { index: 1 }, occlusionTexture: { index: 1 }, emissiveTexture: { index: 3 } }],
    textures: [{ source: 0 }, { source: 1 }, { source: 2 }, { source: 3 }],
    images: [0, 1, 2, 3].map(index => ({ bufferView: index + 5, mimeType: 'image/png' })),
  };
  const views = [Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer), Buffer.from(new Uint16Array([0, 1, 2]).buffer), Buffer.alloc(64, 7), Buffer.alloc(4), Buffer.alloc(12, 5), color, normal, normal, color];
  return { model, views, bytes: pack(model, views) };
}

// A lossy encoder applied to normal/occlusion/metallic maps, or a repacker that
// rewrites non-image views, must fail this real-byte fixture.
test('companion preparation compresses opaque color only and preserves geometry, skin and animation bytes', async () => {
  const source = await fixture(), original = unpack(source.bytes);
  const prepared = await prepare(source.bytes), output = unpack(prepared.buffer);
  assert.deepEqual(output.model.images.map((image: any) => image.mimeType), ['image/jpeg', 'image/png', 'image/png', 'image/jpeg']);
  for (let index = 0; index < 5; index++) assert.ok(output.view(index).equals(original.view(index)), 'Non-image GLB bytes remain identical');
  for (const field of ['nodes', 'skins', 'animations', 'accessors']) assert.deepEqual(output.model[field], original.model[field]);
  for (const view of output.model.bufferViews) assert.equal(view.byteOffset % 4, 0);
  for (const image of output.model.images) {
    const metadata = await sharp(output.view(image.bufferView)).metadata();
    assert.equal(metadata.width, 32); assert.equal(metadata.height, 24);
    assert.equal(metadata.format, image.mimeType === 'image/jpeg' ? 'jpeg' : 'png');
  }
  const normalPixels = await sharp(output.view(output.model.images[1].bufferView)).removeAlpha().raw().toBuffer();
  assert.deepEqual([...normalPixels.subarray(0, 3)], [127, 128, 255], 'Data-map channels stay lossless');
  assert.equal(prepared.report.triangles, 1); assert.equal(prepared.report.vertices, 3);
  assert.equal(prepared.report.meshes, 1); assert.equal(prepared.report.primitives, 1);
  assert.equal(prepared.report.materials, 1); assert.equal(prepared.report.imageCount, 4);
  assert.equal(prepared.report.sourceBytes, source.bytes.length); assert.equal(prepared.report.outputBytes, prepared.buffer.length);
});

test('companion preparation preserves alpha and uses PNG for any image shared with a data map', async () => {
  for (const alphaMode of ['MASK', 'BLEND']) {
    const source = await fixture(alphaMode);
    // The emissive and normal texture share the same image; neither usage may
    // accidentally select JPEG simply because the color role was seen last.
    source.model.textures[3].source = 1;
    const prepared = await prepare(pack(source.model, source.views)), output = unpack(prepared.buffer);
    assert.equal(output.model.images[0].mimeType, 'image/png');
    assert.equal(output.model.images[1].mimeType, 'image/png');
    const metadata = await sharp(output.view(output.model.images[0].bufferView)).metadata();
    assert.equal(metadata.hasAlpha, true);
    const { data } = await sharp(output.view(output.model.images[0].bufferView)).raw().toBuffer({ resolveWithObject: true });
    assert.equal(data[3], 89, 'Alpha survives PNG resizing rather than being flattened');
  }
  const source = await fixture(); source.model.textures[2].source = 0;
  const output = unpack((await prepare(pack(source.model, source.views))).buffer);
  assert.equal(output.model.images[0].mimeType, 'image/png', 'An opaque color/data shared image still requires lossless output');
});

test('companion preparation keeps face color at 1024 while lossless data and shared maps use the smaller texture budget', async () => {
  const source = await fixture('OPAQUE', 1024, 1024);
  // Color and metallic data share image 2, while image 0 stays color-only.
  source.model.materials.push({ pbrMetallicRoughness: { baseColorTexture: { index: 2 } } });
  const prepared = await prepare(pack(source.model, source.views), { maxTexture: 1024 });
  const output = unpack(prepared.buffer);
  const metadata = await Promise.all(output.model.images.map((image: any) => sharp(output.view(image.bufferView)).metadata()));
  assert.deepEqual(metadata.map(item => item.width), [1024, 512, 512, 1024]);
  assert.deepEqual(metadata.map(item => item.height), [1024, 512, 512, 1024]);
  assert.deepEqual(metadata.map(item => item.format), ['jpeg', 'png', 'png', 'jpeg']);
  assert.equal(prepared.report.maxDataTexture, 512);
  const pixels = await sharp(output.view(output.model.images[1].bufferView)).removeAlpha().raw().toBuffer();
  assert.deepEqual([...pixels.subarray(0, 3)], [127, 128, 255]);
  const alpha = await fixture('MASK', 1024, 1024);
  const alphaOutput = unpack((await prepare(alpha.bytes, { maxTexture: 1024 })).buffer);
  const alphaMetadata = await sharp(alphaOutput.view(alphaOutput.model.images[0].bufferView)).metadata();
  assert.equal(alphaMetadata.width, 1024, 'Color alpha is preserved at the face texture resolution');
  assert.equal(alphaMetadata.format, 'png');
  assert.equal(alphaMetadata.hasAlpha, true);
});

test('companion preparation refuses a drawable triangle count over the explicit publication budget', async () => {
  const source = await fixture();
  const accepted = await prepare(source.bytes, { maxTexture: 32, maxTriangles: 1 });
  assert.equal(accepted.report.triangles, 1, 'The exact budget remains eligible for publication');
  source.model.meshes[0].primitives.push(structuredClone(source.model.meshes[0].primitives[0]));
  await assert.rejects(prepare(pack(source.model, source.views), { maxTexture: 32, maxTriangles: 1 }), /triangle.*budget/i);
});

test('companion preparation rejects external resources, missing image views and unsupported decoder requirements', async () => {
  const source = await fixture();
  const externalImage = structuredClone(source.model); externalImage.images[0] = { uri: 'https://example.invalid/private.png' };
  await assert.rejects(prepare(pack(externalImage, source.views)), /embedded|URI|self.contained/i);
  const missing = structuredClone(source.model); missing.images[0].bufferView = 99;
  await assert.rejects(prepare(pack(missing, source.views)), /bufferView|image view/i);
  for (const extension of ['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_texture_basisu']) {
    const compressed = structuredClone(source.model); compressed.extensionsRequired = [extension];
    await assert.rejects(prepare(pack(compressed, source.views)), /decoder|compression|basis/i);
  }
  const externalBuffer = Buffer.from(source.bytes), parsed = unpack(externalBuffer);
  parsed.model.buffers[0].uri = 'other.bin';
  // Rebuild JSON only so the intentionally invalid buffer declaration survives.
  const json = Buffer.from(JSON.stringify(parsed.model)); const padded = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
  const oldJsonLength = source.bytes.readUInt32LE(12), suffix = source.bytes.subarray(20 + oldJsonLength), header = Buffer.from(source.bytes.subarray(0, 20));
  header.writeUInt32LE(padded.length, 12); header.writeUInt32LE(20 + padded.length + suffix.length, 8);
  await assert.rejects(prepare(Buffer.concat([header, padded, suffix])), /embedded|URI|self.contained/i);
});

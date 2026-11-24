import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crc32 } from 'node:zlib';
import sharp from 'sharp';

const script = new URL('../scripts/recompress-sea-glb.mjs', import.meta.url);

async function recompress(input: Buffer) {
  assert.ok(fs.existsSync(script), 'The pixel-identical GLB recompressor must exist');
  const module = await import(script.href);
  assert.equal(typeof module.recompressSeaGlb, 'function');
  return module.recompressSeaGlb(input);
}

function pack(model: any, views: Buffer[]) {
  let offset = 0;
  const parts: Buffer[] = [];
  model.bufferViews = views.map((bytes, index) => {
    const view = { buffer: 0, byteOffset: offset, byteLength: bytes.length, name: 'view-' + index };
    parts.push(bytes); offset += bytes.length;
    const padding = (4 - offset % 4) % 4;
    if (padding) { parts.push(Buffer.alloc(padding)); offset += padding; }
    return view;
  });
  model.buffers = [{ byteLength: offset, name: 'Embedded model data' }];
  const json = Buffer.from(JSON.stringify(model));
  const paddedJson = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
  const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
  header.write('glTF'); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + paddedJson.length + offset, 8);
  header.writeUInt32LE(paddedJson.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
  binHeader.writeUInt32LE(offset); binHeader.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, paddedJson, binHeader, ...parts]);
}

function unpack(bytes: Buffer) {
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const length = bytes.readUInt32LE(12);
  const model = JSON.parse(bytes.toString('utf8', 20, 20 + length));
  const bin = bytes.subarray(28 + length);
  return { model, view(index: number) {
    const view = model.bufferViews[index];
    return bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
  } };
}

async function fixture() {
  const width = 72, height = 48, pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = (y * width + x) * 4;
    pixels.set([(x * 13 + y * 7) % 256, (x * 3 + y * 11) % 256, (x * y * 17) % 256, (x * 19 + y * 13) % 256], offset);
  }
  const input = () => sharp(pixels, { raw: { width, height, channels: 4 } });
  const alpha = await input().png({ compressionLevel: 0, palette: false }).toBuffer();
  const normal = await input().removeAlpha().png({ compressionLevel: 0, palette: false }).toBuffer();
  const jpeg = await input().removeAlpha().jpeg({ quality: 91, chromaSubsampling: '4:4:4' }).toBuffer();
  const model: any = {
    asset: { version: '2.0', generator: 'lossless fixture' }, scene: 0, scenes: [{ nodes: [0], name: 'Approved scene' }],
    nodes: [{ mesh: 0, skin: 0, translation: [1, 2, 3] }, { name: 'RootJoint' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
      { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
      { bufferView: 2, componentType: 5126, count: 1, type: 'MAT4' },
      { bufferView: 3, componentType: 5126, count: 1, type: 'SCALAR' },
      { bufferView: 4, componentType: 5126, count: 1, type: 'VEC3' },
    ],
    skins: [{ joints: [1], inverseBindMatrices: 2 }],
    animations: [{ name: 'Original clip', samplers: [{ input: 3, output: 4 }], channels: [{ sampler: 0, target: { node: 1, path: 'translation' } }] }],
    materials: [{ alphaMode: 'BLEND', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 2 } }, normalTexture: { index: 1 } }],
    textures: [{ source: 0 }, { source: 1 }, { source: 2 }],
    images: [{ bufferView: 5, mimeType: 'image/png' }, { bufferView: 6, mimeType: 'image/png' }, { bufferView: 7, mimeType: 'image/jpeg' }],
    extras: { retain: ['original metadata', 123] },
  };
  const views = [
    Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer),
    Buffer.from(new Uint16Array([0, 1, 2]).buffer), Buffer.alloc(64, 7), Buffer.alloc(4), Buffer.alloc(12, 5), alpha, normal, jpeg,
  ];
  return { model, views, bytes: pack(model, views) };
}

// Palette quantization, texture resizing, JPEG re-encoding or a changed rig
// must fail these real-byte checks, even when the result still loads as GLB.
test('PNG recompression keeps decoded pixels, alpha, JPEG bytes and every non-image model field intact', async () => {
  const source = await fixture(), before = unpack(source.bytes), untouchedInput = Buffer.from(source.bytes);
  const result = await recompress(source.bytes), after = unpack(result.buffer);
  assert.ok(result.buffer.length < source.bytes.length, 'Lossless compression must reduce this uncompressed PNG fixture');
  assert.ok(source.bytes.equals(untouchedInput), 'The caller retains its original bytes');
  for (let index = 0; index < 5; index++) assert.ok(after.view(index).equals(before.view(index)), 'Geometry, inverse binds and animation buffers remain exact');
  assert.ok(after.view(7).equals(before.view(7)), 'An existing JPEG is never decoded and re-encoded');
  for (const index of [5, 6]) {
    const original = await sharp(before.view(index)).raw().toBuffer({ resolveWithObject: true });
    const output = await sharp(after.view(index)).raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual(output.info, original.info);
    assert.ok(output.data.equals(original.data), 'Every RGB/alpha channel remains exact, including more than 256 colors');
    const metadata = await sharp(after.view(index)).metadata();
    assert.equal(metadata.width, 72); assert.equal(metadata.height, 48);
    assert.equal(metadata.hasAlpha, index === 5);
  }
  const stripLayout = (model: any) => {
    const value = structuredClone(model); delete value.buffers; delete value.bufferViews; return value;
  };
  assert.deepEqual(stripLayout(after.model), stripLayout(before.model), 'Scene, materials, accessors, rigs and animation references remain unchanged');
  for (const [index, view] of after.model.bufferViews.entries()) {
    assert.equal(view.byteOffset % 4, 0);
    assert.equal(view.name, before.model.bufferViews[index].name);
  }
  assert.equal(after.model.buffers[0].name, 'Embedded model data');
  assert.equal(result.report.sourceBytes, source.bytes.length);
  assert.equal(result.report.outputBytes, result.buffer.length);
});

test('recompression is idempotent and a JPEG-only GLB stays byte-identical', async () => {
  const source = await fixture();
  const first = await recompress(source.bytes), second = await recompress(first.buffer);
  assert.ok(second.buffer.equals(first.buffer), 'Repeating the tool cannot slowly rewrite an approved model');
  source.model.images = [{ bufferView: 7, mimeType: 'image/jpeg' }];
  source.model.textures = [{ source: 0 }, { source: 0 }, { source: 0 }];
  const jpegOnly = pack(source.model, source.views);
  assert.ok((await recompress(jpegOnly)).buffer.equals(jpegOnly), 'No PNG means no binary or JSON rewrite');
});

test('higher-bit-depth PNG data is retained rather than silently reduced to eight-bit channels', async () => {
  const source = await fixture();
  const sixteenBit = await sharp(source.views[5]).toColourspace('rgb16').png().toBuffer();
  assert.equal((await sharp(sixteenBit).metadata()).bitsPerSample, 16);
  source.model.images = [{ bufferView: 5, mimeType: 'image/png' }];
  source.model.textures = [{ source: 0 }, { source: 0 }, { source: 0 }];
  source.views[5] = sixteenBit;
  const bytes = pack(source.model, source.views);
  assert.ok((await recompress(bytes)).buffer.equals(bytes));
});

test('a standalone PNG gamma chunk keeps the complete original encoding and browser color interpretation', async () => {
  const source = await fixture(), gamma = Buffer.alloc(16);
  gamma.writeUInt32BE(4, 0); gamma.write('gAMA', 4); gamma.writeUInt32BE(50000, 8);
  gamma.writeUInt32BE(crc32(gamma.subarray(4, 12)), 12);
  // Insert a real, correctly checksummed gAMA after IHDR, without any ICC data.
  source.views[5] = Buffer.concat([source.views[5].subarray(0, 33), gamma, source.views[5].subarray(33)]);
  const metadata = await sharp(source.views[5]).metadata();
  assert.equal(metadata.hasProfile, false);
  assert.equal(metadata.icc, undefined);
  source.model.images = [{ bufferView: 5, mimeType: 'image/png' }];
  source.model.textures = [{ source: 0 }, { source: 0 }, { source: 0 }];
  const bytes = pack(source.model, source.views);
  assert.ok((await recompress(bytes)).buffer.equals(bytes), 'Gamma metadata cannot disappear even when raw RGB samples match');
});

test('shared PNG image definitions keep one embedded image and cannot overlap geometry data', async () => {
  const source = await fixture();
  source.model.images.push({ bufferView: 5, mimeType: 'image/png', name: 'Shared alpha' });
  const shared = unpack((await recompress(pack(source.model, source.views))).buffer);
  assert.equal(shared.model.images[0].bufferView, shared.model.images[3].bufferView);
  assert.equal(shared.model.bufferViews.length, 8);
  source.model.accessors[0].bufferView = 5;
  await assert.rejects(recompress(pack(source.model, source.views)), /image.*(?:geometry|animation|data)|shared.*bufferView/i);
});

test('invalid GLB lengths, missing image views and external images are rejected before output', async () => {
  const source = await fixture(), invalidLength = Buffer.from(source.bytes);
  invalidLength.writeUInt32LE(invalidLength.length - 4, 8);
  await assert.rejects(recompress(invalidLength), /length/i);
  const missing = structuredClone(source.model); missing.images[0].bufferView = 100;
  await assert.rejects(recompress(pack(missing, source.views)), /image.*bufferView|image view/i);
  const external = structuredClone(source.model); external.images[0] = { uri: 'other.png' };
  await assert.rejects(recompress(pack(external, source.views)), /external|embedded|URI/i);
  const outOfBounds = Buffer.from(source.bytes), parsed = unpack(outOfBounds);
  // A short BIN length remains a valid header value but cannot contain its views.
  parsed.model.bufferViews[5].byteLength = outOfBounds.length;
  const json = Buffer.from(JSON.stringify(parsed.model));
  const padded = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
  const oldJsonLength = outOfBounds.readUInt32LE(12), suffix = outOfBounds.subarray(20 + oldJsonLength), header = Buffer.from(outOfBounds.subarray(0, 20));
  header.writeUInt32LE(padded.length, 12); header.writeUInt32LE(20 + padded.length + suffix.length, 8);
  await assert.rejects(recompress(Buffer.concat([header, padded, suffix])), /bufferView|BIN/i);
});

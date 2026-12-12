import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const aligned = length => (4 - length % 4) % 4;
const integer = value => Number.isSafeInteger(value) && value >= 0;
const decoderExtensions = new Set(['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_texture_basisu']);
const colorMetadataChunks = new Set(['iCCP', 'gAMA', 'cHRM', 'sRGB', 'eXIf']);

function hasPngColorMetadata(bytes) {
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    assert.ok(offset + length + 12 <= bytes.length, 'Invalid embedded PNG chunk length');
    if (colorMetadataChunks.has(bytes.toString('ascii', offset + 4, offset + 8))) return true;
    offset += length + 12;
  }
  return false;
}

export function readGlb(input) {
  assert.ok(Buffer.isBuffer(input) || input instanceof Uint8Array, 'Supply local GLB bytes');
  const bytes = Buffer.from(input);
  assert.ok(bytes.length >= 28, 'Incomplete GLB header');
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF', 'Expected a binary glTF asset');
  assert.equal(bytes.readUInt32LE(4), 2, 'Only GLTF 2 GLB is supported');
  assert.equal(bytes.readUInt32LE(8), bytes.length, 'GLB length does not match its bytes');
  const jsonLength = bytes.readUInt32LE(12), binHeader = 20 + jsonLength;
  assert.equal(bytes.readUInt32LE(16), 0x4e4f534a, 'The first GLB chunk must be JSON');
  assert.ok(jsonLength % 4 === 0 && binHeader + 8 <= bytes.length, 'Invalid GLB JSON chunk bounds');
  const model = JSON.parse(bytes.toString('utf8', 20, binHeader));
  assert.equal(model.asset?.version, '2.0', 'Only GLTF 2.0 assets are supported');
  assert.equal(bytes.readUInt32LE(binHeader + 4), 0x004e4942, 'Use one embedded BIN chunk');
  const binLength = bytes.readUInt32LE(binHeader), binStart = binHeader + 8;
  assert.ok(binLength % 4 === 0 && binStart + binLength === bytes.length, 'Invalid complete BIN length');
  assert.ok(Array.isArray(model.buffers) && model.buffers.length === 1, 'Use one embedded buffer only');
  assert.equal(model.buffers[0].uri, undefined, 'External buffer URIs are forbidden');
  const declaredLength = model.buffers[0].byteLength;
  assert.ok(integer(declaredLength) && declaredLength <= binLength && binLength - declaredLength <= 3, 'Invalid embedded buffer length');
  const bin = bytes.subarray(binStart, binStart + declaredLength);
  assert.ok(Array.isArray(model.bufferViews), 'Missing GLB bufferViews');
  for (const view of model.bufferViews) {
    assert.ok(view?.buffer === 0 && integer(view.byteOffset ?? 0) && integer(view.byteLength) && view.byteLength > 0, 'Invalid embedded bufferView');
    assert.ok((view.byteOffset ?? 0) + view.byteLength <= bin.length, 'bufferView is outside the BIN chunk');
  }
  // These extensions can store offsets outside ordinary bufferView fields.
  function rejectDecoders(value) {
    if (!value || typeof value !== 'object') return;
    for (const name of Object.keys(value.extensions ?? {})) assert.ok(!decoderExtensions.has(name), 'Unsupported decoder extension: ' + name);
    for (const child of Object.values(value)) {
      if (Array.isArray(child)) child.forEach(rejectDecoders);
      else if (child && typeof child === 'object') rejectDecoders(child);
    }
  }
  for (const name of model.extensionsRequired ?? []) assert.ok(!decoderExtensions.has(name), 'Unsupported decoder extension: ' + name);
  rejectDecoders(model);
  return { bytes, model, view(index) {
    const definition = model.bufferViews[index];
    return bin.subarray(definition.byteOffset ?? 0, (definition.byteOffset ?? 0) + definition.byteLength);
  } };
}

export function writeGlb(model, views) {
  const parts = []; let offset = 0;
  for (const [index, view] of model.bufferViews.entries()) {
    const data = views[index];
    view.byteOffset = offset; view.byteLength = data.length;
    parts.push(data); offset += data.length;
    const padding = aligned(offset);
    if (padding) { parts.push(Buffer.alloc(padding)); offset += padding; }
  }
  model.buffers[0].byteLength = offset;
  const json = Buffer.from(JSON.stringify(model)), paddedJson = Buffer.concat([json, Buffer.alloc(aligned(json.length), 32)]);
  const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
  header.write('glTF'); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + paddedJson.length + offset, 8);
  header.writeUInt32LE(paddedJson.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
  binHeader.writeUInt32LE(offset); binHeader.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, paddedJson, binHeader, ...parts]);
}

/** PNG encoding only: dimensions/pixels, JPEGs and all non-image model data stay exact. */
export async function recompressSeaGlb(input) {
  const source = readGlb(input), model = structuredClone(source.model);
  const views = model.bufferViews.map((_, index) => source.view(index));
  const imageDefinitions = new Set(model.images ?? []), dataViews = new Set(), imageViews = new Map(), images = [];
  function collectDataViews(value) {
    if (!value || typeof value !== 'object' || imageDefinitions.has(value)) return;
    if (integer(value.bufferView)) dataViews.add(value.bufferView);
    for (const child of Object.values(value)) {
      if (Array.isArray(child)) child.forEach(collectDataViews);
      else if (child && typeof child === 'object') collectDataViews(child);
    }
  }
  collectDataViews(model);
  for (const image of model.images ?? []) {
    assert.equal(image.uri, undefined, 'External image URIs are forbidden; use an embedded image');
    assert.ok(integer(image.bufferView) && model.bufferViews[image.bufferView], 'Missing embedded image bufferView');
    assert.ok(!dataViews.has(image.bufferView), 'An image cannot share a bufferView with geometry, skin or animation data');
    const previous = imageViews.get(image.bufferView);
    assert.ok(previous === undefined || previous === image.mimeType, 'Shared image bufferView has conflicting MIME types');
    imageViews.set(image.bufferView, image.mimeType);
  }
  for (const [index, mimeType] of imageViews) {
    if (mimeType !== 'image/png') continue;
    const original = views[index], metadata = await sharp(original, { limitInputPixels: 64 * 1024 * 1024 }).metadata();
    assert.equal(metadata.format, 'png', 'The embedded image must match its PNG MIME type');
    let best = original;
    // Leave higher-depth/profiled originals untouched rather than silently
    // changing sample precision or color interpretation in the encoder.
    if (metadata.depth === 'uchar' && !metadata.icc && !metadata.exif && !metadata.xmp && !(metadata.pages > 1) && !hasPngColorMetadata(original)) {
      const pixels = await sharp(original).raw().toBuffer({ resolveWithObject: true });
      for (const adaptiveFiltering of [false, true]) {
        const candidate = await sharp(original).png({ compressionLevel: 9, adaptiveFiltering, palette: false }).toBuffer();
        const decoded = await sharp(candidate).raw().toBuffer({ resolveWithObject: true });
        assert.deepEqual(decoded.info, pixels.info, 'PNG dimensions and channel layout must remain identical');
        assert.ok(decoded.data.equals(pixels.data), 'PNG recompression must preserve every decoded pixel');
        if (candidate.length < best.length) best = candidate;
      }
    }
    views[index] = best;
    images.push({ bufferView: index, sourceBytes: original.length, outputBytes: best.length, width: metadata.width, height: metadata.height });
  }
  const changed = images.some(image => image.outputBytes < image.sourceBytes);
  const candidate = changed ? writeGlb(model, views) : source.bytes;
  const buffer = candidate.length < source.bytes.length ? candidate : source.bytes;
  if (buffer === source.bytes) for (const image of images) image.outputBytes = image.sourceBytes;
  return { buffer, report: { sourceBytes: source.bytes.length, outputBytes: buffer.length, images } };
}

async function main() {
  assert.deepEqual(process.argv.slice(2), ['--companions'], 'Usage: node scripts/recompress-sea-glb.mjs --companions');
  const root = fileURLToPath(new URL('../', import.meta.url)), prepared = [];
  for (const kind of ['ball', 'corgi', 'crab']) {
    const file = path.join(root, 'public/sea/assets/companions', kind + '-v1.glb');
    prepared.push({ kind, file, ...await recompressSeaGlb(await fs.readFile(file)) });
  }
  // Validate every asset before replacing any approved published companion.
  for (const { kind, file, buffer, report } of prepared) {
    if (report.outputBytes < report.sourceBytes) {
      const temporary = file + '.tmp-' + process.pid;
      try { await fs.writeFile(temporary, buffer, { flag: 'wx' }); await fs.rename(temporary, file); }
      finally { await fs.rm(temporary, { force: true }); }
    }
    console.log(JSON.stringify({ kind, file: path.relative(root, file), ...report }));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}

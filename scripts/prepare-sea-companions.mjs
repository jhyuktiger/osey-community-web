import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const DECODER_EXTENSIONS = new Set(['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_texture_basisu']);
const COMPANIONS = {
  ball: { source: 'ball-source-v2.glb', triangleBudget: 4_000 },
  crab: { source: 'crab-source-v1.glb', triangleBudget: 12_000 },
  corgi: { source: 'corgi-source-v1.glb', triangleBudget: 16_000 },
};
const aligned = length => (4 - length % 4) % 4;
const integer = value => Number.isSafeInteger(value) && value >= 0;

function readGlb(input) {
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
  assert.equal(bytes.readUInt32LE(binHeader + 4), 0x004e4942, 'A self-contained GLB must have one BIN chunk');
  const binLength = bytes.readUInt32LE(binHeader), binStart = binHeader + 8;
  assert.ok(binLength % 4 === 0 && binStart + binLength === bytes.length, 'Expected exactly one complete BIN chunk');
  assert.ok(Array.isArray(model.buffers) && model.buffers.length === 1, 'Use one embedded buffer only');
  assert.equal(model.buffers[0].uri, undefined, 'External buffer URIs are forbidden; use an embedded BIN');
  const declaredLength = model.buffers[0].byteLength;
  assert.ok(integer(declaredLength) && declaredLength <= binLength && binLength - declaredLength <= 3, 'Invalid embedded buffer length');
  const bin = bytes.subarray(binStart, binStart + declaredLength);
  assert.ok(Array.isArray(model.bufferViews), 'The GLB must declare its bufferViews');
  for (const view of model.bufferViews) {
    assert.ok(view?.buffer === 0 && integer(view.byteOffset ?? 0) && integer(view.byteLength) && view.byteLength > 0, 'Invalid embedded bufferView');
    assert.ok((view.byteOffset ?? 0) + view.byteLength <= bin.length, 'bufferView is outside the BIN chunk');
  }
  function rejectDecoders(value) {
    if (!value || typeof value !== 'object') return;
    for (const extension of Object.keys(value.extensions ?? {})) assert.ok(!DECODER_EXTENSIONS.has(extension), 'Unsupported compression decoder: ' + extension);
    for (const child of Object.values(value)) {
      if (Array.isArray(child)) child.forEach(rejectDecoders);
      else if (child && typeof child === 'object') rejectDecoders(child);
    }
  }
  for (const extension of model.extensionsRequired ?? []) assert.ok(!DECODER_EXTENSIONS.has(extension), 'Unsupported compression decoder: ' + extension);
  rejectDecoders(model);
  return { bytes, model, bin };
}

function imageUsages(model) {
  const usage = (model.images ?? []).map(() => ({ roles: new Set(), lossless: false, data: false }));
  function use(textureIndex, role, lossless, data) {
    assert.ok(integer(textureIndex) && model.textures?.[textureIndex], 'Missing material texture');
    const texture = model.textures[textureIndex];
    assert.ok(integer(texture.source) && usage[texture.source], 'A texture must reference an embedded image');
    usage[texture.source].roles.add(role);
    usage[texture.source].lossless ||= lossless;
    usage[texture.source].data ||= data;
    // Unknown alternate texture sources retain lossless pixels as well.
    for (const extension of Object.values(texture.extensions ?? {})) {
      if (!integer(extension?.source)) continue;
      assert.ok(usage[extension.source], 'Missing alternate embedded image');
      usage[extension.source].roles.add('extension'); usage[extension.source].lossless = true; usage[extension.source].data = true;
    }
  }
  for (const material of model.materials ?? []) {
    function visit(value, prefix = '') {
      if (!value || typeof value !== 'object') return;
      for (const [key, child] of Object.entries(value)) {
        const role = prefix ? prefix + '.' + key : key;
        if (key.endsWith('Texture') && child && typeof child === 'object' && 'index' in child) {
          const color = role === 'pbrMetallicRoughness.baseColorTexture' || role === 'emissiveTexture';
          use(child.index, role, !color || (material.alphaMode ?? 'OPAQUE') !== 'OPAQUE', !color);
        } else if (child && typeof child === 'object') visit(child, role);
      }
    }
    visit(material);
  }
  return usage;
}

function geometryStats(model) {
  let vertices = 0, triangles = 0, primitives = 0;
  for (const mesh of model.meshes ?? []) for (const primitive of mesh.primitives ?? []) {
    primitives++;
    const positionCount = model.accessors?.[primitive.attributes?.POSITION]?.count ?? 0;
    const count = primitive.indices === undefined ? positionCount : model.accessors?.[primitive.indices]?.count ?? 0;
    vertices += positionCount;
    if ((primitive.mode ?? 4) === 4) triangles += count / 3;
    else if (primitive.mode === 5 || primitive.mode === 6) triangles += Math.max(0, count - 2);
  }
  return { vertices, triangles, primitives, meshes: model.meshes?.length ?? 0, materials: model.materials?.length ?? 0 };
}

/** Manual texture-only preparation: all non-image bufferViews remain byte-identical. */
export async function prepareCompanionGlb(input, { maxTexture = 1024, maxDataTexture = Math.min(512, maxTexture), maxTriangles } = {}) {
  assert.ok(Number.isSafeInteger(maxTexture) && maxTexture >= 1 && maxTexture <= 4096, 'maxTexture must be an integer from 1 to 4096');
  assert.ok(Number.isSafeInteger(maxDataTexture) && maxDataTexture >= 1 && maxDataTexture <= maxTexture, 'maxDataTexture must be an integer from 1 to maxTexture');
  assert.ok(maxTriangles === undefined || (Number.isSafeInteger(maxTriangles) && maxTriangles >= 1), 'maxTriangles must be a positive integer');
  const { bytes, model, bin } = readGlb(input), stats = geometryStats(model);
  assert.ok(maxTriangles === undefined || stats.triangles <= maxTriangles, 'Companion triangle budget exceeded');
  const usage = imageUsages(model);
  const grouped = new Map(), replacements = new Map(), images = [];
  const imageDefinitions = new Set(model.images ?? []), nonImageViews = new Set();
  function collectDataViews(value) {
    if (!value || typeof value !== 'object' || imageDefinitions.has(value)) return;
    if (integer(value.bufferView)) nonImageViews.add(value.bufferView);
    for (const child of Object.values(value)) {
      if (Array.isArray(child)) child.forEach(collectDataViews);
      else if (child && typeof child === 'object') collectDataViews(child);
    }
  }
  collectDataViews(model);
  for (const [index, image] of (model.images ?? []).entries()) {
    assert.equal(image.uri, undefined, 'External image URIs are forbidden; use an embedded image bufferView');
    assert.ok(integer(image.bufferView) && model.bufferViews[image.bufferView], 'Missing embedded image bufferView');
    assert.ok(!nonImageViews.has(image.bufferView), 'An image bufferView cannot also contain geometry, skin or animation data');
    const item = grouped.get(image.bufferView) ?? { indices: [], roles: new Set(), lossless: false, data: false };
    item.indices.push(index);
    for (const role of usage[index].roles) item.roles.add(role);
    item.lossless ||= usage[index].lossless || usage[index].roles.size === 0;
    item.data ||= usage[index].data || usage[index].roles.size === 0;
    grouped.set(image.bufferView, item);
  }
  for (const [viewIndex, item] of grouped) {
    const view = model.bufferViews[viewIndex], original = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
    const textureLimit = item.data ? maxDataTexture : maxTexture;
    let pipeline = sharp(original, { limitInputPixels: 64 * 1024 * 1024 }).resize({ width: textureLimit, height: textureLimit, fit: 'inside', withoutEnlargement: true });
    pipeline = item.lossless ? pipeline.png() : pipeline.jpeg({ quality: 90, chromaSubsampling: '4:4:4' });
    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
    const mimeType = item.lossless ? 'image/png' : 'image/jpeg';
    replacements.set(viewIndex, data);
    for (const index of item.indices) {
      model.images[index].mimeType = mimeType;
      images.push({ index, roles: [...item.roles].sort(), sourceBytes: original.length, bytes: data.length, width: info.width, height: info.height, mimeType, maxTexture: textureLimit });
    }
  }
  const parts = []; let offset = 0;
  for (const [index, view] of model.bufferViews.entries()) {
    const data = replacements.get(index) ?? bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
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
  const buffer = Buffer.concat([header, paddedJson, binHeader, ...parts]);
  return { buffer, report: { sourceBytes: bytes.length, outputBytes: buffer.length, ...stats, imageCount: model.images?.length ?? 0, images: images.sort((a, b) => a.index - b.index), extensionsUsed: model.extensionsUsed ?? [], extensionsRequired: model.extensionsRequired ?? [], maxTexture, maxDataTexture } };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 2 || args[0] !== '--kind' || !Object.hasOwn(COMPANIONS, args[1])) throw new Error('Usage: node scripts/prepare-sea-companions.mjs --kind ball|crab|corgi');
  const kind = args[1], root = fileURLToPath(new URL('../', import.meta.url));
  const { source: sourceName, triangleBudget } = COMPANIONS[kind];
  const source = path.join(root, 'assets/sea/companions/source', sourceName);
  const destination = path.join(root, 'public/sea/assets/companions', kind + '-v1.glb');
  const { buffer, report } = await prepareCompanionGlb(await fs.readFile(source), { maxTriangles: triangleBudget });
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const temporary = destination + '.tmp-' + process.pid;
  try { await fs.writeFile(temporary, buffer); await fs.rename(temporary, destination); }
  finally { await fs.rm(temporary, { force: true }); }
  console.log(JSON.stringify({ kind, source: path.relative(root, source), output: path.relative(root, destination), ...report, triangleBudget, withinTriangleBudget: report.triangles <= triangleBudget }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}

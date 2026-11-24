import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

// Reproducible delivery-only extraction. The original package is read, never edited.
const manifestPath = 'assets/games/osey-voyage.json';
const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
assert.ok(process.env.GAME_ORIGINAL_INDEX, 'Set GAME_ORIGINAL_INDEX to the approved source game/index.html');
const original = await fs.readFile(process.env.GAME_ORIGINAL_INDEX);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(original.length, manifest.source.index.bytes); assert.equal(hash(original), manifest.source.index.sha256);
const pattern = /data:((?:image|video)\/[^;,]+);base64,([A-Za-z0-9+/=]+)/g;
const sources = new Map(), entries = new Map();
for (const match of original.toString('utf8').matchAll(pattern)) {
  assert.ok(['image/webp', 'video/mp4'].includes(match[1]));
  const bytes = Buffer.from(match[2], 'base64'), sha256 = hash(bytes), suffix = match[1] === 'image/webp' ? 'webp' : 'mp4';
  const file = `public/game/media/${sha256}.${suffix}`;
  sources.set(match[0], file.slice('public'.length));
  const item = entries.get(file) || { path: file, mime: match[1], bytes: bytes.length, sha256, sourceReferences: 0 };
  item.sourceReferences++; entries.set(file, item);
}
assert.equal(entries.size, 38);
await fs.mkdir('public/game/media', { recursive: true });
for (const match of original.toString('utf8').matchAll(pattern)) {
  const bytes = Buffer.from(match[2], 'base64'), file = 'public' + sources.get(match[0]);
  try { assert.deepEqual(await fs.readFile(file), bytes, `Refuse to overwrite unexpected media: ${file}`); }
  catch (error) { if (error.code === 'ENOENT') await fs.writeFile(file, bytes); else throw error; }
}
let player = await fs.readFile('public/game/player.html', 'utf8');
player = player.replace(pattern, data => { assert.ok(sources.has(data), 'Only approved original embedded bytes can be externalized'); return sources.get(data); });
await fs.writeFile('public/game/player.html', player);
const mediaFiles = [...entries.values()].sort((a, b) => a.path.localeCompare(b.path));
for (const item of mediaFiles) {
  const references = player.split(item.path.slice('public'.length)).length - 1;
  const reviewedReferences = item.sha256 === 'babb7a7b4cb52ac6c23725a5d7d019ee1b1f8eb46eb91f95753713a878bf1f5a' ? 1 : item.sourceReferences;
  assert.equal(references, reviewedReferences, `Only the reviewed mobile title reference may differ: ${item.path}`);
  if (references !== item.sourceReferences) item.distributedReferences = references;
}
manifest.extractedMedia = {
  sourcePackage: manifest.source.package, sourceIndexSha256: manifest.source.index.sha256,
  processing: 'Decode the 45 original image/video base64 references without transcoding, resizing, cropping or re-encoding. Deduplicate by full SHA-256; preserve every original reference and all 22 original external MP3 files.',
  uniqueFiles: entries.size, sourceReferences: [...entries.values()].reduce((sum, item) => sum + item.sourceReferences, 0),
  distributedReferences: mediaFiles.reduce((sum, item) => sum + (item.distributedReferences ?? item.sourceReferences), 0),
  files: mediaFiles,
};
const files = [];
async function scan(directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await scan(file);
    else { assert.ok(entry.isFile()); const bytes = await fs.readFile(file); files.push({ path: file, bytes: bytes.length, sha256: hash(bytes) }); }
  }
}
await scan('public/game'); files.sort((a, b) => a.path.localeCompare(b.path));
manifest.distributed = { fileCount: files.length, totalBytes: files.reduce((sum, file) => sum + file.bytes, 0), files };
const patch = 'Embedded approved image/video bytes are extracted into content-addressed /game/media paths; title/finale motion runs only while visible and not reduced; finale assets defer until needed. Critical decode failure uses the existing localized retry panel.';
if (!manifest.patches.includes(patch)) manifest.patches.push(patch);
await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ sourceIndexSha256: hash(original), files: files.length, playerBytes: Buffer.byteLength(player), uniqueMediaBytes: [...entries.values()].reduce((sum, item) => sum + item.bytes, 0) }));

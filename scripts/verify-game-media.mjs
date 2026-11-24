import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';

export async function verifyGameMedia({ directory = 'public/game', original } = {}) {
  const manifest = JSON.parse(await fs.readFile('assets/games/osey-voyage.json', 'utf8'));
  const player = await fs.readFile(`${directory}/player.html`, 'utf8');
  const media = manifest.extractedMedia;
  assert.ok(media, 'Exact-byte extracted media provenance exists');
  assert.equal(media.sourceIndexSha256, manifest.source.index.sha256);
  assert.equal(media.uniqueFiles, 38); assert.equal(media.sourceReferences, 45);
  assert.equal(media.files.reduce((sum, item) => sum + item.sourceReferences, 0), 45);
  const distributedReferences = media.distributedReferences ?? media.sourceReferences;
  assert.equal(distributedReferences, 44, 'Only the reviewed duplicate mobile title background reference is removed');
  assert.equal(media.files.reduce((sum, item) => sum + (item.distributedReferences ?? item.sourceReferences), 0), distributedReferences);
  assert.equal(media.files.reduce((sum, item) => sum + item.bytes, 0), 3050975);
  assert.ok(!/data:(?:image|video)\//.test(player), 'Media is delivered separately from the player document');
  const paths = new Set(media.files.map(item => item.path));
  assert.equal(paths.size, 38);
  assert.deepEqual((await fs.readdir(`${directory}/media`)).sort(), [...paths].map(file => file.split('/').at(-1)).sort(), 'No orphan or missing extracted media');
  for (const item of media.files) {
    const suffix = item.mime === 'image/webp' ? 'webp' : item.mime === 'video/mp4' ? 'mp4' : null;
    assert.ok(suffix, `Allowlisted original media type: ${item.mime}`);
    assert.equal(item.path, `public/game/media/${item.sha256}.${suffix}`);
    const bytes = await fs.readFile(`${directory}/media/${item.sha256}.${suffix}`);
    assert.equal(bytes.length, item.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), item.sha256, item.path);
    const url = item.path.slice('public'.length);
    const references = item.distributedReferences ?? item.sourceReferences;
    const reviewedReferences = item.sha256 === 'babb7a7b4cb52ac6c23725a5d7d019ee1b1f8eb46eb91f95753713a878bf1f5a' ? 1 : item.sourceReferences;
    assert.equal(references, reviewedReferences, `Only the reviewed mobile title reference may differ: ${url}`);
    assert.ok(Number.isSafeInteger(references) && references > 0, `Approved media remains referenced: ${url}`);
    assert.equal(player.split(url).length - 1, references, `Reviewed distributed media references: ${url}`);
    assert.ok(manifest.distributed.files.some(file => file.path === item.path && file.bytes === item.bytes && file.sha256 === item.sha256));
  }
  if (original) {
    const source = await fs.readFile(original);
    assert.equal(source.length, manifest.source.index.bytes);
    assert.equal(createHash('sha256').update(source).digest('hex'), media.sourceIndexSha256);
    const found = new Map();
    for (const match of source.toString('utf8').matchAll(/data:((?:image|video)\/[^;,]+);base64,([A-Za-z0-9+/=]+)/g)) {
      const bytes = Buffer.from(match[2], 'base64'), hash = createHash('sha256').update(bytes).digest('hex');
      const entry = found.get(hash) || { bytes, mime: match[1], sourceReferences: 0 }; entry.sourceReferences++; found.set(hash, entry);
    }
    assert.equal(found.size, 38);
    for (const item of media.files) {
      const source = found.get(item.sha256); assert.ok(source, `Original media: ${item.path}`);
      assert.equal(source.mime, item.mime); assert.equal(source.sourceReferences, item.sourceReferences);
      assert.deepEqual(await fs.readFile(`${directory}/media/${item.sha256}.${item.mime === 'image/webp' ? 'webp' : 'mp4'}`), source.bytes, 'Extracted bytes exactly match the approved original package');
    }
  }
  return { uniqueFiles: 38, sourceReferences: media.sourceReferences, references: distributedReferences, mediaBytes: 3050975, playerBytes: Buffer.byteLength(player), originalVerified: !!original };
}
if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file:').href) console.log(JSON.stringify(await verifyGameMedia({ original: process.env.GAME_ORIGINAL_INDEX }), null, 2));

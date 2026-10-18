import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const source = process.argv[2] || 'assets/brand/osey-white-shirt-open-source.png';
const original = await fs.readFile(source);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const metadata = await sharp(original).metadata();
if (metadata.width !== 1584 || metadata.height !== 2816) throw new Error('Unexpected approved portrait dimensions');
await fs.mkdir('assets/brand', { recursive: true });
await fs.mkdir('public/brand/static', { recursive: true });
await fs.writeFile('assets/brand/osey-white-shirt-open-source.png', original);
const outputs = [];
for (const width of [1584, 640, 1086]) {
  const file = width === 1584 ? 'public/brand/osey-white-shirt-open.webp' : `public/brand/static/osey-white-shirt-open-${width}.webp`;
  await sharp(original).resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(file);
  const bytes = await fs.readFile(file);
  const result = await sharp(bytes).metadata();
  outputs.push({ file, width: result.width, height: result.height, bytes: bytes.length, sha256: hash(bytes) });
}
await fs.writeFile('assets/brand/osey-white-shirt-open-provenance.json', JSON.stringify({ source: 'User supplied portrait-grok-white-shirt-open.png', privateOriginal: 'assets/brand/osey-white-shirt-open-source.png', width: metadata.width, height: metadata.height, bytes: original.length, sha256: hash(original), processing: 'Proportional resize and WebP quality 82 only; no crop, retouch, recolor, generation or distortion.', outputs }, null, 2) + '\n');
console.log(JSON.stringify({ sourceSha256: hash(original), outputs }, null, 2));

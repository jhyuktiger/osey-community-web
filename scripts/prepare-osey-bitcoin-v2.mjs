import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const generatedFile = 'assets/brand/osey-academy-bitcoin-v2-generated.png';
const referenceFile = 'assets/brand/osey-academy-guide-gesture-v1-reference.png';
const promptFile = 'assets/brand/osey-academy-bitcoin-v2-prompt.txt';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const generated = await fs.readFile(generatedFile);
const metadata = await sharp(generated).metadata();
assert.equal(metadata.width, 1586);
assert.equal(metadata.height, 992);
const describe = async file => {
  const bytes = await fs.readFile(file), info = await sharp(bytes).metadata();
  return { file, width: info.width, height: info.height, bytes: bytes.length, sha256: hash(bytes) };
};
const outputs = [];
await fs.mkdir('public/brand/static', { recursive: true });
for (const width of [metadata.width, 640, 1086]) {
  const file = width === metadata.width ? 'public/brand/osey-academy-bitcoin-v2.webp' : `public/brand/static/osey-academy-bitcoin-v2-${width}.webp`;
  await sharp(generated).resize({ width, withoutEnlargement: true }).webp({ quality: 88 }).toFile(file);
  const output = await describe(file);
  assert.equal(output.height, Math.round(metadata.height * width / metadata.width));
  outputs.push(output);
}
const prompt = await fs.readFile(promptFile);
const provenance = {
  source: 'User-requested fresh full-scene Bitcoin/OSEY generation after reporting artifacts, 2026-10-30',
  tool: 'Built-in image_gen imagegen; new photorealistic scene from an original identity reference',
  toolOutput: '/Users/jktiger/.codex/generated_images/01a129bf-b0d0-7660-99da-cd1cab92b5e0/exec-498f131f-d2df-40ea-b011-e558dcd2e6ed.png',
  generationMode: 'Entire landscape scene generated in one call. Only the original clean user-supplied black-top portrait was passed as identity/wardrobe reference. No previous gesture, Academy seal or Bitcoin composite was passed as an edit target or inserted as a layer.',
  reference: await describe(referenceFile),
  prompt: { file: promptFile, bytes: prompt.length, sha256: hash(prompt) },
  privateOriginal: generatedFile,
  requestedCanvas: { width: 2048, height: 1280 },
  width: metadata.width, height: metadata.height, bytes: generated.length, sha256: hash(generated),
  processing: 'Accepted full1586x992 output visually reviewed for clean face/glasses, natural shoulder/elbow/wrist/palm and a simple regular coin. After generation: proportional whole-canvas resize and WebP88 encoding only. No crop, overlay, inpainting, face/hand retouch or recolor. No claim of pixel-identical identity or absence of every possible generation artifact.',
  scope: 'Bitcoin Academy hub only in seven languages; existing home and ODYSSEY Academy seal imagery remains unchanged. Earlier v1 image and provenance retained as history.',
  outputs,
};
await fs.writeFile('assets/brand/osey-academy-bitcoin-v2-provenance.json', JSON.stringify(provenance, null, 2) + '\n');
console.log(JSON.stringify({ sha256: provenance.sha256, outputs }, null, 2));

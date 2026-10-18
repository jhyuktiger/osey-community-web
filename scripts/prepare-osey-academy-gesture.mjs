import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

// Re-encode only the approved, already-generated whole canvas. This script never
// calls an image model and never crops, retouches, recolors, or composites pixels.
const generatedFile = 'assets/brand/osey-academy-guide-gesture-v1-generated.png';
const referenceFile = 'assets/brand/osey-academy-guide-gesture-v1-reference.png';
const promptFile = 'assets/brand/osey-academy-guide-gesture-v1-prompt.txt';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const generated = await fs.readFile(generatedFile);
assert.equal(hash(generated), '496cece0e766a041fc79040b86cfcc5899e7210124df732c1212088213f12078', 'Exact approved generated image');
const reference = await fs.readFile(referenceFile);
assert.equal(hash(reference), '919e6f2df4578eaa56397281f05f26b7667689757a2c48b1bc5aaaa95d07a0d2', 'Exact new user-supplied black-top reference');
const prompt = await fs.readFile(promptFile);
const metadata = await sharp(generated).metadata();
assert.equal(metadata.width, 1586);
assert.equal(metadata.height, 992);
const referenceMetadata = await sharp(reference).metadata();
const describe = (file, bytes, meta) => ({ file, width: meta.width, height: meta.height, bytes: bytes.length, sha256: hash(bytes) });
await fs.mkdir('public/brand/static', { recursive: true });
const outputs = [];
for (const width of [metadata.width, 640, 1086]) {
  const file = width === metadata.width ? 'public/brand/osey-academy-guide-gesture-v1.webp' : `public/brand/static/osey-academy-guide-gesture-v1-${width}.webp`;
  await sharp(generated).resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(file);
  const bytes = await fs.readFile(file);
  const result = await sharp(bytes).metadata();
  assert.equal(result.width, width);
  assert.equal(result.height, Math.round(metadata.height * width / metadata.width), 'Proportional whole-canvas resize with integer pixel rounding');
  outputs.push(describe(file, bytes, result));
}
const provenance = {
  source: 'User-requested OSEY Academy gesture based on the new black-top reference',
  tool: 'Built-in image_gen imagegen (identity-preserve reference edit)',
  toolOutput: '/Users/jktiger/.codex/generated_images/01a129bf-b0d0-7660-99da-cd1cab92b5e0/exec-7a5559f7-25cb-497e-8eee-93c1efe05b26.png',
  referenceInput: 'User-supplied 오세이 레퍼런스(그록).png (black-top front reference; not the archived white-shirt portrait)',
  reference: describe(referenceFile, reference, referenceMetadata),
  prompt: { file: promptFile, bytes: prompt.length, sha256: hash(prompt) },
  privateOriginal: generatedFile,
  width: metadata.width,
  height: metadata.height,
  bytes: generated.length,
  sha256: hash(generated),
  processing: 'Whole generated canvas, proportional resize and WebP quality 82 only; integer pixel rounding. No crop, face/hand edit, retouch, recolor, composite, distortion or additional generation.',
  outputs,
};
await fs.writeFile('assets/brand/osey-academy-guide-gesture-v1-provenance.json', JSON.stringify(provenance, null, 2) + '\n');
console.log(JSON.stringify({ sourceSha256: provenance.sha256, referenceSha256: provenance.reference.sha256, outputs }, null, 2));

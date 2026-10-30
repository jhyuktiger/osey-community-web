import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const generatedFile = 'assets/brand/osey-academy-bitcoin-v1-generated.png';
const referenceFile = 'assets/brand/osey-academy-guide-seal-v2-generated.png';
const promptFile = 'assets/brand/osey-academy-bitcoin-v1-prompt.txt';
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
for (const width of [1586, 640, 1086]) {
  const file = width === 1586 ? 'public/brand/osey-academy-bitcoin-v1.webp' : `public/brand/static/osey-academy-bitcoin-v1-${width}.webp`;
  await sharp(generated).resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(file);
  const output = await describe(file);
  assert.equal(output.height, Math.round(992 * width / 1586));
  outputs.push(output);
}
const prompt = await fs.readFile(promptFile);
const provenance = {
  source: 'User-authorized Bitcoin-section-only palm object replacement, 2026-10-30',
  tool: 'Built-in image_gen imagegen, precise-object-edit / identity-preserve',
  toolOutput: '/Users/jktiger/.codex/generated_images/01a129bf-b0d0-7660-99da-cd1cab92b5e0/exec-6f59891e-cd8b-4eb2-97dd-37508ee9a1a8.png',
  reference: await describe(referenceFile),
  prompt: { file: promptFile, bytes: prompt.length, sha256: hash(prompt) },
  privateOriginal: generatedFile,
  width: metadata.width, height: metadata.height, bytes: generated.length, sha256: hash(generated),
  processing: 'Built-in generative replacement of the palm seal by one gold Bitcoin coin, visually reviewed for identity, glasses, pose, framing and background. Whole resulting canvas proportionally resized/WebP82 only; no subsequent crop, retouch or recolor. Generative preservation is not claimed to be pixel-identical. Original Academy source/output bytes remain unchanged.',
  scope: 'Only the Bitcoin Academy hub uses this variant in all seven languages; home and ODYSSEY Academy retain their approved seal image.',
  outputs,
};
await fs.writeFile('assets/brand/osey-academy-bitcoin-v1-provenance.json', JSON.stringify(provenance, null, 2) + '\n');
console.log(JSON.stringify({ sha256: provenance.sha256, outputs }, null, 2));

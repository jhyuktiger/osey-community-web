import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

// Preserve the supplied master; prepare its black-matted pixels for the web.
const source = 'assets/brand/odyssey-white-source.png';
const bytes = await fs.readFile(source);
const sourceHash = createHash('sha256').update(bytes).digest('hex');
assert.equal(sourceHash, '27c062b9d4e154b0f4dfb2eb10ee68b9b267d062d25f17e18fe66ebb49054b88');
const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
let left = info.width, top = info.height, right = -1, bottom = -1;
for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
  const i = (y * info.width + x) * 3;
  if (Math.max(data[i], data[i + 1], data[i + 2]) <= 16) continue;
  left = Math.min(left, x); top = Math.min(top, y);
  right = Math.max(right, x); bottom = Math.max(bottom, y);
}
assert.ok(right >= left && bottom >= top, 'The approved logo contains visible artwork');
const crop = { left, top, width: right - left + 1, height: bottom - top + 1 };
const rgb = await sharp(bytes).extract(crop).removeAlpha().raw().toBuffer();
const rgba = Buffer.alloc(crop.width * crop.height * 4);
let blackCompositeMaxError = 0;
for (let pixel = 0; pixel < crop.width * crop.height; pixel++) {
  const input = pixel * 3, output = pixel * 4;
  const alpha = Math.max(rgb[input], rgb[input + 1], rgb[input + 2]);
  // Discard only near-black matte noise. Unpremultiplication retains lettering
  // and blue artwork: compositing onto black reconstructs foreground within1/255.
  if (alpha <= 8) continue;
  rgba[output + 3] = alpha;
  for (let channel = 0; channel < 3; channel++) {
    rgba[output + channel] = Math.round(rgb[input + channel] * 255 / alpha);
    blackCompositeMaxError = Math.max(blackCompositeMaxError,
      Math.abs(Math.round(rgba[output + channel] * alpha / 255) - rgb[input + channel]));
  }
}
assert.ok(blackCompositeMaxError <= 1);
// Match the existing light logo's296×74canvas and270×56artwork box.
const mark = await sharp(rgba, { raw: { width: crop.width, height: crop.height, channels: 4 } })
  .resize(270, 56, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
await sharp({ create: { width: 296, height: 74, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: mark, left: 15, top: 8 }]).png({ compressionLevel: 9 }).toFile('public/brand/odyssey-white.png');
await fs.writeFile('assets/brand/odyssey-white-provenance.json', JSON.stringify({ source, sourceHash,
  sourceSize: { width: info.width, height: info.height }, crop, output: 'public/brand/odyssey-white.png',
  canvas: { width: 296, height: 74 }, artworkBox: { left: 15, top: 8, width: 270, height: 56 },
  blackCompositeMaxError, method: 'Deterministic black-matte removal, proportional resizing and transparent padding. No generated or redrawn artwork.' }, null, 2) + '\n');
console.log('Prepared approved white ODYSSEY logo with transparent background and matching canvas.');

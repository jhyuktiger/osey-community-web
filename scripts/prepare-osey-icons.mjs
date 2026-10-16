import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const source = 'assets/brand/osey-watermark-source.png';
const bytes = await fs.readFile(source);
const hash = data => createHash('sha256').update(data).digest('hex');
assert.equal(hash(bytes), '69f706021d6a4d381af24781208b2bb322f44674c603d009872e92dbf8ac2b16');
const outputs = [];
for (const [size, file] of [[32, 'public/brand/osey-icon-32-v1.png'], [192, 'public/brand/osey-icon-192-v1.png'], [180, 'public/apple-touch-icon.png']]) {
  const data = await sharp(bytes).resize(size, size, { fit: 'contain' }).png({ compressionLevel: 9 }).toBuffer();
  await fs.writeFile(file, data);
  outputs.push({ file, size, bytes: data.length, sha256: hash(data) });
}

// Standard ICO directory with PNG frames; retain the supplied square artwork.
const sizes = [16, 32, 48];
const frames = await Promise.all(sizes.map(size => sharp(bytes).resize(size, size).ensureAlpha().png({ compressionLevel: 9 }).toBuffer()));
const directory = Buffer.alloc(6 + sizes.length * 16);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
for (const [index, data] of frames.entries()) {
  const entry = 6 + index * 16;
  directory[entry] = sizes[index]; directory[entry + 1] = sizes[index];
  directory.writeUInt16LE(1, entry + 4); directory.writeUInt16LE(32, entry + 6);
  directory.writeUInt32LE(data.length, entry + 8); directory.writeUInt32LE(offset, entry + 12);
  offset += data.length;
}
const ico = Buffer.concat([directory, ...frames]);
await fs.writeFile('public/favicon.ico', ico);
outputs.push({ file: 'public/favicon.ico', sizes, bytes: ico.length, sha256: hash(ico) });
await fs.writeFile('assets/brand/osey-icons-provenance.json', JSON.stringify({ source, sourceHash: hash(bytes), method: 'Proportional downsize of the complete approved square artwork. No crop, recoloring or generated imagery.', outputs }, null, 2) + '\n');
console.log('Prepared OSEY favicon, PNG icons and Apple touch icon from the approved watermark.');

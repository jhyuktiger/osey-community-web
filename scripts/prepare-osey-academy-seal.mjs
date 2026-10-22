import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
const generatedFile='assets/brand/osey-academy-guide-seal-v2-generated.png';
const referenceFile='assets/brand/osey-academy-guide-gesture-v1-generated.png';
const insertFile='assets/brand/odyssey-academy-seal-transparent-source.png';
const alternateFile='assets/brand/odyssey-academy-seal-solid-source.png';
const promptFile='assets/brand/osey-academy-guide-seal-v2-prompt.txt';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const generated=await fs.readFile(generatedFile), meta=await sharp(generated).metadata();
assert.equal(meta.width,1586); assert.equal(meta.height,992);
const describe=async file=>{const bytes=await fs.readFile(file),info=await sharp(bytes).metadata();return{file,width:info.width,height:info.height,bytes:bytes.length,sha256:hash(bytes)};};
const outputs=[];
await fs.mkdir('public/brand/static',{recursive:true});
for(const width of [1586,640,1086]){
 const file=width===1586?'public/brand/osey-academy-guide-seal-v2.webp':`public/brand/static/osey-academy-guide-seal-v2-${width}.webp`;
 await sharp(generated).resize({width,withoutEnlargement:true}).webp({quality:82}).toFile(file);
 const output=await describe(file);assert.equal(output.height,Math.round(992*width/1586));outputs.push(output);
}
const prompt=await fs.readFile(promptFile);
const provenance={source:'User-authorized Academy seal composite above OSEY open palm,2026-10-22',tool:'Built-in image_gen imagegen (compositing / identity-preserve reference edit)',toolOutput:'/Users/jktiger/.codex/generated_images/01a129bf-b0d0-7660-99da-cd1cab92b5e0/exec-b73550c1-f508-482a-8291-8f8ab0fb6637.png',referenceInput:'Approved existing gesture photo + attached ODYSSEY ACADEMY FA-2.png; FA.png retained as alternate source',reference:await describe(referenceFile),insert:await describe(insertFile),alternateInsert:await describe(alternateFile),prompt:{file:promptFile,bytes:prompt.length,sha256:hash(prompt)},privateOriginal:generatedFile,width:meta.width,height:meta.height,bytes:generated.length,sha256:hash(generated),processing:'Built-in generative composite visually reviewed for the same identity, glasses, expression, clothing, hand pose and framing; exact base source retained. Whole resulting canvas only proportionally resized/WebP82 after generation; no further crop, retouch or recolor. This does not assert pixel-identical preservation by the image model.',sealBounds:{x:176,y:253,width:242,height:242},outputs};
await fs.writeFile('assets/brand/osey-academy-guide-seal-v2-provenance.json',JSON.stringify(provenance,null,2)+'\n');
console.log(JSON.stringify({sha256:provenance.sha256,outputs},null,2));

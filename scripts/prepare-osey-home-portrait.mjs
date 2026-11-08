import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

// Approved generated sources are immutable. This script only resizes/re-encodes
// the whole canvas and makes a silent forward/reverse loop; it calls no model.
const imageFile = 'assets/brand/osey-home-academy-v3-generated.png';
const videoFile = 'assets/brand/osey-home-academy-v3-motion-original.mp4';
const referenceFile = 'assets/brand/osey-academy-guide-gesture-v1-reference.png';
const sealFile = 'assets/brand/odyssey-academy-seal-solid-source.png';
const imagePromptFile = 'assets/brand/osey-home-academy-v3-prompt.txt';
const videoPromptFile = 'assets/brand/osey-home-academy-v3-motion-prompt.txt';
const loopFile = 'public/brand/osey-home-academy-v3-loop.mp4';
const gifFile = 'output/imagegen/osey-home-academy-v3-loop.gif';
const qaPrefix = 'output/imagegen/osey-home-academy-v3-loop';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const input = async (file, expected) => {
  const bytes = await fs.readFile(file);
  assert.equal(hash(bytes), expected, `Exact approved source: ${file}`);
  return bytes;
};
const image = await input(imageFile, '76a2573933ca952fbeaef7d0c512eac9f767836b4ef1156f9e7a0a58ac57fb44');
const video = await input(videoFile, 'dc6502d0d8afbe51e57bed40bc2b83da84ffbcff323e4d73b206ee902f432b56');
const reference = await input(referenceFile, '919e6f2df4578eaa56397281f05f26b7667689757a2c48b1bc5aaaa95d07a0d2');
const seal = await input(sealFile, 'f78287c92d541d1417df65737a4cc7c539b505390a238812e4b4da215b6900c8');
const imageMetadata = await sharp(image).metadata();
assert.equal(imageMetadata.width, 1586);
assert.equal(imageMetadata.height, 992);
const describeImage = async (file, bytes) => {
  const meta = await sharp(bytes).metadata();
  return { file, width: meta.width, height: meta.height, bytes: bytes.length, sha256: hash(bytes) };
};
const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024 });
const probe = file => JSON.parse(run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]));
const originalProbe = probe(videoFile);
const mainVideo = originalProbe.streams.find(stream => stream.codec_type === 'video' && !stream.disposition?.attached_pic);
assert.equal(mainVideo.index, 0);
assert.equal(mainVideo.width, 1200);
assert.equal(mainVideo.height, 752);
assert.equal(mainVideo.avg_frame_rate, '24/1');
assert.equal(Number(mainVideo.nb_frames), 121);
const describeVideo = async (file, data = probe(file)) => {
  const bytes = await fs.readFile(file);
  const main = data.streams.find(stream => stream.codec_type === 'video' && !stream.disposition?.attached_pic);
  return { file, width: main.width, height: main.height, fps: main.avg_frame_rate, frames: Number(main.nb_frames), duration: Number(main.duration || data.format.duration), durationSeconds: Number(main.duration || data.format.duration), codec: main.codec_name, pixelFormat: main.pix_fmt, audioStreams: data.streams.filter(stream => stream.codec_type === 'audio').length, streamCount: data.streams.length, bytes: bytes.length, sha256: hash(bytes) };
};
const describePrompt = async file => {
  const bytes = await fs.readFile(file);
  return { file, bytes: bytes.length, sha256: hash(bytes), text: bytes.toString('utf8').trimEnd() };
};
await fs.mkdir('public/brand/static', { recursive: true });
await fs.mkdir('output/imagegen', { recursive: true });
const webpOutputs = [];
for (const width of [imageMetadata.width, 640, 1086]) {
  const file = width === imageMetadata.width ? 'public/brand/osey-home-academy-v3.webp' : `public/brand/static/osey-home-academy-v3-${width}.webp`;
  await sharp(image).resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(file);
  const item = await describeImage(file, await fs.readFile(file));
  assert.equal(item.width, width);
  assert.equal(item.height, Math.round(imageMetadata.height * width / imageMetadata.width));
  webpOutputs.push(item);
}
// Forward frames 0..120 + reverse frames 119..1. Omitting duplicated turn/end
// frames gives a 240-frame / 10-second cycle with continuous endpoint motion.
const loopFilter = '[0:v:0]scale=1088:-2:flags=lanczos,setsar=1,split=2[f][r];[f]setpts=PTS-STARTPTS[fwd];[r]reverse,trim=start_frame=1:end_frame=120,setpts=PTS-STARTPTS[rev];[fwd][rev]concat=n=2:v=1:a=0,format=yuv420p[v]';
const loopArgs = ['-y', '-hide_banner', '-loglevel', 'error', '-i', videoFile, '-filter_complex', loopFilter, '-map', '[v]', '-an', '-sn', '-dn', '-map_metadata', '-1', '-map_chapters', '-1', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-r', '24', '-movflags', '+faststart', '-fflags', '+bitexact', '-flags:v', '+bitexact', '-metadata', 'encoder=', '-metadata:s:v', 'encoder=', loopFile];
run('ffmpeg', loopArgs);
const loop = await describeVideo(loopFile);
assert.equal(loop.width, 1088);
assert.equal(loop.height, 682);
assert.equal(loop.fps, '24/1');
assert.equal(loop.frames, 240);
assert.equal(loop.durationSeconds, 10);
assert.equal(loop.codec, 'h264');
assert.equal(loop.pixelFormat, 'yuv420p');
assert.equal(loop.audioStreams, 0);
assert.equal(loop.streamCount, 1, 'Only the main video; no audio or cover image');
const loopProbe = probe(loopFile);
assert.equal(loopProbe.format.tags?.encoder, undefined, 'Source/encoder metadata stripped');
const gifFilter = '[0:v:0]fps=12,scale=640:-1:flags=lanczos,split[g][p];[p]palettegen=max_colors=256:stats_mode=diff[palette];[g][palette]paletteuse=dither=sierra2_4a:diff_mode=rectangle[v]';
run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', loopFile, '-filter_complex', gifFilter, '-map', '[v]', '-an', '-sn', '-dn', '-map_metadata', '-1', '-loop', '0', gifFile]);
const gif = await describeVideo(gifFile);
gif.averageFramesPerSecond = gif.frames / gif.duration;
gif.frameTimingNote = 'Generated at 12fps: 120 frames over 10 seconds. GIF centisecond delays alternate; ffprobe reports nominal avg_frame_rate 25/2.';
// Private QA sheets and endpoint images do not become homepage payloads.
run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', loopFile, '-vf', 'select=eq(n\\,0)+eq(n\\,30)+eq(n\\,60)+eq(n\\,90)+eq(n\\,120)+eq(n\\,150)+eq(n\\,180)+eq(n\\,210)+eq(n\\,239),scale=480:-2,tile=3x3', '-frames:v', '1', `${qaPrefix}-contact-sheet.jpg`]);
for (const [name, frame] of [['first', 0], ['last', 239]]) {
  run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', loopFile, '-vf', `select=eq(n\\,${frame})`, '-frames:v', '1', `${qaPrefix}-${name}.png`]);
}
const qaImages = [];
for (const name of ['contact-sheet.jpg', 'first.png', 'last.png']) {
  const file = `${qaPrefix}-${name}`;
  qaImages.push(await describeImage(file, await fs.readFile(file)));
}
// Recheck originals after all processing; this script must never mutate inputs.
assert.equal(hash(await fs.readFile(imageFile)), hash(image));
assert.equal(hash(await fs.readFile(videoFile)), hash(video));
assert.equal(hash(await fs.readFile(referenceFile)), hash(reference));
assert.equal(hash(await fs.readFile(sealFile)), hash(seal));
const provenance = {
  version: 1,
  asset: 'OSEY homepage Academy portrait v3',
  privateOriginal: imageFile,
  width: imageMetadata.width, height: imageMetadata.height, bytes: image.length, sha256: hash(image),
  tool: 'Built-in ChatGPT image_gen.imagegen; exact underlying model version not exposed',
  toolOutput: '/Users/jktiger/.codex/generated_images/01a129bf-b0d0-7660-99da-cd1cab92b5e0/exec-cf9dced2-d34e-4287-8b61-c523c3396e41.png',
  reference: await describeImage(referenceFile, reference),
  insert: await describeImage(sealFile, seal),
  prompt: await describePrompt(imagePromptFile),
  outputs: webpOutputs,
  motion: {
    model: 'Grok Imagine Video 1.5 Lite', modelId: 'grok_video_v15_lite',
    jobId: 'd8cda04f-e128-4ef4-8733-1f2962e6fc02', credits: 5,
    original: await describeVideo(videoFile, originalProbe),
    prompt: await describePrompt(videoPromptFile),
    output: loop, gif,
  },
  nativeImageGeneration: {
    tool: 'Built-in ChatGPT image_gen.imagegen',
    underlyingModelVersion: null,
    modelVersionNote: 'The native tool does not expose its exact underlying model version; no native 2.6 model claim is made.',
    toolOutput: '/Users/jktiger/.codex/generated_images/01a129bf-b0d0-7660-99da-cd1cab92b5e0/exec-cf9dced2-d34e-4287-8b61-c523c3396e41.png',
    output: await describeImage(imageFile, image),
    identityReference: await describeImage(referenceFile, reference),
    exactSealReference: await describeImage(sealFile, seal),
    prompt: await describePrompt(imagePromptFile),
  },
  motionGeneration: {
    provider: 'Higgsfield', model: 'Grok Imagine Video 1.5 Lite', modelId: 'grok_video_v15_lite',
    jobId: 'd8cda04f-e128-4ef4-8733-1f2962e6fc02', creditCost: 5,
    input: await describeImage(imageFile, image), output: await describeVideo(videoFile, originalProbe),
    prompt: await describePrompt(videoPromptFile),
    originalAudioNote: 'The provider original contains one audio stream and an attached cover image; both are excluded from the public loop.',
  },
  processing: {
    scope: 'Derivative format/loop processing only. Whole canvas preserved, with proportional resize and integer pixel rounding. No crop, face/hand/seal retouch, recolor, composite, distortion, or additional generation.',
    image: { library: 'Sharp', format: 'WebP', quality: 82, widths: [1586, 640, 1086] },
    video: { tool: run('ffmpeg', ['-version']).split('\n')[0], filter: loopFilter, codec: 'libx264', preset: 'slow', crf: 24, pixelFormat: 'yuv420p', maxWidth: 1088, audio: 'removed; main video stream only', metadata: 'source metadata, chapters, cover image, and encoder tags removed; required MP4 structural tags remain', faststart: true, looping: 'Forward 0..120, reverse 119..1, 24fps; 240 frames / 10 seconds. Duplicate turn/end frames omitted.' },
    gif: { role: 'Separate downloadable private artifact; not public homepage payload', width: 640, fps: 12, maxColors: 256, filter: gifFilter, infiniteLoop: true },
  },
  privateQaImages: qaImages,
  checks: { approvedInputHashesUnchanged: true, proportionalWholeCanvasWebp: true, publicLoopHasOneVideoStreamAndNoAudio: true, publicLoopSourceMetadataRemoved: true, publicLoopInitialSuggestedSizeTargetBytes: 600 * 1024, publicLoopMeetsInitialSuggestedSizeTarget: loop.bytes <= 600 * 1024, publicLoopAcceptedSizeLimitBytes: 1024 * 1024, publicLoopWithinAcceptedSizeLimit: loop.bytes <= 1024 * 1024, acceptedQualityDecision: 'Retained the accepted 843405-byte CRF24 loop below 1MiB; no additional quality variants.' },
};
await fs.writeFile('assets/brand/osey-home-academy-v3-provenance.json', JSON.stringify(provenance, null, 2) + '\n');
console.log(JSON.stringify({ images: provenance.outputs, motion: provenance.motion }, null, 2));

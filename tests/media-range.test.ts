import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../worker/index.ts';
import { approvedMediaBytes } from '../worker/media-range.ts';

const path = '/media/range-fixture.mp4';
function fixture(options: { headers?: Record<string, string>; omit?: string[]; status?: number; path?: string; method?: string; requestHeaders?: Record<string, string> } = {}) {
  const data = Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  let pulls = 0;
  let cancelled = false;
  let forwarded: Request | undefined;
  let upstreamBody: ReadableStream<Uint8Array> | null = null;
  const headers = new Headers({ 'Content-Type': 'video/mp4', 'Content-Length': '12', ETag: '"version-one"', 'Cache-Control': 'public, max-age=0, must-revalidate', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', ...options.headers });
  for (const name of options.omit ?? []) headers.delete(name);
  const env = {
    ASSETS: { async fetch(request: Request) {
      forwarded = request;
      let offset = 0;
      const noBody = request.method === 'HEAD' || options.status === 304;
      const body = noBody ? null : new ReadableStream<Uint8Array>({
        pull(controller) { pulls++; if (offset >= data.length) { controller.close(); return; } controller.enqueue(data.subarray(offset, offset += 3)); },
        cancel() { cancelled = true; },
      }, { highWaterMark: 0 });
      upstreamBody = body;
      return new Response(body, { status: options.status ?? 200, headers });
    } },
    PRESENCE: { idFromName(): never { throw new Error('Media must never use presence storage'); }, get(): never { throw new Error('Media must never use presence storage'); } },
  };
  return {
    send: (range?: string, extra: Record<string, string> = {}) => worker.fetch(new Request(`https://osey.app${options.path ?? path}`, { method: options.method ?? 'GET', headers: { ...options.requestHeaders, ...(range === undefined ? {} : { Range: range }), ...extra } }), env),
    forwarded: () => forwarded!, pulls: () => pulls, cancelled: () => cancelled,
    upstreamBody: () => upstreamBody,
  };
}
const bytes = async (response: Response) => [...new Uint8Array(await response.arrayBuffer())];

test('a full-file byte range preserves the native asset body without re-slicing or canceling its end', async () => {
  for (const range of ['bytes=0-', 'bytes=0-11', 'bytes=-12', 'bytes=0-999']) {
    const f = fixture();
    const response = await f.send(range);
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('Content-Range'), 'bytes 0-11/12');
    assert.equal(response.headers.get('Content-Length'), '12');
    assert.equal(response.body, f.upstreamBody(), 'A complete representation keeps the original known-length body');
    assert.equal(f.pulls(), 0);
    assert.deepEqual(await bytes(response), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    assert.equal(f.cancelled(), false);
  }
});

test('MP4 range response contains only the requested bytes across upstream chunk boundaries', async () => {
  const f = fixture();
  const response = await f.send('bytes=2-7');
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('Content-Range'), 'bytes 2-7/12');
  assert.equal(response.headers.get('Content-Length'), '6');
  assert.equal(response.headers.get('Accept-Ranges'), 'bytes');
  assert.equal(response.headers.get('ETag'), '"version-one"');
  assert.equal(response.headers.get('Cache-Control'), 'public, max-age=0, must-revalidate');
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.deepEqual(await bytes(response), [2, 3, 4, 5, 6, 7]);
  assert.equal(f.pulls(), 3);
  assert.equal(f.cancelled(), true);
  assert.equal(f.forwarded().headers.get('Range'), null);
  assert.equal(f.forwarded().headers.get('Accept-Encoding'), 'identity');
});

test('range slicing supports the final byte, open ends, suffixes and clamped large ends', async () => {
  for (const [range, contentRange, expected] of [
    ['bytes=11-11', 'bytes 11-11/12', [11]],
    ['bytes=9-', 'bytes 9-11/12', [9, 10, 11]],
    ['bytes=-3', 'bytes 9-11/12', [9, 10, 11]],
    ['bytes=10-999999999999999999999999', 'bytes 10-11/12', [10, 11]],
    ['bytes=-999999999999999999999999', 'bytes 0-11/12', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
  ] as const) {
    const response = await fixture().send(range);
    assert.equal(response.status, 206, range);
    assert.equal(response.headers.get('Content-Range'), contentRange);
    assert.equal(Number(response.headers.get('Content-Length')), expected.length);
    assert.deepEqual(await bytes(response), expected);
  }
});

test('valid unsatisfiable ranges return an empty 416 and cancel the unneeded body', async () => {
  for (const range of ['bytes=12-', 'bytes=999999999999999999999999-', 'bytes=-0']) {
    const f = fixture();
    const response = await f.send(range);
    assert.equal(response.status, 416, range);
    assert.equal(response.headers.get('Content-Range'), 'bytes */12');
    assert.equal(response.headers.get('Content-Length'), '0');
    assert.deepEqual(await bytes(response), []);
    assert.equal(f.pulls(), 0);
    assert.equal(f.cancelled(), true);
  }
});

test('malformed, unknown-unit and multiple ranges are honestly ignored as full 200 responses', async () => {
  for (const range of ['bytes=6-2', 'bytes=-', 'bytes=nope', 'items=0-1', 'bytes=0-1,4-5', 'bytes= 0-1', `bytes=${'1'.repeat(300)}-`]) {
    const response = await fixture().send(range);
    assert.equal(response.status, 200, range);
    assert.equal(response.headers.get('Content-Range'), null);
    assert.deepEqual(await bytes(response), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  }
});

test('ordinary GET and HEAD preserve full representation semantics and HEAD ignores Range', async () => {
  const full = await fixture().send();
  assert.equal(full.status, 200);
  assert.equal(full.headers.get('Content-Length'), '12');
  assert.equal(full.headers.get('Content-Range'), null);
  assert.equal(full.headers.get('Accept-Ranges'), 'bytes');
  assert.deepEqual(await bytes(full), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const f = fixture({ method: 'HEAD' });
  const head = await f.send('bytes=2-7');
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('Content-Length'), '12');
  assert.equal(head.headers.get('Content-Range'), null);
  assert.equal(f.forwarded().headers.get('Range'), null);
  assert.deepEqual(await bytes(head), []);
});

test('If-Range only permits a matching strong ETag and never guesses a modification date', async () => {
  const accepted = await fixture().send('bytes=0-1', { 'If-Range': '"version-one"' });
  assert.equal(accepted.status, 206);
  assert.deepEqual(await bytes(accepted), [0, 1]);
  for (const value of ['"version-two"', 'W/"version-one"', 'Sun, 01 Nov 2026 01:00:00 GMT', 'invalid']) {
    const f = fixture();
    const response = await f.send('bytes=0-1', { 'If-Range': value });
    assert.equal(response.status, 200, value);
    assert.equal(response.headers.get('Content-Range'), null);
    assert.equal(f.forwarded().headers.get('If-Range'), null);
    assert.deepEqual(await bytes(response), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  }
  for (const options of [{ headers: { ETag: 'W/"version-one"' } }, { omit: ['ETag'] }]) {
    const response = await fixture(options).send('bytes=0-1', { 'If-Range': '"version-one"' });
    assert.equal(response.status, 200);
    await response.body?.cancel();
  }
});

test('conditional statuses and cache validators pass through without creating a partial response', async () => {
  const f = fixture({ status: 304 });
  const response = await f.send('bytes=0-1', { 'If-None-Match': '"version-one"', 'If-Modified-Since': 'Sun, 01 Nov 2026 01:00:00 GMT' });
  assert.equal(response.status, 304);
  assert.equal(f.forwarded().headers.get('If-None-Match'), '"version-one"');
  assert.equal(f.forwarded().headers.get('If-Modified-Since'), 'Sun, 01 Nov 2026 01:00:00 GMT');
  assert.equal(response.headers.get('Content-Range'), null);
  assert.deepEqual(await bytes(response), []);
});

test('unknown lengths, oversized or encoded representations, other types and failures remain intact', async () => {
  const representations: Parameters<typeof fixture>[0][] = [
    { omit: ['Content-Length'] }, { headers: { 'Content-Length': 'unknown' } },
    { headers: { 'Content-Length': '26214401' } }, { headers: { 'Content-Encoding': 'gzip' } },
    { headers: { 'Content-Type': 'text/html' } }, { status: 404 }, { status: 206 },
  ];
  for (const options of representations) {
    const f = fixture(options);
    const response = await f.send('bytes=0-1');
    assert.equal(response.status, options?.status ?? 200);
    assert.equal(response.headers.get('Content-Range'), null);
    assert.equal(response.headers.get('Accept-Ranges'), null);
    assert.deepEqual(await bytes(response), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  }
});

test('Chinese media keeps its exact case while unrelated and encoded paths bypass media handling', async () => {
  const chinese = await fixture({ path: '/media/usage-source-check-zh-CN-v2.mp4', omit: ['Content-Length'] }).send('bytes=0-1');
  assert.equal(chinese.status, 206);
  assert.deepEqual(await bytes(chinese), [0, 1]);
  for (const path of ['/media/poster.webp', '/media/nested/video.mp4', '/media/video%2Emp4', '/media/video%2fother.mp4', '/en']) {
    const f = fixture({ path });
    const response = await f.send('bytes=0-1');
    assert.equal(response.status, 200, path);
    assert.equal(f.forwarded().headers.get('Range'), 'bytes=0-1');
    assert.equal(response.headers.get('Accept-Ranges'), null);
    await response.body?.cancel();
  }
});

test('consumer cancellation propagates upstream without reading the rest of a media asset', async () => {
  const f = fixture();
  const response = await f.send('bytes=3-11');
  assert.equal(f.pulls(), 0);
  const reader = response.body!.getReader();
  assert.deepEqual([...(await reader.read()).value!], [3, 4, 5]);
  assert.equal(f.pulls(), 2);
  await reader.cancel('viewer closed video');
  assert.equal(f.cancelled(), true);
  assert.equal(f.pulls(), 2);
});

test('known approved MP4s use verified manifest lengths when ASSETS omits Content-Length', async () => {
  const sources = JSON.parse(fs.readFileSync(new URL('../assets/video/site-help-videos.json', import.meta.url), 'utf8')) as { videos: { publicFile: string; bytes: number }[] };
  assert.deepEqual(Object.keys(approvedMediaBytes).sort(), sources.videos.map(video => video.publicFile).sort(), 'Only the exact approved media paths can supply a missing length');
  for (const video of sources.videos) {
    assert.equal(fs.statSync(new URL(`../public${video.publicFile}`, import.meta.url)).size, video.bytes);
    const response = await fixture({ path: video.publicFile, omit: ['Content-Length'] }).send('bytes=2-7');
    assert.equal(response.status, 206, video.publicFile);
    assert.equal(response.headers.get('Content-Range'), `bytes 2-7/${video.bytes}`);
    assert.deepEqual(await bytes(response), [2, 3, 4, 5, 6, 7]);
    const head = await fixture({ path: video.publicFile, omit: ['Content-Length'], method: 'HEAD' }).send('bytes=2-7');
    assert.equal(head.status, 200);
    assert.equal(head.headers.get('Content-Length'), String(video.bytes));
    assert.deepEqual(await bytes(head), []);
  }
});

test('an explicit length disagreeing with approved media metadata is never sliced', async () => {
  const response = await fixture({ path: '/media/usage-source-check-en-v2.mp4' }).send('bytes=0-1');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Range'), null);
  assert.equal(response.headers.get('Accept-Ranges'), null);
  assert.deepEqual(await bytes(response), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

interface AssetBinding {
  fetch(request: Request): Promise<Response>;
}

// The existing Static Assets file limit also bounds work when skipping a prefix.
const MAX_ASSET_BYTES = 25 * 1024 * 1024;
// ASSETS omits Content-Length inside the Worker (including on HEAD). These
// lengths match assets/video/site-help-videos.json; tests verify the approved
// source bytes, and static-export verification checks deployed asset hashes.
// This fallback requires code and ASSETS from the same reviewed deployment.
export const approvedMediaBytes: Readonly<Record<string, number>> = {
  '/media/site-walkthrough-v1.mp4': 1005705,
  '/media/wallet-safety-v1.mp4': 871519,
  '/media/usage-source-check-ko-v1.mp4': 4039279,
  '/media/usage-term-help-ko-v1.mp4': 3173501,
  '/media/usage-node-comparison-ko-v1.mp4': 4166567,
  '/media/usage-staking-period-ko-v1.mp4': 3658083,
  '/media/usage-academy-learning-ko-v1.mp4': 3791612,
  '/media/usage-search-inquiry-ko-v1.mp4': 3846152,
  '/media/usage-language-device-ko-v1.mp4': 2792830,
  '/media/usage-source-check-ko-v2.mp4': 5170264,
  '/media/usage-source-check-en-v2.mp4': 5348668,
  '/media/usage-source-check-zh-CN-v2.mp4': 5507264,
  '/media/usage-source-check-ja-v2.mp4': 5769004,
  '/media/usage-source-check-es-v2.mp4': 5610894,
  '/media/usage-source-check-id-v2.mp4': 5486568,
  '/media/usage-source-check-vi-v2.mp4': 5025761,
  '/media/usage-node-comparison-ko-v2.mp4': 6090902,
  '/media/usage-node-comparison-en-v2.mp4': 6426455,
  '/media/usage-node-comparison-zh-CN-v2.mp4': 6693259,
  '/media/usage-node-comparison-ja-v3.mp4': 7712757,
  '/media/usage-node-comparison-es-v2.mp4': 7128100,
  '/media/usage-node-comparison-id-v2.mp4': 7298785,
  '/media/usage-node-comparison-vi-v2.mp4': 6696811,
  '/media/usage-term-help-ko-v2.mp4': 4510757,
  '/media/usage-term-help-en-v2.mp4': 4739366,
  '/media/usage-term-help-zh-CN-v2.mp4': 4374367,
  '/media/usage-term-help-ja-v2.mp4': 4933783,
  '/media/usage-term-help-es-v2.mp4': 4669389,
  '/media/usage-term-help-id-v2.mp4': 4538765,
  '/media/usage-term-help-vi-v2.mp4': 4360577,
  '/media/usage-staking-period-ko-v2.mp4': 4829599,
  '/media/usage-staking-period-en-v2.mp4': 5962996,
  '/media/usage-staking-period-zh-CN-v2.mp4': 4827218,
  '/media/usage-staking-period-ja-v2.mp4': 5880179,
  '/media/usage-staking-period-es-v2.mp4': 6030947,
  '/media/usage-staking-period-id-v2.mp4': 6016064,
  '/media/usage-staking-period-vi-v2.mp4': 5796872,
  '/media/usage-academy-learning-ko-v2.mp4': 5043927,
  '/media/usage-academy-learning-en-v2.mp4': 5495116,
  '/media/usage-academy-learning-zh-CN-v2.mp4': 5193548,
  '/media/usage-academy-learning-ja-v2.mp4': 5489384,
  '/media/usage-academy-learning-es-v2.mp4': 5593671,
  '/media/usage-academy-learning-id-v2.mp4': 5765569,
  '/media/usage-academy-learning-vi-v2.mp4': 5603169,
  '/media/usage-search-inquiry-ko-v2.mp4': 5104377,
  '/media/usage-search-inquiry-en-v2.mp4': 5496186,
  '/media/usage-search-inquiry-zh-CN-v2.mp4': 5335145,
  '/media/usage-search-inquiry-ja-v2.mp4': 6315495,
  '/media/usage-search-inquiry-es-v2.mp4': 6143507,
  '/media/usage-search-inquiry-id-v2.mp4': 6143380,
  '/media/usage-search-inquiry-vi-v2.mp4': 5312306,
  '/media/usage-language-device-ko-v2.mp4': 3606824,
  '/media/usage-language-device-en-v2.mp4': 3782207,
  '/media/usage-language-device-zh-CN-v2.mp4': 3661570,
  '/media/usage-language-device-ja-v2.mp4': 4009085,
  '/media/usage-language-device-es-v2.mp4': 3754920,
  '/media/usage-language-device-id-v2.mp4': 3836637,
  '/media/usage-language-device-vi-v2.mp4': 3897174,
};
type ByteRange = { start: number; end: number } | 'unsatisfiable' | null;

function singleRange(value: string, length: number): ByteRange {
  // Ignore unsupported/malformed ranges, including multipart requests. Numbers
  // larger than the bounded representation can safely be compared/clamped.
  if (value.length > 256) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value.trim());
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) {
    const suffix = Number(match[2]);
    return suffix === 0 || length === 0 ? 'unsatisfiable' : { start: Math.max(0, length - suffix), end: length - 1 };
  }
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : length - 1;
  if (match[2] && end < start) return null;
  if (start >= length) return 'unsatisfiable';
  return { start, end: Math.min(end, length - 1) };
}

function rangeStream(body: ReadableStream<Uint8Array>, start: number, end: number): ReadableStream<Uint8Array> {
  const reader = body.getReader();
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) throw new Error('Static media ended before its declared byte range');
          const chunkStart = offset;
          offset += value.byteLength;
          if (offset <= start) continue;
          controller.enqueue(value.subarray(Math.max(0, start - chunkStart), Math.min(value.byteLength, end + 1 - chunkStart)));
          if (offset > end) {
            controller.close();
            await reader.cancel();
          }
          return;
        }
      } catch (error) {
        controller.error(error);
        await reader.cancel(error).catch(() => {});
      }
    },
    cancel(reason) { return reader.cancel(reason); },
  }, { highWaterMark: 0 });
}

function withKnownLength(body: ReadableStream<Uint8Array>, length: number): ReadableStream<Uint8Array> {
  // Workers ignores manually supplied Content-Length on arbitrary streams.
  // Its native FixedLengthStream enforces the size without buffering the file.
  // Standard Fetch runtimes retain the explicit response header directly.
  const FixedLength = (globalThis as typeof globalThis & {
    FixedLengthStream?: new (length: number) => { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array> };
  }).FixedLengthStream;
  return FixedLength ? body.pipeThrough(new FixedLength(length)) : body;
}

/** Only local, direct MP4 assets participate; every other request is untouched. */
export async function fetchMediaAsset(request: Request, assets: AssetBinding): Promise<Response> {
  const pathname = new URL(request.url).pathname;
  if (!/^\/media\/[A-Za-z0-9_-]+\.mp4$/.test(pathname) || !['GET', 'HEAD'].includes(request.method)) {
    return assets.fetch(request);
  }
  const headers = new Headers(request.headers);
  headers.delete('Range');
  headers.delete('If-Range');
  headers.set('Accept-Encoding', 'identity');
  // ASSETS has no network-origin input. Keep all other cache preconditions.
  const response = await assets.fetch(new Request(request, { headers }));
  const lengthValue = response.headers.get('Content-Length');
  const approvedLength = approvedMediaBytes[pathname];
  const length = lengthValue === null ? approvedLength : /^\d+$/.test(lengthValue) ? Number(lengthValue) : NaN;
  if (response.status !== 200 || response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'video/mp4'
    || response.headers.has('Content-Encoding') || !Number.isSafeInteger(length) || length < 0 || length > MAX_ASSET_BYTES
    || (approvedLength !== undefined && length !== approvedLength)) {
    return response;
  }
  const resultHeaders = new Headers(response.headers);
  resultHeaders.set('Content-Length', String(length));
  resultHeaders.set('Accept-Ranges', 'bytes');
  const rangeValue = request.headers.get('Range');
  const ifRange = request.headers.get('If-Range');
  const etag = response.headers.get('ETag');
  // Static Assets supplies an ETag, but no strong Last-Modified date. A date or
  // weak/changed ETag therefore gets the complete current representation.
  const matchesValidator = !ifRange || (etag !== null && /^"[\x21\x23-\x7e\x80-\xff]*"$/.test(etag) && ifRange === etag);
  const range = request.method === 'GET' && rangeValue && matchesValidator ? singleRange(rangeValue, length) : null;
  if (range === 'unsatisfiable') {
    await response.body?.cancel();
    resultHeaders.set('Content-Range', `bytes */${length}`);
    resultHeaders.set('Content-Length', '0');
    return new Response(null, { status: 416, headers: resultHeaders });
  }
  if (range && response.body) {
    resultHeaders.set('Content-Range', `bytes ${range.start}-${range.end}/${length}`);
    resultHeaders.set('Content-Length', String(range.end - range.start + 1));
    // Browsers commonly ask for the entire representation as a byte range.
    // Preserve ASSETS' native length/stream instead of copying every chunk
    // through JavaScript and canceling the source at its own end.
    if (range.start === 0 && range.end === length - 1) {
      return new Response(response.body, { status: 206, headers: resultHeaders });
    }
    return new Response(withKnownLength(rangeStream(response.body, range.start, range.end), range.end - range.start + 1), { status: 206, headers: resultHeaders });
  }
  if (request.method === 'HEAD') await response.body?.cancel();
  return new Response(request.method === 'HEAD' ? null : response.body, { status: 200, headers: resultHeaders });
}

# Video language, seeking and beginner entry

Date: 2026-11-01. Baseline: `fe2f8ec04d2c31a0995fb15c2906eec5a0161d29`.

## Approved changes

- Help-video previous/next buttons and Academy first/recent/latest shortcuts show the target recording's actual audio language before activation. Interface language and recording language remain independent; Korean fallback is disclosed.
- Native MP4 byte-range delivery uses the existing Worker and ASSETS binding. Video files, URLs, posters and native controls are unchanged.
- Section 2 of `reading-sources` links directly to `/academy/01?learning=overview#lesson-summary`, with the existing translated label and styles. The beginner sequence remains 01→02→05.
- An additional narrow-screen text-enlargement check exposed pre-existing wrapping limits in Home's Academy topline, two headings and footer links. Small wrapping rules preserve ordinary layout while allowing enlarged text to fit.

## Binary delivery and operating limits

The genuine Wrangler preview originally returned the full 5,348,668-byte file with status 200 for a 20-byte Range request. Native Chrome exposed `seekable=[0,0]` and setting `currentTime=6` returned to zero. The corrected preview returns the exact requested bytes with 206, Content-Range and Content-Length; native Chrome retains the requested position and resumes decoded playback.

Only `/media/*.mp4` joins the two existing Worker-first API routes. Other static assets still bypass the Worker. The handler accepts direct local MP4 names and GET/HEAD only, validates the representation and bounded length, streams without accumulating the complete file, and cancels upstream at the requested end or client cancellation. The native FixedLengthStream enforces each partial response's outgoing length. Conditional 304 responses, strong ETag If-Range, HEAD, suffix/open ranges and 416 are covered; malformed/multipart requests fall back to complete 200 responses.

ASSETS omits Content-Length inside the Worker. The 16 approved paths therefore use a small exact byte-length map in `worker/media-range.ts` only when that header is absent. Tests require its exact path/size parity with `assets/video/site-help-videos.json` and public files. The existing export verifier checks the approved original SHA-256 in both public and exported assets. **Keep Worker code and ASSETS in the same reviewed atomic release.** When replacing or adding media, update and verify the existing manifest and length map together; run `npm run build:release` before publication.

MP4 requests share the existing Workers Free allowance of 100,000 requests per day with API requests; Worker-first requests can return 429 when that allowance is exhausted. This change adds no paid plan, binding, storage product, token, dependency or billing setting, and does not provide unlimited video requests. See Cloudflare's [asset billing limits](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [platform limits](https://developers.cloudflare.com/workers/platform/limits/) and [FixedLengthStream guidance](https://developers.cloudflare.com/workers/runtime-apis/response/).

## Preservation and review

Approved photos, original media, brand assets, dependency files, source data, seven dictionaries and shared i18n/learning code are unchanged from the baseline. November 8 policy wording and both original notice sources remain intact. Native flow checks also verify independent reading/bookmark/recent-video stores, filtered guide return URLs and summary focus.

Independent Codex source review found no important defect. External wording MCP and Claude Code review remain paused as requested. Temporary browser contexts use DNT/GPC and block API/telemetry, external requests and writes.

## Verification evidence

Detailed private evidence is under `test-results/video-flow-2026-11-01/` and `test-results/media-range-2026-11-01/`. The exact commit, Cloudflare Ready/100% version and public verification receipt are saved there after publication; this document does not claim a future deployment has already happened.

- Full release: content checks, 620 passing tests, typecheck, seven-language source coverage, portrait/media hashes and 3,184 exported public files.
- Actual Wrangler protocol matrix: all 16 complete original SHA-256 matches, 80 exact partial-byte probes, HEAD/full length, 416, malformed/multiple ranges, validators/304, missing MP4 and unchanged WebP bypass.
- Native installed Chrome 156 and Playwright WebKit: actual playback, forward/backward seek and decoded progression across seven recordings; no media-response mocks.
- Combined native UI acceptance: 36 passing functional/layout cases (28 locale/width/engine combinations, four short screens, two actual header-language flows and two text-enlargement cases). This is a combined campaign on the unchanged final build, not a single clean initial invocation. Initial fixture failures and raw WebKit cancellation messages are retained; bounded retries wait for the actual React handler/client return URL and settle Academy prefetch before replacing the document. The affected cases then pass without runtime errors. See `qa/local-combined-receipt.json` for the case-by-case evidence and limitations.

Browser viewport and text-enlargement fixtures are not physical-device, native-speaker or recruited-beginner research. The 200% text stress fixture doubles measured text sizes and line heights; it is not a claim about every operating-system text-scaling or browser-zoom mode.

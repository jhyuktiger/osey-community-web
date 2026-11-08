# Home Academy portrait and motion verification

Baseline:468aad4,2026-11-08. User requested a fresh home portrait based on the OSEY profile, then chose actual blink/breathing motion using Higgsfield Grok Lite. Existing search/learning improvements were audited separately and are recommendations only.

## Assets and scope

Built-in `image_gen` created a fresh whole scene from the original black-top identity reference and supplied Academy seal. Its exact prompt is `assets/brand/osey-home-academy-v3-prompt.txt`; no hidden model-version claim is made. The native master SHA256 is `76a2573933ca952fbeaef7d0c512eac9f767836b4ef1156f9e7a0a58ac57fb44`.

Higgsfield catalog model `grok_video_v15_lite`,5s,720p,count1 was quoted at5 credits. Completed job `d8cda04f-e128-4ef4-8733-1f2962e6fc02` supplied the actual blink/breathing clip. Only one paid-generation submission was made. No source/identity asset or prior Academy/Bitcoin image was overwritten. All source/output hashes, exact prompts and provenance are in `assets/brand/osey-home-academy-v3-provenance.json`.

The home variant alone uses the new full/640/1086px WebPs. The640px still is16,518B. Website motion is an843,405B silent H.264/yuv420p1088×682,24fps,240-frame10s forward/reverse loop with faststart. Its SHA256 is `2e993e2fa102b3e5004d9a858e3ddb7d2229c9384a253d68261de62803ac985e`. The separate640px GIF is9,375,733B and remains an offline deliverable, not a homepage request.

Static HTML retains one accessible image and no video source. The decorative muted inline video loads only with a visible portrait, active document, reduced motion off and Save-Data off. Hidden/offscreen/protected states remove the video source. A44px pause/play button is a sibling outside the existing card link and is positioned against the real photo frame. Seven locale labels are explicit. Media failure or rejected play permanently retains the still; image failure retains the existing brand fallback/frame. Existing card destinations and all default Academy/Bitcoin sources remain unchanged.

## Checks

- Release build exited0:701/701 unit tests, TypeScript,7locale compilation,2266 covered source strings per translated locale, approved media/image guards,3305-file static export and private-source exclusion passed.
- The release guard checks the approved clip's frozen bytes and metadata contract without requiring ffprobe in hosting builds. The actual file was inspected with ffprobe during preparation. A separate run with no ffprobe on PATH and no offline GIF also passed. The GIF, when present, is still hash-checked.
- Chrome156 and WebKit27.2 each passed12 unique bounded native groups:390/1440 light/dark actual decoded playback/time advancement, click/Enter pause/resume, offscreen behavior, protected states, media failure, image fallback, seven-locale320px layout/control labels, unchanged Academy/Bitcoin bytes, search/nativeBack/resume and script-free stills.
- Those results combine the full native run with a targeted Back/search correction. Initial smoke selectors assumed obsolete reading hrefs; the actual exact-title search intentionally targets `#video-01`. Original failed attempts remain retained. The corrected stable-result-ID smoke passed in both engines without changing application behavior or weakening query/storage/Back assertions. Paused390/1440px screenshots were inspected separately.
- Tab-hidden and Save-Data conditions use explicit documented browser fixtures; real native media playback, offscreen observation, reduced-motion changes, pointer and keyboard actions were exercised. These are headless viewport tests, not physical-device, native-speaker or novice-participant research.

The native evidence and final publication receipt are under private `test-results/home-portrait-2026-11-08/`. Read-only UX findings are under `test-results/ui-ux-followup-2026-11-08/`; they were not silently fixed in the portrait change. Jakub.kr research did not install or execute external skills. DNT/GPC, inert external videos and blocked telemetry/write actions isolate QA; actual playback was allowed only for the new local portrait loop. MCP wording review and Claude Code review remain suspended.

Publication requires matching public asset bytes and a bounded public home playback/pause/static-fallback check after the normal branch push. A local build alone is not publication evidence.

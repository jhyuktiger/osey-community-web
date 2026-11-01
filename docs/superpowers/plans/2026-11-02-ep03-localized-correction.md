# EP03 localized correction implementation plan

> **For agentic workers:** Execute the already authorized asset update in this session, with independent media inspection and browser verification.

**Goal:** Publish the corrected node-comparison usage video and full-title poster in six supplied audio languages, with honest Korean fallback on the Japanese page.

**Architecture:** Reuse the existing semantic `node-comparison` media catalog, manual native-video dialog and locale resolver. Add versioned flat public assets, manifest hashes and Worker byte lengths together. No component or layout changes.

**Tech Stack:** Next.js 16.4.3 static export, React, Cloudflare Static Assets/Worker, FFmpeg, local offline ASR, native Chrome/WebKit.

**Spec:** User's 2026-11-02 EP03_v2 handoff and instruction to prioritize it; source README in the supplied `web/EP03_v2` directory.

## Global constraints

- Preserve original source files, previous public media, other tutorial episodes, approved OSEY images and seven-language site design.
- Preserve search, saved guides and Academy/Bitcoin reading state.
- Keep Nov 8, 2026 as postponed implementation date and Nov 1 as original date; retain each computing benefit's 25% → 20% distinction from cash returns.
- No external wording MCP or Claude Code review; no games, paid services, new dependencies or automatic playback.

## Review focus

- Locale routing must select actual translated audio, not relabel Korean fallback.
- The selected poster must display its entire localized title before playback.
- Asset and Worker bytes must match, including Range seeking in mobile browsers.
- Old-video correction copy must be removed without altering the source policy.
- Closing, switching tutorial or changing page language must stop the previous audio and preserve user state.

### Task 1: Inspect the received correction

- [x] Probe/hash/decode all seven MP4s and inspect all posters/date frames; compare changed narration using the existing offline ASR model.
- [x] Record exact durations, lengths, source preservation and limits of language verification in private evidence.

### Task 2: Register and verify the assets

- [x] Copy MP4/JPG pairs byte-for-byte to `public/media/usage-node-comparison-{locale}-v2.*`.
- [x] Update `src/i18n/site-help-video-media.ts`, `assets/video/site-help-videos.json`, `worker/media-range.ts` and the old-video description in `src/data/site-help-videos.ts` plus six dictionaries.
- [x] Update existing media/UI expectations from six Korean-only tutorial topics to five. Run focused tests and `npm run build:release`.
- [x] Verify unchanged files/catalog entries and actual PC/mobile playback, poster, dates, seeking, language picker and state preservation.

### Task 3: Publish and confirm

- [ ] Commit and push only the reviewed change; verify the exact commit's Cloudflare deployment.
- [ ] Run public media hash/Range checks and native PC/mobile playback acceptance. Inspect actual public screenshots, report limitations and clean up owned preview resources.

## Accepted scope update

2026-11-02: The user explicitly chose to hold Japanese and publish the six other corrected recordings first. Japanese EP03_v2 stays private; the Japanese page uses the corrected Korean recording and Korean audio label.

### Task 4: Bound whole-file Range forwarding

- [x] Preserve initial public 206 truncation and native playback failure evidence; distinguish it from asset corruption and from confirmed CPU-limit errors.
- [x] Add a failing complete-range native-body regression; directly forward the native body for exact full-file ranges while preserving partial-range behavior.
- [x] Run all 630 release tests, independent range review and representative native playback checks.
- [ ] Publish the small forwarding change and verify public byte ranges and browser playback again.

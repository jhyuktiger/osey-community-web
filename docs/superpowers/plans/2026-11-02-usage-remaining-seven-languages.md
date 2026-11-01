# Complete multilingual usage videos implementation plan

> **For agentic workers:** Use superpowers:executing-plans for the bounded registration work, with independent read-only media and integration review.

**Goal:** Publish supplied usage tutorials EP02/04/05/06/07 in all seven site languages, completing 49 native-language tutorial selections.

**Architecture:** Populate the existing semantic media catalog with versioned flat MP4/JPG asset pairs. Keep the existing player, locale selection, series order and layout; update approved hashes/Worker lengths and remove EP07's obsolete Korean-only description. Keep EP01 and corrected EP03 unchanged.

**Tech Stack:** Existing Next.js 16.4.3 static export, TypeScript, native video player and Cloudflare Worker Assets.

**Spec:** User request in this chat: all seven language videos for the five remaining usage episodes, PC/mobile checked, preserve existing design/photos/search/learning and publish to osey.app.

## Global constraints

- Korean, English, Simplified Chinese, Japanese, Spanish, Indonesian and Vietnamese.
- Preserve source bytes, approved OSEY photos, component/CSS design, search and learning/bookmark state.
- No wording MCP, Claude Code independent review, new services, downloads or dependencies.
- This is the site-usage series, separate from Academy lecture episodes.

## Review focus

- Exact page language must select matching audio, poster and duration for all 49 combinations.
- Changing language or episode must pause/detach the old player; closing restores focus without shifting the header.
- Narrow/mobile and desktop light/dark layouts stay within the viewport; no video requests before opening.
- Supplied prior screen captures must not be misrepresented as current live counts or policy guarantees.
- Exact bytes, full-file and partial Range delivery must agree with the reviewed asset manifest.

## Task 1: Inspect sources and preserve baseline

- [x] Probe/hash and fully decode all 35 MP4s; inspect 35 supplied posters and representative content frames.
- [x] Use only existing local offline ASR to check actual languages/content; preserve listening/recognition limits.
- [x] Snapshot the prior 23 manifest records, dictionaries and protected source/media files.

## Task 2: Complete existing registration contract

Files: src/i18n/site-help-video-media.ts; src/data/site-help-videos.ts; six src/i18n/messages dictionaries; assets/video/site-help-videos.json; worker/media-range.ts; public/media/usage-{kind}-{locale}-v2.mp4/.jpg; tests/site-help-video-media.test.ts; tests/site-help-video-ui.test.ts.

Interfaces: Existing getSiteHelpVideoMedia(kind, locale) returns src/poster/durationSeconds/sourceLanguage; unchanged signature. Static library and existing player consume this catalog.

- [x] Update existing selection/UI assertions for seven native versions of all usage features; witness missing-localized-recording failure.
- [x] Copy approved source pairs byte-for-byte, register exact language/duration/hash/length, retain prior entries and replace only the obsolete EP07 active description.
- [x] Run focused tests, full release checks and preservation comparisons. Independently review the diff.

## Task 3: Native browser verification and release

- [x] Exercise all seven series clips in Chrome/WebKit with PC/mobile viewports; check playback, seeking, locale/episode switching, close/focus, stable layout and independent learning/bookmark state.
- [ ] Commit/push only reviewed files to the established production deployment branch; confirm exact commit Ready and 100% traffic.
- [ ] Verify all 35 public video/poster hashes and representative Range bodies; run public native playback/locale checks and save screenshots.
- [ ] Record exact deployment and verification outcomes in the private completion receipt; stop local previews and close temporary admin tabs.

# Localized source-check tutorial verification

Date: 2026-11-01. Baseline: `d4671a28ce9cdc1e1d157cf6eb642536a667d324`.

## Content scope

All seven files arrived before implementation. Their actual sampled frames and offline automatic speech language detection/transcription confirm the same source-check site-usage tutorial in Korean, English, Simplified Chinese, Japanese, Spanish, Indonesian and Vietnamese. This is usage video 1, not the general Home walkthrough or an Academy lecture.

Only `source-check` in the shared media catalogue changes. Existing page-localized source titles/descriptions already describe this topic. The player, layout, dictionary copy, Home, approved portraits, public lecture IDs, search, learning/bookmark stores, hosting configuration and dependencies are unchanged. Each of the other eight help kinds retains its previous media selection/fallback.

## Exact language media

| Site/audio locale | Actual seconds | Display seconds |
|---|---:|---:|
| ko | 22.833 | 23 |
| en | 21.833 | 22 |
| zh-CN | 22.366 | 22 |
| ja | 24.333 | 24 |
| es | 22.500 | 23 |
| id | 23.233 | 23 |
| vi | 19.833 | 20 |

Files use `/media/usage-source-check-{locale}-v2.mp4` with a matching `.webp` poster. The seven source files total 37,918,423 bytes and are copied byte-for-byte: H.264/AAC, 1080×1920, fast-start. They already fit the existing per-file export limit, so no video/audio recompression or timeline editing was necessary. Posters are extracted at 3 seconds. The original nine manifest records and earlier files remain unchanged for compatibility/rollback.

`assets/video/site-help-videos.json` records exact hashes, dimensions, duration, language and processing. Root and the independent internal reviewer checked original/public hashes, full ffmpeg decode, `moov` before `mdat`, and poster regeneration. Exported/public bytes match every manifest entry.

## Verification

- Focused data/render tests: 9 passed after three intended RED failures. They check each language's unique source/poster/time/audio label, unchanged unrelated recordings, isolated future additions, honest mixed-language library labels and no upfront media mount.
- Final `npm run build:release` passed: 593 tests, content/type checks, unchanged 2,118 used source strings per foreign locale, approved media/photos and 3,177 public export files.
- Fresh internal source/media review found no actionable issue.

Final local native verification: 32 passed, 0 failed, 0 runtime/HTTP errors in Chrome156.0.8078.76 and WebKit27.2. This covers all seven languages at 320px/1440px in both engines with actual1080video playback, correct source/poster/time/audio labels, six other topics retaining KO, next/previous/reopen/pause/close/no early media, unchanged learning state and sampled search. Four actual header language-selector flows visit all seven languages and return to KO. English mobile and Chinese desktop screenshots were visually reviewed. Public verification is pending at commit time. The post-publication completion receipt under `test-results/ep01-localized-2026-11-01/` records the exact deployed commit, traffic and final public checks without a second deployment solely for receipt bookkeeping.

## Boundaries

The six other usage topics still have Korean recordings and are labeled accordingly; this task does not claim all seven usage topics have seven-language audio. Existing Static Assets full-file delivery and Chrome's native quick-seek limitation are unchanged. No paid service or runtime was added. Browser viewports are not physical phones, recruited beginners, assistive-technology users or certified/native-speaker language review. Offline ASR is an inspection aid, not certified captions. External wording MCP and Claude Code review remain paused.

Evidence: `test-results/ep01-localized-2026-11-01/` contains actual media probes, contact sheets/transcripts, preparation and preservation receipts, data RED/GREEN, review, release and native/public QA. It is excluded from public export.

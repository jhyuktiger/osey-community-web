# Site usage video series — verification

Date: 2026-11-01. Baseline: `fbedd49f0bb76c0301b6029c7e26dcced2624bdb`.

## Content and placement

All seven specifically supplied files were received before inspection or insertion. They are 20–24 second Korean **site usage** clips, distinct from the public Academy teaching episodes. Their actual sampled frames and audio were checked using local ffprobe/ffmpeg and the already installed offline Whisper model; no media was sent to an external transcription service. Generated speech transcripts are private inspection aids, not certified captions.

| Input | Verified topic | Contextual placement |
|---|---|---|
| OSEY_EP01_ko | Source labels, document names/pages and original PDF | `/guides/reading-sources` |
| OSEY_EP02_ko | Inline EVM/DApp definitions | `/about` |
| OSEY_EP03_ko | Choosing node types and comparing differing conditions | `/nodes` |
| OSEY_EP04_ko | Staking periods, document multipliers and release conditions | `/staking` |
| OSEY_EP05_ko | Introductory three readings, full course, video/summary and read markers | `/academy` |
| OSEY_EP06_ko | Search and context-preserving inquiry email | `/search` |
| OSEY_EP07_ko | Seven interface languages and desktop/mobile screens | Support's full usage list |

All seven have a compact manual launcher at `/support#site-help-videos`, linked from Support navigation and the existing general walkthrough dialog. The current description of the seventh clip does not imply account-based synchronization of reading records. Existing teaching episode numbers, YouTube URLs, reading IDs and progress remain independent.

## Implementation and preservation

- Reuse the existing native dialog and controls. Closed launchers mount no video. No automatic opening or autoplay was added.
- Explicit previous/next selections pause the prior element, mount a fresh clip at time zero, clear failures, update title/duration/poster/guide together, reset dialog scroll and focus its title. Reopening any launcher starts that launcher's own clip.
- Closing, Escape, backdrop dismissal, route changes and unmount stop playback; ordinary dismissal returns focus to the opener. Related section links keep actual hash targets.
- Same-page section links use a fragment-only href to retain the current node selection, staking period or FAQ query. Cross-page and explicit-query destinations retain their authored URLs; two additional URL behavior tests cover these boundaries.
- The new mobile navigation uses one column at widths up to 440px to keep full translated titles readable. Desktop retains two columns.
- All current recordings are labeled Korean in every interface language. Each of the six foreign dictionaries adds 23 values; all previous entries are preserved. The media catalogue continues to support actual language-specific recordings later.
- `preservation.json` verifies unchanged Home source, Header, global styling, Academy/Bitcoin data, video ordering/resume helpers, dependencies and hosting configuration. The release also verifies approved portrait bytes and dimensions.
- No external wording MCP or Claude Code review was run. Internal Codex review is recorded separately.

## Media integrity and delivery

The original seven attachments remain unchanged: 109,770,589 bytes in total. Derived web files total 25,468,024 bytes, using H.264/AAC, 720×1280, fast-start and unchanged timeline/content. The largest is 4,166,567 bytes, below the existing 25MiB per-asset export check. Posters are extracted at 3 seconds without generated visual changes.

`assets/video/site-help-videos.json` records original/derived/poster hashes, sizes, durations, dimensions and processing. Both existing walkthrough/wallet-safety records and files remain unchanged. Every new file was fully decoded with `ffmpeg -xerror`, and root plus the independent reviewer checked hashes and `moov` before `mdat`. Public and `out/` media hashes match the manifest. No new media service, package, plan, paid resource or analytics behavior was introduced.

## Checks and browser findings

- Focused media/render/navigation tests: 10 passed; new behavior was observed failing before implementation. The pre-existing two media tests remain.
- Final `npm run build:release`: exit 0; 592 tests, type/content checks, 2,118 used source strings covered per foreign locale, 3,163 public files and approved media/photo checks passed.
- Fresh internal review: no remaining source-level finding. The initial browser pass exposed a real same-page return-focus race. Native dialog close restores the opener, and Next can commit a new hash after two animation frames without a native hashchange event. The fix releases only that automatic opener focus for intentional destination links and waits for the accepted usage-list hash for at most two seconds, with same-path/search checks, later-focus protection, interaction cancellation and cleanup.
- Initial browser failures are retained separately: one test teardown waited for paused media requests, and WebKit's legitimate metadata-only preload state was incorrectly treated as absent decoded content. Corrected tests initiate actual playback before requiring current video data and close their context to release stream requests. Both engines then played all seven actual recordings. These fixture corrections are not represented as application codec fixes.

Final native checks: 42 passed, 0 failed, 0 runtime/HTTP errors in Chrome 156.0.8078.76 and WebKit 27.2. This includes 28 language/viewport/engine combinations, all seven genuine recordings played in each engine, contextual guide targets, retained selections and FAQ search, no early MP4 requests, failure recovery, close/pause/unmount, repeated hash focus, short viewport reflow and later Tab focus retention. Final narrow-screen Korean/Spanish screenshots were visually reviewed. Public checks and the publication gate are pending at commit time. This document's publication status is supplemented by the ignored post-publication `completion-receipt.json`, rather than creating a second deployment solely to commit the deployment receipt.

## Limits

Browser viewports are not physical phones or participant testing. A scoped native WebKit probe confirmed that the visible staking fragment destination and selected period remain correct, while its subsequent Tab can start at the shared header; adding tabindex alone did not change this native focus behavior. No speculative global focus rewrite was introduced for that separate keyboard refinement. No recruited beginner, native-speaker review, certified captions or assistive-technology user study is claimed. Videos depict their creation-time interface; site usage tutorials do not establish current project policy or investment outcomes.

## Evidence

`test-results/osey-uploaded-episodes-2026-11-01/`: inspection transcripts/contact sheets/probes, media preparation and full-decode receipts, data/UI RED→GREEN logs, preservation checks, final release log, internal review and native/public QA outputs. This directory stays out of public export.

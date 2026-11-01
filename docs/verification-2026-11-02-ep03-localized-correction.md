# Corrected node-comparison usage video verification

## Scope

Only usage tutorial 3 (`node-comparison`) is updated, using the supplied `web/EP03_v2` files. These are site usage instructions, not Academy lecture episode 3. Games are on hold.

Seven MP4/JPG pairs were inspected. The user approved publication of six pairs (Korean, English, Simplified Chinese, Spanish, Indonesian and Vietnamese); those were copied byte-for-byte into versioned, flat `/media/usage-node-comparison-{locale}-v2` paths. The Japanese pair remains private and is excluded from public assets, the approved manifest and Worker byte lengths. The Japanese page selects the corrected Korean clip and explicitly labels its audio as Korean. Existing media files remain intact. The semantic media catalog, approved manifest and Worker byte lengths agree. The old-video-specific date correction in the active description was removed; the computing-power-versus-cash qualification remains in all seven languages. Previous dictionary entries were retained and one replacement-description key was added to each foreign-language dictionary.

## Checks completed

- All seven sources fully decode without errors: 1080 × 1920, H.264 High, 30 fps, AAC and faststart.
- All seven supplied posters visibly show the full localized title. The supplied poster frame is 3.45 seconds according to the handoff README.
- Stable sampled date frames show November 8, 2026 as the postponed applicability date, November 1 as the original date, and both separate 25% → 20% computing benefits. Japanese and Indonesian initial samples coincided with a crossfade; stable frames at 22.521 and 21.508 seconds resolve that capture artifact.
- Existing local offline Whisper detected each expected language and transcribed the date postponement/new-node scope/cash-return qualifications. No external transcription, package installation or model download was used.
- Fresh `npm run build:release`: 630/630 tests, type check, localized static build and approved media hash verification passed; 3,196 public files in the final six-recording build.
- Focused media/UI/Worker tests: 26/26 passed, independently rerun by internal Codex source review.
- Native Chrome/WebKit against the local Cloudflare Worker: 32/32 cases passed, seven locales at 320/1440 px plus actual language-picker flows. Checks cover node and support-library entry, no MP4 before opening, actual playback, seeking and return to start, previous/next fallback, close/pause/focus, stable header placement, search and preserved learning/bookmark state. Unexpected runtime/HTTP/request errors: zero in the final run.
- 351 protected tracked source/media files, previous 16 manifest entries and all prior dictionary values are unchanged.

Initial QA fixture failures are retained separately. They arose from requiring decoded frames before `preload="metadata"` playback, sharing old media requests across route assertions and treating successful HEAD cancellation as a failure. The corrected harness uses metadata readiness, isolated library contexts and narrow recorded cancellation classifications. No product change was made for these fixture issues.

## Japanese recording held by user instruction

Japanese opening speech is unresolved: both the full-clip and isolated opening ASR passes recognize `2種類`, while the visible title says `4種類`. This is an ASR discrepancy, not confirmed human listening evidence. The Japanese date sentence is correct in the inspected frames and ASR. The source has not been silently edited or re-recorded.

The user explicitly chose to hold Japanese and publish the six other languages first. Japanese source files are preserved unchanged; the site does not advertise Japanese audio for the Korean fallback. The final commit, deployment version and public acceptance results are recorded in the private publication receipt after rollout.

## Limits and evidence

Automated browser viewports are not physical phones or recruited novice participants. Offline ASR is not certified/native-speaker review. External wording MCP and Claude Code independent review remain paused. No component, CSS, search or learning-state implementation changed.

Private evidence: `test-results/ep03-localized-2026-11-02/` (source probes/hashes, transcripts/contact sheets, preservation receipts, release log, initial/final native QA, screenshots and publication gate).

## Whole-file Range stream follow-up

The initial public rollout exposed intermittent 206 transfer truncations: full 200 MP4/poster hashes and small ranges matched, while two full-file 206 streams ended early and one tail request returned 502. Some native WebKit first-play checks failed; isolated repetitions also passed. These observations are retained and are not reclassified as successful requests. No CPU-limit root cause is claimed: three subsequent diagnostic requests passed while an ephemeral self-IP/error-only live log session showed no errors. Persistent observability remains disabled.

Browsers commonly request the entire asset as a Range. A complete `0..length-1` response now preserves the upstream ASSETS body and its native length information instead of re-slicing every chunk through JavaScript and canceling at EOF. Exact 206/Content-Range/validator semantics are retained; genuine subranges and HEAD behavior are unchanged. This is a bounded streaming improvement, not a claim that every initial transport error had a proven cause.

The full-span source-body/no-EOF-cancel regression failed before the change and passed afterward. All 13 range tests and the fresh 630-test release build passed. Local native Chrome KO320 and WebKit ES320/VI320 actual playback/seeking/library checks passed with no unexpected diagnostics against the modified local Worker. Final public acceptance and range-body comparison results are recorded privately after this follow-up rollout.

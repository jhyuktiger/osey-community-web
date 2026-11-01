# Japanese node-comparison usage video v3

## Scope

Register the supplied `web/EP03_ja_v3/osey_ep03_ja.mp4` and JPG poster for the Japanese `node-comparison` site-usage tutorial. Japanese nodes/support entries now select Japanese audio, its matching poster and a rounded 29-second duration. The other six corrected EP03 recordings remain unchanged. This is usage tutorial 3, not an Academy lecture episode.

The original files are unmodified and the public copies are byte-for-byte identical. The held Japanese v2 remains outside public assets. No component, CSS, photo, search or learning-state implementation changed. The prior 22 manifest entries are unchanged; one approved recording and its exact Worker byte length were added.

## Media evidence

- MP4: 7,712,757 bytes; 28.9 seconds; 1080×1920; H.264 High; 30 fps; AAC stereo; faststart.
- Full ffmpeg decode: exit 0, empty error output.
- Video SHA-256: `466979419f64ce08878eef4206a8783b351d0703bf248513460595fa01a4115e`.
- Supplied poster SHA-256: `7ee3333891b539b364a9b69f72aaf6331e3badb3249daa77d8953f6fae4d7556`.
- Poster and sampled title frame show the full `4種類のノード` title.
- Sampled date frame preserves November 8, 2026 new-node applicability, November 1 as the original date, separate ODYSSEY/BOT 25%→20% computing benefits and the qualification that these are not cash returns.
- Existing local offline ASR, with no prompt, recognizes `4種類` both in the first five seconds and the full-clip pass. The date postponement and cash-return qualification also match. No install, download or external transcription service was used.

## Application checks

- Existing media-selection and server-rendered language-label expectations failed on the old Japanese Korean fallback before registration, then passed after registration: 14/14 focused checks.
- Fresh release build: 630/630 tests, type check, content checks, static build and approved asset hashes passed; 3,198 public files.
- Native Chrome and WebKit against the local Cloudflare Worker: 8/8 cases, no unexpected runtime/HTTP/request diagnostics and no remaining browser contexts. Japanese nodes/support playback and seeking were tested at 320/1440 px, plus actual KO→JA→EN→JA→KO header picker flows at both widths. Closing pauses/detaches the player and restores focus; header geometry, learning state and bookmarks are preserved.
- Internal read-only Codex review found no actionable integration issues.
- Exact commit/deployment and post-rollout public byte/range/browser results are recorded in the private completion receipt after deployment.

## Limits

ASR still writes `濃度` for intended `ノード`; this is not certified pronunciation or native-speaker review. Human listening was not performed. The supplied poster's embedded site screenshot retains the older `0:23・動画：韓国語` card; the live v3 launcher/player is independently checked for Japanese audio and 0:29. No source media was silently edited to alter that historical capture. Browser viewports are not physical-device or recruited-beginner testing. Wording MCP and Claude Code independent review remain paused.

Only EP01 and EP03 now have all seven native-language recordings registered. EP02/04/05/06/07 still use the existing Korean recording; this change does not represent completion of the full 49-recording set.

Private evidence: `test-results/ep03-ja-v3-2026-11-02/`.

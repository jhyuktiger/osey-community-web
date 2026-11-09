# WebKit prefetch lifecycle and desktop game layout fixes

Authorized scope: investigate and fix the remaining WebKit background-prefetch access-control errors and the user's tall-desktop game screenshot, validate PC/mobile and publish to the existing osey.app service. Run independent work in parallel. No MCP, human-proofreader or Claude Code review.

Baseline: `e5d668a`. Preserve approved photos/motion, seven languages, search/Back/focus/learning state, game records, original45 embedded media and22 audio files, and existing free hosting/routing. Work in the shared checkout with disjoint ownership; unrelated untracked files stay untouched.

## WebKit

- Reproduce with routed and unrouted native control; correlate beforeunload, pagehide, fetch scheduling, document errors/rejections and browser pageerror.
- Use the supported Next Link prefetch prop to cancel queued tasks synchronously at document departure; keep each caller's normal policy, href/ref/events and server anchor output.
- Keep the adapter/store shared outside locale-generated copies. Resume BFCache pageshow and canceled departure interaction without a timer that restarts the old document's queue.
- Keep Next internals/dependencies untouched and do not suppress errors or permanently disable normal prefetch.
- Verify positive prefetch while alive, no post-departure restart, cancel/Back recovery, strict native error gates and existing search/learning returns.

## Game

- Reproduce the exact1437×2430 screenshot and normal/tall/short desktop sizes; distinguish viewport geometry from a full-page screenshot.
- Restrict the approved narrow-portrait mobile background/card mode to the same760px breakpoint used by the wrapper. Wide portrait PC uses the existing single background and centered card.
- If real content exceeds available height, reuse internal introduction scrolling and keep all title actions visible; preserve fonts, text, images and controls.
- Verify760/761 boundary,320/390 mobile,844×390 landscape,1366×768 short PC,1440×900/1920×1080 desktop and tall PC in Chrome/WebKit and seven languages. Verify CSS before script and actual resizing.
- Update only changed distributed game asset provenance and prove original media/records preserved.

## Integration

- Targeted RED→GREEN and full unit/type/export checks. One integrated static build after both source domains are ready; no racing rebuilds/pruning.
- Final native tests use actual unmodified exported responses, not diagnostic response fixtures. Keep telemetry blocked and test POSTs local only.
- Preserve no-transform and immutable cache rules; deployment dry-run, exact staged review, commit/push existing branch, and public byte/header/native-flow verification.
- Record source changes, measurements, strict failures if any and public receipts under ignored `test-results/webkit-game-layout-2026-11-09/` and private reports.

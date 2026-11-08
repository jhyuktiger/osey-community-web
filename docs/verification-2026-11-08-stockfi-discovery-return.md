# StockFi discovery, search and return verification

Date: 2026-11-08. Scope: the three approved follow-up priorities only.

## Changes

- Added a canonical StockFi introduction link to the existing desktop/mobile Project group. Other guides retain Library navigation identity. Added one small Home reading link after the existing video/recent-reading actions; hero buttons, search and approved image placement retain their order.
- Shared authored StockFi aliases across Academy, global search and the guide library. Korean names and spaced/unspaced US-stock queries resolve the added reading and its guide. Update matches still enter `#stockfi-update`. Aliases are excluded from quoted source excerpts; unknown qualifiers and original episode searches remain restrictive.
- Added a narrow StockFi guide origin handoff for Home, About, the Academy list and its 08 reading. The explicit return reconstructs the originating screen, exact bounded query, category and reading anchor. A nested 08 entry retains its Academy-list origin. Language switching rebuilds paths and category labels in the selected language.
- Origins are fixed tokens, never arbitrary return URLs. Raw spelling, duplicates, malformed values and competing library context are validated. Normal library, checklist and canonical inquiry behavior retain their existing contracts. New origin context is scoped to direct guide entry/return; it does not propagate through unrelated guide or inquiry chains.

## Executed checks

- `npm run build:release`: passed. Content publication check, **698/698 unit tests**, typecheck, seven-language static export (**3301 public files**) and approved portrait bytes/dimensions passed.
- Native Chrome and WebKit acceptance matrix: **18/18 each**, zero observed runtime or first-party HTTP errors. Viewports 1440, 390 and 320px; all seven mobile menu/Home entries; Korean search aliases on three surfaces; direct and nested reading returns; actual KO→EN switch; invalid origins; existing library/checklist/inquiry references; light/dark narrow layout; Spanish long labels.
- Separate refresh/native Back/Forward acceptance: **1/1 per engine**, zero observed runtime or first-party HTTP errors.
- Inspected actual screenshots of Korean Home, desktop Project menu, Spanish mobile menu and the StockFi guide return. No extra card, portrait replacement or horizontal clipping was introduced.
- Every pre-existing value in all six foreign dictionaries remains unchanged; six new labels/aliases were added per dictionary. Guide body JSON and public image assets are unchanged.
- `git diff --check` and both native script syntax checks passed.

The first release attempt stopped at two SSR tests whose router fixture lacked the newly used `useRouter`. The fixture was corrected without changing application behavior, and the full release suite above was rerun successfully. Its original log is retained.

## Evidence and limits

Private evidence: `test-results/stockfi-discovery-return-2026-11-08/` contains release logs, local `qa/` matrices, separate `history/` cases, screenshots and measurements. Bounded post-deployment public KO/EN checks are recorded separately under `public/`; deployment observation belongs in the private receipt.

Browsers use isolated profiles with DNT/GPC. API mutations, telemetry, external writes, playback, email and clipboard actions are blocked. Existing read marks and saved guides are asserted unchanged. YouTube frames are inactive layout fixtures. These are native browser viewport checks, not physical-device, native-speaker or novice-participant research.

Wording MCP and Claude Code review were not used. No services or dependencies were added. Remaining audit priorities 4–5 (the old Academy row identity and a separate Home guide-count label) are outside this approval.

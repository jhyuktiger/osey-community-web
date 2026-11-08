# Safari reading return verification

Date: 2026-11-08. Baseline: `32fdbba`.

## Diagnosis

The original public WebKit run retained the guide URL for twenty seconds and recorded ten simultaneous same-origin HEAD-prefetch access-control errors. It had no request/lifecycle trace, so its first transport failure cannot be established retrospectively.

Controlled native-browser experiments distinguished the failure paths:

- Holding/rejecting the target HEAD did not block navigation. This disproved the initial pending-HEAD hypothesis.
- Rejecting the target `08.txt` navigation response reproduced the same ten error URLs/stacks: navigation-data failure → full-document fallback → unloading → speculative HEAD work rejected by WebKit. That experiment's document fallback succeeded; it does not prove every detail of the original timeout.
- A native return alone preserved the destination but still emitted five unrelated unload-prefetch errors. That incomplete candidate was rejected.
- Another exact-flow run reached the filtered Academy URL/DOM but remained at the guide's bottom-clamped scroll position. No transport errors occurred. The trace does not establish which framework scroll operation was missed.

## Change

Accepted structured StockFi returns now use ordinary browser anchors with the same validated URL, fragment, label, classes and attributes. They do not depend on navigation-data fetching or cached SPA fragment scrolling. Other guide/checklist/list returns retain their existing callbacks and destinations.

Footer, related-guide and inquiry-reference links disable speculative prefetch. The first application candidate used intent warming, but a fast keyboard traversal briefly focused the preceding inquiry link, started a request chain and reproduced one unload error. Those auxiliary links now wait for actual navigation. The header's existing intent loading is unchanged. No UA detection, global fetch interception, error suppression, extra timer or dependency was added.

## Verification

- Final `npm run build:release`: **698/698** unit tests, typecheck, seven-language export (**3301 files**), approved image bytes/dimensions and static-route checks passed.
- New native regression: **4/4 Chrome and 4/4 WebKit**, with desktop1440/mobile390 fault cases, three filtered return cycles, native Tab/Enter activation and Back/Forward. Zero observed runtime/first-party HTTP errors. All fault cases had **zero idle HEAD and zero target navigation-RSC requests**; the normal HTML destination remained available.
- Existing seven-language StockFi matrix: **18/18 per engine**, zero observed runtime/first-party HTTP errors, including320 dark layout, actual language switching, original library/checklist/inquiry behavior, saved guides, reading marks and approved portrait.
- Source classes/CSS, dictionary/content data, validated-origin helper and public image assets were not changed. Inspected mobile return and desktop menu/Home screenshots retain the existing design.
- Chrome native history may restore focus to body while retaining the correct fragment geometry. The test records browser-owned history focus; explicit pointer and keyboard returns still require the target focus. No errors or URL/filter/position checks were waived.

The permanent browser test is `scripts/verify-safari-reading-return.mjs`. Its original-release negative run, rejected candidates, traces and final results remain under private `test-results/safari-return-2026-11-08/`. Post-deployment public results and commit observation are recorded separately in that private receipt.

Checks use isolated profiles, DNT/GPC, blocked APIs/external writes/media/email/clipboard and inert iframe fixtures. These are native viewport checks, not physical Safari/iPhone or novice-user research. MCP wording review and Claude Code review were not used.

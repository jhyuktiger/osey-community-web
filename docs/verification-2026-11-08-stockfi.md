# StockFi public-material update verification

## Delivered scope

- Added `/guides/stockfi-overview` with six plain-language sections: tokenization, shares/stock tokens/MEMECOIN, proposed functions, published roadmap, the distinction from the older FBAC/SPAC plan, and questions to check before use.
- Linked the reading from About, Academy index and Academy08. Existing EP.08 content, every other lesson/video and the01→02→05 beginner sequence remain unchanged.
- Added explicit external-source handling so StockFi cites its own Chinese public material and issuer-supplied English release rather than an unrelated V5 PDF.
- Academy search includes visible reading-update text; StockFi matches enter the actual update anchor with the list query retained. Global search exposes a separate reading record with no inherited EP.08 video action.
- Added37 strings per existing foreign-language dictionary. The2,589 pre-existing values in each dictionary remain unchanged. Existing nineteen guides are unchanged; the catalog now has twenty.
- Kept the current photos, colors, navigation, player and storage behavior. Added the fixed new guide ID to the existing anonymous route catalog; event schema and privacy exclusions are unchanged.
- Fixed the320px About ecosystem heading's intrinsic-width overflow and added optional breaks at existing middle dots so brand names stay intact without changing text or font size.

## Source limits

Inspected on2026-11-08: public StockFi Notion, issuer-linked stockfi.pro homepage, and StockFi's2026-11-06 announcement carried by GlobeNewswire. Provenance: `assets/content/stockfi-source-provenance.json`.

The November2026 and Q1 2027 milestones are presented as issuer plans. Actual custody, legal holder rights, regional eligibility, issuance/trading execution, returns and corporate ownership relationships were not independently verified. No wallet was connected and no service transaction was performed. The unrelated stockfi.net was excluded.

## Verification performed

- `npm run build:release`: exit0,684/684 unit tests, typecheck, seven-language isolated export,3,311 public files, approved portrait bytes/dimensions and route payload checks.
- Red/green tests cover new reading-only search records, matching update anchors, exact StockFi source URLs and fixed guide route catalog. Actual seven-language guide SSR verifies its three source links and omission of V5/HQ PDFs while retaining legacy PDF destinations.
- Native Chrome and WebKit:17/17 cases per engine. Seven locales at390/1440 light; KO/EN at320 dark; a bounded local bookmark/inquiry/reference-return case. Runtime and first-party HTTP errors0.
- Final heading markup: one additional KO320dark flow per engine, both pass/error0. DOM Range checks verify BOT Chain, CaryPact and ODYSSEY each occupy one line and exact heading text is unchanged.
- Screenshots inspected for KO390/1440, ES390, EN320dark and final KO320dark heading. No horizontal page overflow in the accepted cases.
- Explicit preservation comparison: eight stable reading IDs; all old video/lesson metadata, nineteen existing guide objects and all existing translation values unchanged.

Private evidence is retained under `test-results/stockfi-2026-11-08/`: final release log, preservation/export-entry checks, source reads, `qa/final/`, and `qa/final-visual/`.

## Findings retained honestly

An initial run exposed the320px heading overflow, subsequently fixed. Initial unit failures were missing new data in a test's temporary localization dependency copy and an outdated fixed first-batch search expectation; both fixtures were corrected and the complete suite rerun.

WebKit rapid forced document replacement cancelled in-flight same-origin Next prefetches and raised access-control rejection messages. A read-only pre-update production baseline and local request timing reproduced the cause. The native fixture now completes the prior document's requests with the existing5s/500ms bounded helper before a deliberate WebKit document replacement. No runtime errors were filtered and no timeout was increased. Original failed results and diagnostic traces remain in `qa/original/` and `qa/diagnostics/`.

These checks use isolated browser profiles and viewport emulation. They are not physical-device, native-reader or novice-participant research. DNT/GPC were enabled; API/media/external mutations were blocked. No email, clipboard write, actual video playback, wording MCP or Claude Code review was performed.

Public rollout verification is recorded separately in the private deployment receipt and public browser reports after the existing GitHub/Cloudflare deployment completes.

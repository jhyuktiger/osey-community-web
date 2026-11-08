# Catalog/filter follow-up and next priorities

Baseline: `2bbff0f`, 2026-11-08. The user requested another PC/mobile check of search return, keyboard position and learning completion, and completion of the remaining Jakub filter/state checks. Existing design, approved new portrait/motion and search/learning state remain authoritative. No MCP proofreader or Claude Code review was used.

## Confirmed fixes

The home catalog link said19 while its destination contained20 guides at390/1440. The library metadata also retained19. Both now use the published data length through complete seven-language labels; a changed21-guide fixture proves the metadata is not another fixed replacement. The existing static locale compiler prefixes the authored metadata route, selecting the matching description language. Existing wording, route, typography and link icon are preserved.

Desktop filter choices appeared enabled while `ready=false`, unlike the disabled native mobile selects. With app scripts withheld, clicking the desktop choice had no effect; the same choice worked after hydration. Choices now use the same readiness state. A scoped disabled cursor/opacity and a specificity-preserving enabled hover guard prevent inactive choices from imitating active ones. Ready/selected styles and native48px/16px mobile selects are unchanged.

## Verification

- Release build:730/730 unit tests, TypeScript, seven locales with2264 covered source strings each, approved image/motion guards and3305-file static export passed. The shared catalog formatter in the isolated build matches authored source bytes.
- Catalog native GREEN:8/8 Chrome cases, Korean390/1440 and six translated320px routes. Actual home link → library count and localized metadata agree at20; no page overflow or observed runtime/first-party HTTP errors.
- Filter native GREEN:4/4 Chrome cases,320/1440 light/dark. All17 desktop choices and the native selects remain disabled before initialization; disabled hover/press computed styles stay unchanged. After initialization, actual selection changes URL/state/results together to the expected4 items. Existing ready-selected appearance is retained.
- Current search/learning:4/4 production walkthroughs, Korean390/1440, English390dark and Spanish390. Same-language query/opened batch/row/focus, overview01→02→05→checklist and Academy destination/next Tab pass. An initial English geometry measurement preceded native scroll commitment; corrected strict checks passed and the raw attempt is retained separately.
- Remaining filter/layout audit:19 production cases, including long language labels, selected chips, empty results and script-free states. No layout change was justified. Taller Japanese/Vietnamese panels were valid wrapping, not overflow.
- Remaining state-feedback audit:9 production groups covering saved/unsaved, pending/success/failure copy, storage denial, native-share fallback, Spanish320 and portrait loading→pause→resume. Icons, labels, ARIA states and persistent cues agree; working controls were kept.
- Root overview visited home, about, nodes, staking, Bitcoin and inquiry at390/1440. No document overflow or observed application runtime/first-party HTTP error was found in those bounded visits.

Private evidence: `test-results/ui-ux-followup-2026-11-08-post-jakub/`. Publication requires the new public quantities/metadata and real before/after-hydration controls; the subsequent receipt is saved there. Local build success alone is not publication evidence.

## Next priorities

1. **Measured P2: preserve search origin on a guide language change.** A390px real header-language action from a search-opened node guide loses `from=/search?...`, then offers Resources instead of the search return. `languageHref` currently retains nested origins only for Academy/library. Preserve a strictly validated, localized search origin with query/result window. Evidence: `search-learning/language-return/`.
2. **Optional continuation consistency:** extend the visible search-return pattern to learning/video and FAQ results where useful, while keeping their existing list navigation and native Back. This is a proposed extension of the guide-only origin contract, not a newly measured data-loss bug.
3. **Novice task testing:** observe a few first-time visitors finding one explanation, completing the introductory path and checking a participation condition. The automated walkthroughs cannot establish human comprehension or task success; no participant has been claimed or contacted.

Tests use isolated profiles, top-level-origin initialization and DNT/GPC. API/analytics/external writes are blocked; copy/share are controlled fixtures and external video is inert. Cloudflare privacy blocks and initial native harness errors remain in raw records. Browser viewport emulation is not physical-device, screen-reader, native-speaker or participant research.

# Independent review: mobile filters, contextual inquiry and copy

Reviewed approved priorities 1–3 against `docs/superpowers/plans/2026-10-20-mobile-context-copy.md`, baseline `5d67eb8`, `/private/tmp/osey-mobile-context-review.patch`, the implementation report, and current authored source. Current source is authoritative for the final inquiry arrival-focus correction and subsequent browser-harness improvements. This reviewer did not run builds or tests, change product/test files, or perform Git/publication operations.

## Spec verdict

**PASS for implementation scope; release verification remains the root worker's responsibility.** The implementation covers the three approved priorities and retains the stated boundaries. No confirmed missing product requirement was found in the reviewed source. Publication and final-build browser results are not implied by this code review.

- Mobile filters use an uncontrolled, initially closed native disclosure in delivered HTML. Native details behavior hides the mobile body independently of enhancement, while desktop CSS exposes it before scripts run. The first mobile effect preserves a native disclosure already opened by the reader; subsequent responsive transitions retain the existing focus recovery. See `src/components/guide-filters-panel.tsx:34`, `:63`, `:71` and `src/components/guide-filters-panel.module.css:87`.
- The article-ending guide action and FAQ20 handoff carry a bounded identity, rather than page text or a supplied URL. The resolver derives FAQ title/group and guide title from published localized JSON, maps guides into actual inquiry options, and generates canonical internal paths. The raw query parser rejects encoded identities, duplicate keys including encoded aliases, oversized input and unknown sources. Prepared references use the fixed `https://osey.app` origin and omit incoming browsing queries. See `src/lib/inquiry-context.ts:7`, `:16`, `:23`, `:30`, `:36`.
- The preview is removable and separate from the authored question. Reference-only state stays clean, the question stays empty, and existing empty-body validation remains in force. Dirty state prevents automatic context replacement; existing clicked-link/query/language confirmation protects authored drafts, while explicit discard resets the automatic subject before navigation. Removal preserves authored text, resets copy feedback, removes the query with the established history-envelope helper, and focuses a surviving control. See `src/components/inquiry-composer.tsx:62`, `:76`, `:80`, `:104`, `:117`, `:143`.
- The small query observer keeps the static form outside the search-dependent Suspense boundary and observes framework query updates plus native history/hash/page restoration. The final focus effect ignores the initial null context and yields to authored drafts or active form inputs. Existing FAQ browsing snapshots and canonical FAQ anchors remain in use. See `src/components/inquiry-composer.tsx:17`, `:93`, `:116` and `src/components/faq-panel.tsx:117`.
- The shorter library title reuses existing natural translations, and the shorter introduction is supplied in all five foreign dictionaries. Spanish inquiry placeholder, manual-send/copy helper and navigation dialog consistently use formal address. Font sizes, business conditions, photo/video assets, search ranking and learning/bookmark storage are outside the product diff.

## Code-quality verdict

**PASS. No actionable P0–P3 product findings.** The resolver is pure, source paths are built from trusted identities, automatic topic selection is checked against available options, and metadata composition is shared by mailto and clipboard output. The locale test executes the real translated helper and translated JSON for all five foreign locales, rather than duplicating its mapping logic in a fixture. Existing unsent-draft guard behavior is retained.

The known WebKit SPA Back limitation predates this change. The new observer preserves the authored draft and selected reference instead of silently applying another context during an unguarded traversal. This review does not require reintroducing the unsupported interception path.

## Browser-harness review and evidence

The initial first-paint harness waited for enhancement before opening the summary and allowed the geometry assertion to skip absent pre-enhancement samples. Those were verification gaps, not established product defects. They were raised to root and addressed during review:

- `scripts/verify-mobile-first-paint.mjs:41` now requires pre/post samples in delayed-script cases.
- `scripts/verify-mobile-first-paint.mjs:46` now blocks first-party scripts, opens the native summary by keyboard, confirms enhancement has not occurred, releases scripts, verifies the disclosure stays open, then compares closed result geometry within 3px.
- The original measured baseline is available in `DESIGN-IS-2026-10-20/weight.json`: panel height 406.5625→0 and results Y 1009.25→646.6875 (−362.5625px), both with ordinary and delayed scripts. The separate failing SUMMARY/BUTTON assertion is additional baseline evidence, not the geometry measurement.

Existing results read during review: Chromium first-paint 23/23, context 23/23, and newly added prehydration-open 2/2 passed with empty runtime-error arrays. These are root-produced artifacts, not executions by this reviewer. The context fixture's strict null check for a closed FAQ, captured request methods and email/clipboard stubs are consistent with the intended assertions.

## Remaining release requirements

Root still needs to record the final static build containing the last arrival-focus correction, Chrome/WebKit results against that build, and the planned FAQ origin-focus/restoration and reference-removal/custom-history checks. Preserve six-locale 320/390/1440 coverage, no-JS desktop/mobile behavior, responsive focus, enlarged/dark reference layout, adjacent search/learning/language regressions, and public deployment verification in the final verification document. No additional product change is requested by this review.

## Final scoped review: WebKit native disclosure correction

**Spec verdict: PASS. Code-quality verdict: PASS. No outstanding actionable product finding.** This addendum reviews the sole subsequent product change: deletion of the redundant mobile `.disclosure:not([open]) .body { display: none; }` rule from `src/components/guide-filters-panel.module.css`. No test or build was rerun by this reviewer.

Integrated browser QA found a real WebKit rendering/accessibility regression missed by source-only review: after native opening, a fieldset could retain nonzero geometry while its native select failed visibility/accessibility checks. The implementer's controlled before-render variants isolated the redundant author hiding rule as the trigger. The final change removes that trigger and relies on the native closed-details hiding already supplied by the platform. There is no added browser detection, forced reflow, duplicated control, accessibility suppression or runtime visibility workaround.

The delivered `<details>` still has no `open` attribute (`src/components/guide-filters-panel.tsx:71`), so the closed mobile first render and native no-JS keyboard behavior remain. The desktop-only `::details-content` and body display overrides remain at CSS lines 87–89, so deletion does not remove the existing desktop fallback. Disclosure state synchronization, prehydration-open preservation, responsive focus recovery and the results-focus action are unchanged at TSX lines 34–49 and 63–67.

The strengthened harness checks the actual opened native selects and their accessible names (`scripts/verify-mobile-first-paint.mjs:36`), retains pre/post geometry assertions, and checks native field visibility before and after hydration (`:71`, `:75`). Awaiting the expected rendered desktop panel before its original visibility/options assertions (`:46`) resolves a stylesheet readiness race without weakening the assertion. Checking the used font with a bounded wait (`:67`) allows the script-blocking case to complete without waiting for document completion; first-party scripts remain blocked until after the native opening assertion.

Read final root-produced evidence from `test-results/mobile-context-copy/verified-summary.json`: Chromium and WebKit first-paint 25/25 each, mobile filters 8/8 each, compact filters 13/13 each, and WebKit filter scope 8/8 pass. Both final first-paint reports have empty runtime-error arrays. Context reports record 25 passes per engine, with the adjacent inquiry guard and FAQ-return suites also passing. `test-results/mobile-context-copy/accessibility/report.json` records 6/6 scenarios with no confirmed violations or runtime errors; its existing popup `aria-controls` incomplete results remain marked for review, rather than being represented as passed rules.

These final artifacts supersede the initial review's pending local browser evidence. Public deployment and post-deployment verification remain root's release work. No further product edit or review round is requested for this scoped correction.

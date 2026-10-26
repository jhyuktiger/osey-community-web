# Seven-language layout refinement implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Root implements shared fixes; independent agents audit language groups and review the finished diff. Steps use checkbox syntax for tracking.

**Goal:** Find and fix actual layout, alignment and paragraph-readability defects in all seven osey.app editions on desktop and mobile.

**Architecture:** Retain the existing static Next.js locale compiler and design system. Reproduce defects against the current release, then adjust the smallest responsible component or locale-aware style rule; preserve readable text and native controls instead of hiding overflow or shrinking the whole interface.

**Tech Stack:** Next.js16.4.3, React19.3, CSS/Modules, local dictionaries, Playwright Chrome/WebKit, free existing Cloudflare Git deployment.

**Spec:** User request in this chat: verify every language's arrangement and paragraphs and fix issues; existing design context is `.impeccable.md`.

## Global constraints

- Languages: ko,en,zh-CN,ja,es,id,vi. Preserve supplied OSEY portrait/logos, source facts/numbers/dates, original-media language, canonical route/content/video IDs, device storage and search/learning functionality.
- Keep ivory/blue/navy styling, established control hierarchy, 12px footer disclosure and native access without JavaScript. No new service/dependency, payment or hosting-plan change.
- Existing feature branch is reused; historical untracked DESIGN directories are untouched. Root alone changes shared product CSS. Audits use existing loopback export; never rebuild out while a baseline matrix is running.
- Preserve failed receipts. No fake browser results, public form submissions, timeout increases or suppressed primary assertions. Public verification is fresh-context GET/HEAD only without injected state; local fixtures may exercise controls.

## Review focus

1. Long Latin UI labels at320px must wrap inside their controls with icons retaining space.
2. CJK headings and punctuation and Vietnamese diacritics must remain readable, without clipped glyphs or forced mid-word splits.
3. New module-based metadata, learning/video actions and inquiry counters must fit even where the old harness did not inspect spans.
4. Tablet/header breakpoint boundaries must not produce crowded two-column layouts or overlapping tools.
5. Intended horizontal table/filter scrolling must be distinguished from page overflow; no-JS, dark theme, language selection, saved/read states and portrait must survive.

### Task1: Record baseline and confirmed defects

**Files:** existing `scripts/verify-locale-readability.mjs`; ignored `test-results/multilingual-layout/`; scratch ledger owned by this plan.
**Interfaces:** consumes unchanged `out` at127.0.0.1:7603; produces route/locale/width/selector/screenshot/root-cause findings for Task2.
- [x] Run existing seven-language matrix across320/390/768/1440 and inspect actual full-page and lower-section screenshots, dividing CJK and Latin groups.
- [x] Review component/module styles and inspect relevant breakpoint or dynamic states omitted by the old matrix; reproduce each actionable defect with geometry and an image before fixing.

### Task2: Fix confirmed layout and paragraph defects

**Files:** smallest responsible `src/components/*.module.css`, `src/i18n/locale-typography.css` or existing component markup; only if proven needed. QA additions go in `scripts/verify-multilingual-layout.mjs` or existing readability harness.
**Interfaces:** consumes Task1 evidence; produces source fixes and semantic browser checks without changing content identity.
- [x] Record a behavioral RED for each material clipping/overlap defect and a visual before/after for paragraph/spacing polish; pin exact expected behavior rather than CSS property values.
- [x] Apply bounded reflow/width/gap/paragraph fixes, documenting the measured cause and any language-specific rule. Preserve full labels and meaningful source copy.
- [x] Verify focused cases in Chrome and WebKit on the existing or rebuilt output as appropriate; preserve failed diagnostics and distinguish harness errors from product defects.

### Task3: Final regression, independent review and publication

**Files:** plan/verification documentation, existing release scripts, ignored screenshots/raw receipts/deployment record.
**Interfaces:** final source -> seven-language static release -> local browser matrices -> exact-SHA Cloudflare -> fresh public checks.
- [x] Run `npm run build:release`, final seven-language layout matrix and focused new-feature states; inspect mobile/tablet/desktop images and dark/no-JS states. Recheck search, reading/save and portrait provenance with existing applicable checks.
- [x] Get fresh independent whole-diff review; resolve actionable findings with focused verification. Mark plan with measured outcomes and commit only owned paths.
- [ ] Push the authorized existing branch, verify successful exact-SHA deployment, inspect public language pages without state/input fixtures, close owned servers/browsers and retain a self-contained receipt. Archive/remove only this plan's scratch workspace.

Local evidence: release408tests/type/6dict1307source/1889files; Chrome Latin355/355 and finalCJK267/267, WebKit7languages269/269; focused115/115 perengine. The first CJK all-content run exposed six HomeJourney failures; a separate behavioral RED reproduced the escaped text before the CJK-only anchor fix. Initial API405/prefetch diagnostics and every failed receipt are preserved. Two independent QA-review observations were corrected without changing the browser helper deadline. Public rollout is recorded after the commit in ignored evidence, so the publication checkbox is a pre-publication snapshot.

# Search return, guide discovery and approved portrait

> **For agentic workers:** Use superpowers:subagent-driven-development with exclusive file ownership below. Root coordinates one frozen build/release and independent review.

**Goal:** Implement approved next-polish1–3 and use the newly supplied OSEY portrait, verify PC/mobile, deploy osey.app.
**Architecture:** Existing Next16.4/React19.3 static site; history-local search context, corrected guide assignments, a conditional shortcut reusing current saved filters, proportional optimized user artwork. No new package/backend.
**Spec:** User's direct implementation/deployment request following `DESIGN-IS-2026-10-18/next-polish/03-verdict.md`, plus supplied `/Users/jktiger/Desktop/portrait-grok-white-shirt-open.png` replacing Academy representative imagery.
**Baseline:** `d33705c`, current user-selected `feat/odyssey-osey-community-mvp`. Preserve both untracked audit directories and all unrelated changes.

## Constraints and review focus

- Preserve approved design/type/palette/layout, text/business/source conditions, global search ranking/aliases/limits, FAQ history and focus, guide reading/resume/start-over, Academy learning, bookmarks, source previews/OG logo, footer and free Cloudflare hosting. No unrelated audit4–5 (desktop compact comparison or search excerpts).
- New portrait is explicitly approved replacement: preserve supplied pixels/appearance/face/wardrobe; no generation, retouch, crop or distortion. Preserve old original files for history/rollback. Use original PNG privately in assets/brand and proportionate WebP in public/brand, with source hash/provenance. Home Academy card and Academy intro each show the new portrait once, centered/contain in existing reserved frames, beige matching image background and safe logo fallback. OG sharing artwork remains its existing OSEY brand image.
- Search context belongs to the originating history entry, with bounded query/valid result ID/finite scroll, retaining Next history fields. No server, local/session-storage persistence, inquiry data or public URL changes. Actual Back to a search-origin entry can restore dialog/query/selection/scroll; explicit new query wins. Escape/close must not spontaneously reopen. Fresh/deep/new entries remain normal. Modified-click/new-tab behavior, keyboard, Back/Forward and same-route FAQ hash must remain safe.
- Guide taxonomy changes only `signup-guide.topic` to `wallet` and `reading-sources.stage` to `updates`; IDs/URLs/content/dates/sources remain untouched. Other filter values/ranking/semantics remain compatible.
- Saved shortcut reuses savedIds/state.saved and appears only on mobile (existing <=900px filter breakpoint) when there are saved records. Keep filter/order/query/URL synchronization and clear/recovery behavior. >=44px targets; 320px/200% reflow, keyboard focus and last-item removal/cross-tab clear must not lose focus into a removed control. No new account/page/notification system.
- Browser tests must demonstrate original missing behavior first, not only mirror markup. Do not loosen prior numeric gates to accommodate a regression; adapt stale expected categories/active asset literals only where the approved change requires them and report explicitly.

## Task 1: Global-search return context

**Own:** `src/components/global-search.tsx`, new bounded helper `src/lib/global-search-return.ts`, its unit tests, new `scripts/verify-global-search-return.mjs`; global-search.css only if necessary, no guide/library files.

- [ ] Read installed Next history/Link docs and current FAQ history helper conventions. Reproduce query loss in current built preview before product edits.
- [ ] Add bounded per-entry snapshot with query, valid selected result and results-area scroll; merge current Next state and keep URL/history length stable while typing.
- [ ] Capture clicked/keyboard result before normal navigation; restore only on actual traversal to that origin after route focus effects settle. Guard explicit newer search, stale route/hash, Escape/close, malformed state and native dialog unavailable fallback. Do not accidentally restore on native support section navigation or overwrite FAQ history.
- [ ] Cover actual PC/mobile search→guide→Back with selection/scroll, Forward, FAQ same-page hashes, new query/clear/Escape, modified/new-tab and malformed/fresh/denied-storage flows; preserve keyboard active-descendant/focus and existing search ordering.
- [ ] Unit red→green for bounded parse/state logic; browser RED before change, final browser root after coordinated build. Run type/syntax; report `test-results/search-saved-portrait/search-implementation.md`. No build/server/commit/push by worker.

## Task 2: Library categorization and mobile saved access

**Own:** `src/data/guides.json` (two exact assignments only), `src/components/guide-library.tsx`, library.css or scoped new stylesheet; GuideFiltersPanel only if needed with explicit ownership note. Meaningful unit filtering tests plus new `scripts/verify-library-discovery.mjs`; exact affected old browser locators/fixtures only when justified.

- [ ] Pin meaningful actual-catalog filter expectations before edits: wallet includes signup and wallet checks, node stage excludes source-help, updates includes source-help. Preserve19 guide identities/content.
- [ ] Make the two taxonomy assignments, leave dates/source/business text unchanged.
- [ ] Provide quiet conditional mobile ‘저장한 가이드 N’ shortcut to existing saved-only filter; distinct accessible name from existing sidebar control, actual local counts and pressed state, no extra first-visit clutter. Honor current other filters and URL/view/order, with clear way back.
- [ ] Handle last saved removal and storage/cross-tab changes safely; preserve focus on stable visible controls. Test no-JS/desktop remain existing presentation and mobile/large text do not overflow or compress targets.
- [ ] Run unit red→green/type/syntax; record browser baseline missing shortcut and final root integration command. Report `test-results/search-saved-portrait/library-implementation.md`. No build/server/commit/push.

## Task 3: Approved portrait and asset pipeline

**Own:** asset source/provenance/new WebP under assets/brand/public/brand; portrait component(s)/feature image module; `src/app/academy/page.tsx` and its page.module.css only image adaptation; static-image-loader.ts, build-static.mjs and verify-static-export.mjs for the new served asset; affected image-name checks only. Add preparation script and focused image browser verifier as useful.

- [ ] Inspect the actual supplied image first, record dimensions/hash, byte-copy original privately; retain all old logo/portrait assets.
- [ ] Proportionally optimize to descriptive `osey-white-shirt-open` asset without crop/recolor/retouch/generation. Update served responsive variants and loader/build verification; preserve static-only export/original-byte checks and unchanged OG artwork.
- [ ] Home Academy card and Academy intro use new photo, existing dimensions reserved, contain/center, matching quiet beige, same descriptive alt and safe original OSEY logo fallback. Do not move existing title/buttons/search/mobile copy order or repeat photo on one page.
- [ ] Verify source/output/provenance/ratios and new optimized URLs, actual load/failure fallback, no layout jump/overflow, 320/390/1440px light/dark. Update only stale image literals to new expected approved active asset; keep old-original protection.
- [ ] Read installed Next image docs; type/syntax/asset checks only until root builds. Report `test-results/search-saved-portrait/portrait-implementation.md`. No build/server/commit/push.

## Root integration and release

- [ ] Independent task reviews and combined review; record rulings/review loops and preserve failures. Inspect new portrait's actual normal-size rendering.
- [ ] One coordinated `npm run build:release` on frozen product source, new Chrome/WebKit browser suites plus relevant existing search/FAQ/library-return/learning/image/mobile regressions. No unrelated legacy guide nativeBack/table-hint/RSC changes or weakened gates.
- [ ] Record scope/results/screens/limits in docs47; commit only task files on existing branch, push authorized Git→Cloudflare Builds, verify public change identity/actions/images PC/mobile and save screenshots. No new token or paid hosting.

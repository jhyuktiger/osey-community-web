# StockFi discovery, search and reading return implementation plan

**Goal:** Ship the three approved follow-up fixes: direct discovery, Korean search aliases and return to the originating StockFi reading.

**Architecture:** Reuse the existing Project group and Home text-link styling. Add explicit authored StockFi aliases and a narrow structured internal-origin link/return helper. Existing guide-list, checklist, reading state, video and inquiry behavior remain authoritative.

**Tech stack:** Existing Next16.4/React19, CSS Modules, seven-language static source compiler, native Playwright Chrome/WebKit. No dependencies or paid services.

**Approved scope:** The user's 2026-11-08 approval of recommendations1–3 from the read-only StockFi audit. Recommendations4–5 (Academy result video identity and remaining guide-count label) are separate work.

## Constraints and failure modes

- Preserve approved OSEY photos/brand bytes, current colors, hero actions, 01→02→05 beginner sequence, existing eight lesson IDs and nine public video records.
- Keep all seven languages, exact typed query, topic/category, saved guides, reading marks, native Back and established safe return validation.
- No arbitrary origin URL may become a return destination. Unknown, duplicated, malformed, encoded-alias or cross-content origin tokens fail closed to the normal existing guide return.
- A localized guide must reconstruct a same-language known destination; private/unrelated query data must not be copied into a return or email reference.
- Authored search aliases must not broaden all Korean whitespace matching or fabricate an excerpt. Unknown qualifiers and exact episode-number searches remain restrictive.
- Maintain44px touch targets, focus visibility, menu dismissal, narrow-screen wrapping and language-sheet behavior.
- Wording MCP and Claude Code independent review remain paused.

## Task1: restrained direct entries

Files: `src/components/header.tsx`, `header.module.css`, `src/app/page.tsx`, new Home shortcut component/style and focused SSR/navigation tests.

- [ ] Pin missing Project/Home StockFi entry with a failing real-render test.
- [ ] Add `StockFi 소개` under the current Project group in PC/mobile. Keep canonical header href and correct Project active state.
- [ ] Add one Home reading row after existing video/recent-reading rows, with `id="home-stockfi"`; use `ProjectGuideLink` from task3.
- [ ] Confirm existing hero/search/portrait ordering, mobile menu close and current navigation destinations remain intact.

## Task2: shared authored Korean aliases

Files: `src/data/stockfi.ts`, `src/data/academy.ts`, `src/lib/academy-search.ts`, `src/lib/global-search.ts`, scoped `guide-filters.ts` and matching-update logic, focused search tests.

- [ ] Reproduce Academy `스톡파이` and both-search `미국주식` misses in a failing test.
- [ ] Share explicit `StockFi`, `스톡파이`, `미국 주식`, `미국주식` aliases between the new reading and StockFi guide.
- [ ] Use the same reading-update matcher to retain `#stockfi-update` for alias hits. Preserve exact query/category in the returned list URL.
- [ ] Check all seven compiled locale paths, no alias-only fabricated excerpt, old episode search and unknown-qualifier rejection.

## Task3: safe originating-reading return

Files: `src/components/project-reading-update.tsx`, `guide-return-link.tsx`, new `ProjectGuideLink` and focused structured-origin helper/tests.

- [ ] Reproduce Academy08 → StockFi guide → explicit return falling back to the library.
- [ ] `ProjectGuideLink({guideId,className,children})` captures only bounded structured known origins: Home, About, Academy list and Academy08 StockFi reading. It retains supported Academy query/category and nested list origin.
- [ ] `GuideReturnLink` recognizes this context only for the intended StockFi guide and labels the destination accurately. Other library/checklist behavior and direct-entry fallback remain unchanged.
- [ ] Test malicious/duplicate/unknown/malformed origins, locale rebasing, list/reading query preservation, direct entry, related-guide/library/checklist regressions and canonical inquiry metadata.

## Integration and deployment

- [ ] Add only the new authored labels to the existing six foreign dictionaries; preserve every pre-existing value and paragraph.
- [ ] Run targeted red/green tests, then `npm run build:release` (content, full unit suite, typecheck, isolated seven-locale export and approved image checks).
- [ ] Native Chrome/WebKit: Project menu/Home entry, Korean queries, StockFi reading anchor, explicit origin return, Back/refresh/language change, saved/read state and unchanged old video route. Cover PC1440, mobile390, KO/EN320 dark, and all seven language link/return paths.
- [ ] Use isolated profiles with DNT/GPC; block API/media/third-party mutations, email and clipboard actions. Preserve any failure evidence; do not hide errors or increase timeouts.
- [ ] Commit only task files, push the existing deployment branch, verify fresh public markers and bounded PC/mobile live flows. Leave historical untracked folders untouched.

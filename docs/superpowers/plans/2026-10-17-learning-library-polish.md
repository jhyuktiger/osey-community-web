# Learning completion and mobile library polish

User-approved priorities4–5 from the full-site follow-up; baselinee972a10, existing feat/odyssey-osey-community-mvp checkout and Cloudflare Git release. No repeated design/deploy approval needed.

## Scope

1. Academy all-eight-read CTA becomes 참여 전 확인 목록 읽기→/start#participation-checklist. Preserve every reading/resume state, first-story/list links, storage keys and manual reading semantics. Lastlesson already has the correct destination.
2. At<=600px guide-library toolbar uses count on first row and recent/sort/view controls together on second row at default text size; enlarged text may wrap to keep selected labels readable. Preserve DOM keyboard order and desktop layout. Consolidate topic/stage, hide repeated type/stage paragraph only on mobile, compact row padding/gap, raise date/time to13px, retain full bookmark text and44px targets.

## Files/ownership

- Academy worker: components/academy-resume.tsx and the two existing academy entry/resume verification expectations.
- Library worker: components/guide-library.tsx and library.css mobile-scoped rules.
- Root: scripts/verify-learning-library-polish.mjs, docs/40-learning-library-polish.md, integration and release.
- Preserve unrelated untracked DESIGN-IS artifacts; no image, dependency, account/API/payment/paid-settings changes. No task1–3 redesign.

## Checks and completion

- [x] Original Academy completion expectation updated first; old static3001 failed to find new link as expected. Original320px toolbar fails same-row recent/sort/view check as expected.
- [x] Independent source review; inspect style specificity, keyboard order, card/list, enlarged text, complete→checklist→back and undo to7read.
- [x] npm run build:release, then freeze out for Chrome/WebKit focused checks1440/390/320 +dark/no-JS/200%text.
- [x] Existing Academy entry/resume and guide mobile filters/return plus public search/learning regression checks appropriate to changed behavior.
- [x] Inspect PC/mobile screenshots and source asset hashes. This is browser viewport testing, not a physical iPhone claim.
- [ ] Commit only related files, push selected branch; confirm public markers and rerun focused live Chrome/WebKit +retained publicUX. Store final evidence under ignored test-results/learning-library-polish/.

No broad refactor, new views/filters or automatic reading certification. Use current theme tokens, avoid global styles affecting FAQ/inquiry or guide detail. Both tasks are bounded approved refinements; the existing build/deploy method remains.

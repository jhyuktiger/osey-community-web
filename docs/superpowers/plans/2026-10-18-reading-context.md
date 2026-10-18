# FAQ return, restored reading and metadata implementation plan

**Goal:** Implement the user's approved follow-up priorities1–3 and deploy to osey.app.
**Spec:** `DESIGN-IS-2026-10-18/site-followup/03-verdict.md` priorities1–3 plus the user's explicit implementation/deployment request.
**Baseline:** `6043cd0`, current user-selected `feat/odyssey-osey-community-mvp`; existing audit folders remain untouched by product work.

## Constraints

- Preserve current design, OSEY original portrait/contain/fallback, logos, home1–4, search, guide/library/Academy return and local learning/bookmarks, source/financial conditions, footer, inquiry email behavior, free static hosting.
- No new dependencies, generated media, account permissions or financial actions. Do not implement audit4–5 (About topic navigation or source/recency label changes).
- FAQ browsing context is limited to bounded search term, allowed category and open question IDs. Keep it on this browser; do not store inquiry text or send anything to a server. Preserve Next history state, deep FAQ hash/search focus and honest JavaScript-disabled behavior.
- Reading notice/start-over appears only following actual saved-position restoration; preserve user input, hash and native Back precedence. Start-over cancels pending old saves, clears only the current guide's reading position and focuses the beginning. Preserve all other reading/learning records. Storage denial must remain safe.
- Typography: only affected Academy/About secondary labels and desktop guide date/read-time metadata; preserve current mobile13px metadata, layout/wording/assets.

## Tasks and ownership

1. **FAQ implementation agent** owns `faq-panel.tsx`, a small FAQ history helper if needed, meaningful helper tests and `scripts/verify-faq-return.mjs`. Capture baseline failure for query/category/open restoration, then implement. Cover Back, deep FAQ/hash focus, filter reset, malformed state and denied storage where applicable.
2. **Reading implementation agent** owns `guide-reading-nav.tsx/.css`, `guide-reading-position.ts` and its tests, `scripts/verify-guide-resume-feedback.mjs`. Capture baseline missing notice/start-over; cover actual restore vs fresh/Back/hash/user-interrupted entry, current-guide-only clear and subsequent reopen.
3. **Typography implementation agent** owns a scoped stylesheet and layout import if needed, `library.css`; no functional modules. Baseline/final computed values and PC/mobile screenshots, no tests mirroring reversible CSS.
4. Root integrates independent source review, runs one release build and focused Chrome/WebKit browser verification, existing publicUX/search/learning/return checks appropriate to touched flows. Known historical guideBack/table-hint/RSC limitations are not silently converted into passing suites or fixed incidentally.
5. Record actual tests/screens/limits, commit only task files, push the same branch through existing Cloudflare Git Builds, verify public content, actions, PC/mobile and images.

Workers do not build/export concurrently or commit/push; root owns release coordination. Product edits are isolated by file ownership; one independent reviewer checks the combined frozen diff before release. No approval question is needed for this already authorized scope.

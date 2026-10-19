# Mobile Filters and Inquiry Flow Implementation Plan

> **For agentic workers:** Use subagent-driven-development for the two independent UI changes and a fresh read-only review before release.

**Goal:** Reduce mobile library filter height and make inquiry writing begin with a real question while preserving six-language design, assets, URLs, search and learning.

**Architecture:** Reuse current filter state/URL logic and native selects on compact screens; retain desktop choices and disclosure/results action. Start the inquiry body empty with a localized example placeholder, preserve automatic topic subject/custom drafts, validate both email and copy actions, keep optional situation and manual mailto behavior. No server submission, persistence or dependencies.

**Tech Stack:** Next16.4 static export, React/TypeScript, CSS Modules, existing locale compiler and Chrome/WebKit verification.

**Spec:** User-approved priorities4–5: mobile filter organization and inquiry writing flow. Existing design context is .impeccable.md.

## Global Constraints

- Preserve approved photo/logo bytes, business values, routes, content IDs and learning/bookmark keys.
- Six language editions retain labels/readability at320/390/1440px; new copy is translated via existing dictionaries or shared i18n components.
- Keep filter state, selected values, counts, saved/recent/search/sort, deep links, Back and empty-state recovery behavior.
- <=900px stage/topic become two labeled native48px selects; PC retains current button list. Keep mobile filter collapse/count/results-focus pattern.
- Required inquiry body starts empty. Placeholders/examples never enter mailto/copied text. Topic change never overwrites user body or custom subject.
- Email and copy validate blank/whitespace title/body and focus first invalid field. Keep optional situation, copy pending/success/error, encoding, fixed recipient and no-JS fallback.
- Inquiry text is neither saved nor sent from the site; only explicit mailto/copy handoff, no real outgoing email or clipboard during tests.
- Use same approved branch and free Cloudflare Git deployment; preserve unrelated DESIGN-IS directories.

## Review Focus

- Native-select accessibility/height, long ES/ID labels, collapsed filter results visibility, source URLs and desktop/mobile focus recovery.
- Subject/body editing order, topic switches, empty/whitespace validation, optional situation, special characters and mailto/copy parity.
- No hidden duplicate focusable controls, no-JS honest fallback, no mobile overflow and no new private-data persistence.

## Tasks

- [x] Add focused failing browser regressions against current3003 export for compact filters and empty inquiry body.
- [x] Implement responsive filter controls with unchanged state/URL/filter semantics and responsive focus handling.
- [x] Implement direct inquiry writing with localized placeholder and shared validation for email/copy; update relevant existing contract tests.
- [x] Run unit/type/locale/release checks, targeted Chrome/WebKit desktop/mobile regressions and source/screenshot review.
- [ ] Commit only this task, push approved branch, verify public rollout and save screenshots/release evidence in test-results/filter-inquiry-flow/.

# Clear explanatory copy implementation plan

> **For agentic workers:** Follow the existing scoped assignments, review the combined diff, then verify before publication. This is an authorized editorial correction to the established site.

**Goal:** Remove repeated definitions and formulaic question headings, so the existing educational content reads like deliberately edited prose.

**Architecture:** Edit existing authored copy and six translation dictionaries. Keep IDs, destinations and state keys; preserve old renamed titles as search-only aliases. The shared summary renderer may omit an example when it adds no information. No redesign or new service.

**Tech stack:** Existing Next.js 16.4.3 static export, React, seven locales and Cloudflare deployment branch.

**Spec:** User's Academy 01 screenshot and request to remove repeated wording and unnecessary question framing; editorial principles described in chat. Baseline `b8acb636f8f20373461803aa72a7654e9a9741fd`.

## Constraints and review focus

- Preserve photographs, layout, blue/Bitcoin yellow, media files, Worker range delivery and billing configuration.
- Preserve factual numbers/dates/conditions/source links, the November 8 policy, independent learning state and 01→02→05.
- Keep actual FAQ questions, quiz questions and published video names. Rewrite explanatory headings only.
- State each definition once within its section. Put source qualifications and current-availability checks in their appropriate note, without claiming planned services or targets are achieved.
- Keep independent-page introductions where a direct-entry visitor needs context.
- Keep exact old-title questions searchable after renaming; aliases belong to search text, not authored excerpts.
- Do not run external wording MCP or Claude Code review. Native owned-site QA and independent Codex review remain allowed.

## Task 1: Academy reading summaries

**Files:** `src/data/beginner-learning-summary.ts`, `src/components/beginner-learning-summary.tsx`, `src/data/node-learning-summary.ts`, `src/components/ui.tsx`, `src/app/academy/[id]/page.tsx`, `src/data/lesson-self-check.ts`.

- [x] Remove OSEY self-description from lesson 01's project explanation, combine project/service roles and use a distinct concrete example.
- [x] Use direct explanatory titles for 01/02/05/07/08; retain published video titles.
- [x] Make `example` optional, omit lesson 07's repeated definition, and render no empty example section.
- [x] Retain 07's V5 interpretation and different headquarters description in searchable detail notes, with all source identifiers preserved.
- [x] Retain 08's targets-versus-results and share-rights qualifications.
- [x] Align lesson 01's quiz with the revised OneAI explanation and omit the repeated generic source qualification only where a specific summary scope is already present; preserve citation links and other-page defaults.

## Task 2: Consistent explanatory titles

**Files:** `src/app/start/page.tsx`, `src/app/about/page.tsx`, `src/data/guides.json`, `src/data/bitcoin-academy.ts`, `src/data/bitcoin-study-guides.json`, `src/data/bitcoin-study.ts`, `src/data/content.ts`, `src/lib/global-search.ts`.

- [x] Rewrite the three Start explanation titles and repeated concept wording, two guide titles and one guide subheading, and two About phrases.
- [x] Rename seven Bitcoin base lesson titles, one base subheading and eighteen topic titles. Preserve their bodies/quizzes/sources exactly.
- [x] Add optional search aliases for old titles to the existing models and index; do not display aliases as teaching copy.
- [x] Filter absent optional summary text from excerpt sources.

## Task 3: Localization and verification

**Files:** Six existing dictionaries; existing summary/search regression tests; a small legacy-title search regression if required.

- [x] Add natural translations for exact new source strings, keeping old keys and source qualifications.
- [x] Update brittle old-copy assertions to verify semantic safety, source preservation and old query destinations; do not remove meaningful checks to pass tests.
- [x] Verify source/data preservation, existing FAQ and quiz questions, no untranslated keys and native 320/1440px layout for seven locales.
- [x] Use bounded native reading checks: screenshot section on mobile, technical details and no empty examples, FAQ/quiz preserved, search aliases and beginner continuation. Wait for real hydration/route DOM commits rather than repeating earlier rapid-traversal fixture races.
- [x] Run independent review and `npm run build:release` once final copy is stable.
- [ ] Commit only task files and publish through the existing branch; confirm exact-commit Ready/100% and public reading/search checks. Save private publication and screenshot receipts.

Pre-publication result: final release-published.log passes 628 tests, typecheck, six-locale source coverage and 3,184 exported files. Native acceptance combines the 28-case campaign and bounded fixture-timing retries; a final citation whitespace-only change has two additional 320/1440px checks. Earlier fixture diagnostics remain preserved. The exact deployment/public acceptance is recorded privately after publication.

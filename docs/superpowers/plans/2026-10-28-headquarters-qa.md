# Headquarters Q&A Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Integrate 98 headquarters questions as 80 source-linked, readable answers within OSEY's existing learning and help flows.

**Architecture:** Preserve the PDF and source mapping outside translated product prose. A shared FAQ catalog combines the edited headquarters answers with site-only help and resolves the original 20 FAQ identities as aliases. Help, search and related-question links consume the same catalog.

**Tech Stack:** Next 16.4.3, React 19.3, TypeScript, existing CSS tokens, static seven-locale export, node:test and Playwright.

**Spec:** `docs/superpowers/specs/2026-10-28-headquarters-qa-design.md`

## Global Constraints

- 80 headquarters answers; every one of the 98 source IDs assigned exactly once; circuit-breaker questions stay separate.
- Original PDF and provenance remain Korean originals; authored explanations are translated into en, zh-CN, ja, es, id and vi.
- Preserve all 20 legacy FAQ fragments, old inquiry contexts, lesson/video IDs, approved artwork, reading/bookmark state and existing policy dates.
- No execution of purchases, staking, wallets or account lookup; no new telemetry or external messaging.
- Existing source has no tracked product changes; work in the current feature checkout and preserve untracked design-audit directories.
- Never claim financial/current operating facts beyond the supplied evidence. Keep uncertainty and essential conditions with the answer.

## Review Focus

- Legacy FAQ anchors entered with active filters must reveal the intended answer and restore Back state.
- All reward types must retain their own fee rules; principal, reward withdrawal and swap fees must not be conflated.
- A source conflict must not silently become an executable/current rule or a guaranteed return.
- The locale compiler must not translate or rewrite original PDF/provenance bytes.
- Featured browsing must not prevent direct, no-JavaScript or search access to the full catalog.

### Task 1: Source-linked editorial content

**Files:** Create `src/data/headquarters-faqs.json`, `assets/content/headquarters-qa-provenance.json`, `tests/headquarters-content.test.ts`.

**Interfaces:** Each headquarters answer has `{id, group, q, a, detail?, caution?, aliases, sourceIds, sources, related, lessons, featured?, status?}`. `id` begins `qa-`; `sources` are `{chapter:number, number:number, page:number}`. `sourceIds` are retained `hq-CC-NN` identifiers. `status` is `document|planned|check`. Groups are `프로젝트`, `OneAI·구독`, `가입·구독`, `노드`, `ODS·채굴`, `스테이킹`, `추천·VIP`, `상장·계획`.

- [x] Write and run a failing test requiring 80 questions, 98 unique source assignments, 8 featured questions, valid source pages 1–20 and distinct circuit-breaker answers.
- [x] Use `/tmp/osey-100qa-research/questions.json` and `clusters.json` to author concise Korean explanations, retaining all material conditions, figures and uncertainty. Split the pending circuit-breaker cluster into two.
- [x] Preserve the extracted source records and mapping in provenance outside `src`. Ensure aliases contain the original question wording, never the original answer as translated prose.
- [x] Test the concrete exceptions: 100 USDT does not include a node; linear principal release vs early termination; USDT referral reward exception; October25/November20; OneAI first-year/paid-renewal conditions; post-listing equity.

### Task 2: Canonical catalog, search and help browsing

**Files:** Create `src/data/faq-catalog.ts`, `src/components/headquarters-questions.module.css`; modify `src/data/content.ts`, `src/components/faq-panel.tsx`, `src/lib/faq-browse-state.ts`, `src/lib/global-search.ts`, `src/lib/inquiry-context.ts`; test `tests/headquarters-catalog.test.ts` and affected existing tests.

**Interfaces:** `SiteFaq` extends the editorial fields with `legacyIds?:string[]`. Export `faqs:SiteFaq[]`, `resolveFaq(id:unknown):SiteFaq|null`, `getRelatedFaqs({guideId?,lessonId?},limit=3):SiteFaq[]` from the catalog. `resolveFaq` accepts only published stable IDs and exactly `faq-1` through `faq-20` aliases, rejecting arbitrary identifiers. Search accepts legacy raw FAQ input for existing callers while preferring an explicit `id`.

- [x] Write failing tests for canonical identity, legacy address resolution under reordered input, no duplicate search results, every source alias searchable, strict malformed input rejection and browse restoration of new IDs.
- [x] Map overlapping old FAQ to canonical answers; preserve site-only help. Preserve old inquiry title/topic/URL semantics for all original IDs.
- [x] Implement default eight featured answers with visible short answers/conditions, all/topic/search browsing, related guide and PDF page links. Preserve old fragments, native details, focus and Back handling. Without JavaScript, expose the full catalog through native disclosure.
- [x] Update global search to use canonical IDs and only one result per answer; index authored answer/detail/caution/aliases, never schema keys.
- [x] Verify direct fragment navigation (new/legacy), actual React rendering, original FAQ history tests and no duplicate DOM IDs.

### Task 3: Source PDF and existing learning integration

**Files:** Add `public/sources/odyssey-headquarters-qa-2026-10.pdf`, its WebP preview; extend `src/data/resource-previews.json`, `src/data/resources.ts`, `src/components/source-pdf-link.tsx`. Update `src/data/guides.json`, `src/data/participation-checklist.ts`, `src/data/beginner-learning-summary.ts`, `src/data/node-learning-summary.ts`; create related-question component and use in Academy/guide pages. Update applicable source tests.

**Interfaces:** Related-question component consumes catalog `getRelatedFaqs`, links to `/support#<canonical-id>` and never duplicates answer bodies. Resource ID is `headquarters-qa`.

- [x] Write and run failing checks requiring a third PDF with exact source hash and related-question links for existing guides/lessons.
- [x] Copy original PDF bytes and render a compact first-page WebP. Register verified page count/bytes/hash/dimensions, retaining the two existing resources unchanged.
- [x] Replace stale blanket unknown statements only where the new source is explicit. Add dated headquarters context, principal/reward/fee distinctions, policy-period boundaries and source references.
- [x] Insert related questions after existing explanatory content without altering stable section numbers, learning/video maps or progress semantics.
- [x] Verify the new resource and source links, key updated copy, valid guide/lesson references and unchanged artwork/video inventories.

### Task 4: Translation coverage

**Files:** `src/i18n/messages/{en,zh-CN,ja,es,id,vi}.json`.

- [x] Run the actual source catalog collector; obtain missing keys for each dictionary.
- [x] Translate all new authored UI and answer strings, preserving IDs, variables, numbers, qualifiers, source dates and conditions. Preserve all previous dictionary entries.
- [x] Verify coverage through `scripts/verify-locales.mjs`; exercise the real locale compiler, numeric tokens, canonical/legacy links and Korean-source language cues.

### Task 5: Release verification and review

**Files:** Add `scripts/verify-headquarters-qa.mjs`, verification record and README changes.

- [x] Run affected unit tests, full `npm test`, typecheck and `npm run build:release`.
- [x] Start the local static preview and exercise featured/all/topic/search, direct new/legacy URLs, Back restoration, inquiry handoff, source-page links, related-question routes, no-JavaScript, 320/390/1440px and light/dark in Chromium and WebKit.
- [x] Inspect screenshots and run targeted accessibility checks; fix material failures and rerun only affected checks before a final complete release check if source changed.
- [x] Obtain independent whole-diff content/code review, resolve findings, document evidence and actual limits. Keep the approved scope and current operating deployment process.

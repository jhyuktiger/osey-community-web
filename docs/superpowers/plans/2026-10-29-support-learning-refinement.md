# Support and Academy refinement implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development task-by-task. Steps use checkboxes for tracking. Fresh implementers work sequentially; root owns integrated browser QA/release and independent review gates.

**Goal:** Improve FAQ answer discovery, compact support entry, final-video next action and plain EP07/08 reading without changing content identities or existing features.
**Architecture:** Keep current eligibility and stable-partition FAQ search results; reshape existing support markup/styles with native disclosure; add a terminal link; extend existing beginner summary data. Reuse current seven-language compiler, storage and static hosting.
**Tech Stack:** Next16.4.3, React19.3, CSS Modules, existing dictionaries, Node test runner, Playwright Chrome/WebKit.
**Spec:** docs/superpowers/specs/2026-10-29-support-learning-refinement-design.md; approved four-item chat proposal.

## Global Constraints

- Languages ko/en/zh-CN/ja/es/id/vi; preserve ivory/blue/navy, supplied portrait/seal and logos. No dependency/service/paid-plan change.
- Preserve current query eligibility, numeric/exclusion semantics, category filters, all90 stable FAQ identities/aliases,19 guide IDs,8 reading IDs and9 published video order. Preserve source PDF links, policy facts/dates and local reading/bookmark state.
- Existing authorized feature branch is reused with a clean tracked baseline a9adbf8. Historical untracked DESIGN directories are untouched. Only owned paths may be staged. Root alone builds out/ and publishes after verification.
- Local active fixtures only; public verification blocks API/mutations/telemetry/external media and does not inject page state or submit forms. Preserve failed receipts; no inflated coverage claims.

## Review Focus

1. Queries with numbers, negatives, unknown terms or translated aliases retain identical eligible results; blank/category browse retains original order (Task1).
2. FAQ filter restore, native hash entry and no-JS reading must remain accessible when topic controls are folded; no hydration hide/show jump or duplicated focus targets (Task2).
3. Long translated labels must fit320/390/768/1440 with44px controls; date context and email entry remain discoverable (Task2).
4. Terminal CTA must follow final-publication identity, not readingID or a hardcoded assumption of only8 videos; nonterminal publications and learning returns remain unchanged (Task3).
5. Plain summaries must preserve Token scope ambiguity, planned/current distinction and original dense paragraphs/source pages in all7 editions; no implied investment/payment guarantee (Task4).

### Task 1: Prioritize direct FAQ matches without changing membership

**Files:** new src/lib/faq-search-order.ts and tests/faq-search-order.test.ts; modify src/components/faq-panel.tsx.
**Interfaces:** consumes already-eligible SiteFaq[] and query:string; produces `prioritizeFaqSearchResults<T extends {id:string;q:string;aliases:readonly string[];legacyIds?:readonly string[]}>(results:readonly T[],query:string):T[]`. Preserve identities/order within each tier. Component retains its current predicate unchanged then calls helper. No new runtime catalog import in helper; existing matchesQuery and exact recognized intents may be reused.
- [x] RED: real catalog `출금` directly named reward/principal answers precede the three incidental matches; blank preserves order; inputs not mutated. Assert same membership as old predicate for category/query matrix including exact complete questions, numeric/negative qualifiers, no-result and representative translated q/aliases.
- [x] Implement stable direct-first partition: q/aliases matching the complete query OR already recognized intent IDs/legacy IDs first; everything else after. Never broaden eligibility.
- [x] Run targeted Node tests and typecheck. Task review checks spec+quality and membership evidence. Do not commit/stage/push; root integrates reviewed owned diff.

### Task 2: Compact help entry and fold secondary topic tools

**Files:** src/app/support/page.tsx, support.module.css; src/components/faq-panel.tsx, headquarters-questions.module.css; six src/i18n/messages/*.json only for changed strings. Tests: root integrated browser harness; relevant existing headquarters QA.
**Interfaces:** consumes unchanged FaqPanel query/category/view/open/restore identities plus Task1 helper. Produces compact existing support entry, one native disclosure wrapping topic controls with selected category visible in summary and no duplicated controls. Keep default closed on initial server HTML for stable mobile first paint; desktop may use the same disclosure. Existing view buttons stay reachable. Source date context stays nearby. No new viewport-dependent state or extra filter storage.
- [x] Root records old-out first question >1000px and RED layout objective: at390 first question title document top<=800px, category controls folded but recoverable, all existing anchors work. Use native details and keep no-JS FAQ fallback.
- [x] Implement smallest scoped markup/CSS/copy change; avoid unrelated fonts/tokens. Shorten Japanese display title naturally (e.g. existing key value `気になることを確認`), no global word-break change. Update required six translations for new source strings, preserve untouched dictionary values.
- [x] Root checks320/390/768/1440 seven editions, disclosure/selection/reset, hash/Back, keyboard/no-JS and email anchors. Fresh task review beforeTask3. Implementer may run targeted checks but never rebuild out/ or publish.

### Task 3: Visible final-video participation destination

**Files:** src/components/academy-video-navigation.tsx/.module.css, existing relevant component/navigation unit test or new tests/academy-terminal-action.test.ts. Reuse existing translated `참여 전 확인 목록` key.
**Interfaces:** consumes getPublishedVideoNeighbors(lessons,id); only no-next terminal exposes `/start#participation-checklist` using normal localized Link rendering. Existing list and summary links remain.
- [x] RED: actual rendered final-publication player/footer contain visible checklist link, earlier/supplement neighbors do not become terminal, existing hrefs retained.
- [x] Add one restrained primary terminal next-action with44px minimum and wrapping for long language labels. No automatic navigation/completion or reading/video renumbering.
- [x] Run targeted unit/continuation tests. Root browser checks final9-step publication/reading behavior, terminal both placements and language prefixes. Task review beforeTask4. Do not stage/commit/build/push.

### Task 4: Extend plain reading openings to07/08

**Files:** src/data/beginner-learning-summary.ts, six dictionaries; tests in existing beginner/academy/headquarters content suite as appropriate. Reuse BeginnerLearningSummary without new component if sufficient.
**Interfaces:** add07/08 BeginnerLearningSummaryCopy {title,answer,example,scope}. Existing LessonPage sees the data and moves unchanged lesson.points/summary under its existing technical disclosure. Original src/data/academy.ts strings stay untouched. Related FAQs, original PDF links and state IDs stay unchanged.
- [x] RED:07/08 plain summaries exist, plain title/answer/example/scope retain specific source distinctions; original dense lesson text remains unchanged/available through actual render. Tests of existing token-hub scope/headquarters semantics remain green.
- [x] Draft short natural Korean and faithful six-language values:07 separates user AI service/computer resources/uncertain Token scope;08 separates growth/merger plan from current achievements and share rights. Retain original terms in scope/detail; no invented meaning or certainty.
- [x] Run targeted content/localization/type checks. Fresh task/content review; root final7-language Chrome/WebKit geometry, opened source text, existing search/read/save/inquiry regressions and image provenance.

### Task 5: Integrated release and exact publication

**Files:** root QA scripts/report/documentation/package script only as needed; ignored test-results/support-learning-refinement and owned scratch ledger.
- [x] npm run build:release; relevant existing headquarters/video/learning checks plus focused new behaviors on loopback in Chrome/WebKit. Inspect actual PC/mobile/dark/no-JS screens; do not rerun unrelated full content matrices without a reason.
- [x] Independent whole-diff review (most capable available reviewer), one bounded fix wave and scoped recheck if needed. Diff-check and explicit owned-file staging.
- [ ] Commit/push existing authorized branch, confirm exactSHA Cloudflare success and real public7-language layouts via passive guard. Close own servers/browser; archive own scratch with hashes; leave other artifacts alone. Final concise Korean with live link and actual verification limits.

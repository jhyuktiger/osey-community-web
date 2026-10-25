# Learning / Library / Inquiry Refinement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Use checkbox steps; root integrates and alone commits/pushes.

**Goal:** Implement the three approved refinements: Academy video/reading shortcuts, compact mobile library tools and deep-list return links, and explicit inquiry requirements.
**Architecture:** Keep native in-page anchors, existing state/search/progress resolvers, static six-locale compiler and all approved images. Small component/CSS/copy changes only; no dependencies or backend changes.
**Tech Stack:** Next16.4.3 / React19 / TypeScript / CSS modules+current library CSS / Cloudflare static Worker.
**Spec:** User approved items1–3 from the post-theme-control audit. Evidence DESIGN-IS-2026-10-24/post-theme-control/01-evidence.md E2/E3/E4; item4desktop form rebalance is excluded.

## Global Constraints
- Preserve ivory/blue/navy design, current OSEY portrait+Academy seal, logos, main home CTA positions, search data and all learning/return/bookmark state.
- Preserve KO/EN/zh-CN/ja/ES/ID labels with correct dynamic counts; controls at least44px; no horizontal overflow at320/390/1440.
- Native anchors must work without JavaScript; keyboard focus and reduced-motion behavior remain correct. No floating overlay or new automatic scrolling.
- No analytics/presence/account/hosting-plan changes, fake progress/popularity, email send/clipboard fixture on public site, new paid service or dependencies.
- Root uses existing authorized clean feature/deployment branch in place; prior DESIGN-IS/private reports remain untouched/untracked. Root only stages explicit task files and pushes existing branch, never force.
- Active fixtures loopback only with DNT/GPC and blocked metrics/mutations/media. Public acceptance is passive GET/HEAD plus menu/anchor inspection in disposable contexts.

## Review Focus
- Academy native jumps retain existing q/category and the primary resume/complete action, and target correct headings below sticky header.
- Library return to search retains q/stage/topic/sort/view/saved/recent, result return and storage state; no observer/floating-bar layout jitter.
- Long translated labels wrap at320 without reducing touch targets, hiding search/filter/view actions or breaking native mobile selects.
- Required subject/body semantics match current custom validation and manual mailto/copy behavior; optional details remain optional and auto-title marker is truthful after manual editing.
- No-JS/denied storage/manual and system theme all retain honest usable state, original logo/photo and inquiry guards.

### Task 1: Academy browse shortcuts
**Owner:** fresh implementer; owns Academy-specific components/CSS/i18n helper only.
**Files:** src/components/academy-resume.tsx/module.css; src/app/academy/page.tsx/page.module.css; src/components/published-video-list.tsx only heading focusability; new Academy browse component/helper/module if justified.
**Interface:** expose `nav[data-academy-browse]` with two native anchors to `#academy-published-videos-title` and `#curriculum-title`; counts derived from getPublishedVideos(lessons).length and lessons.length, not hardcoded. Korean visible labels ‘공개 영상7편’ and ‘학습 가이드8편’ with natural spacing. Other locales use localized plural/count labels. Keep resume actions unchanged; replace the existing single ‘학습 목록 보기’ anchor rather than retaining a duplicate. Remove the redundant hero AcademyCountSummary sentence now covered by these two dynamic links. Both heading destinations tabindex=-1 and scroll margin consistent with current sticky header.
- [x] QA baseline missing two-anchor nav fails before implementation.
- [x] Implement native compact quiet links near the resume CTA; preserve portrait/hero/primary action and existing latest shortcut.
- [x] Typecheck and focused browser jump/locale/resume/no-JS verification after shared build.
- [x] Fresh spec+quality review, record root commit later.

### Task 2: Mobile guide tools and return
**Owner:** root. **Files:** src/components/guide-library.tsx, src/components/library.css, new small localized return-link component if needed.
**Interface:** `[data-guide-tools-return]` native anchor href='#guide-search', rendered in normal flow after the sixth/twelfth result when more results remain (at most two intermediate links), and once at end for a long list; CSS visible only <=900px. Three total links for19 results; no interstitial for<=6results. Return links preserve URL query and native input focus; no counter/reset mutations. Use locale='ko' so static compiler swaps supported locale at build.
- [x] QA baseline missing returns +mobile first result y537px captured before edits.
- [x] Compress mobile-only search/helper/toolbar spacing while retaining all labels, filter disclosures, count, sort and both view controls. Target at least20px less top stack on fresh390 viewport, without smaller touch targets or hidden controls. Desktop unchanged.
- [x] Add quiet inline return links separated from article semantics; no whole-results wrapper keys or result IDs changed.
- [x] Verify actual jump/focus/query, late return/result focus, saved filters, empty state, desktop view and320/390 translated layouts.

### Task 3: Inquiry required and automatic title guidance
**Owner:** fresh implementer after Task1; owns inquiry-composer.tsx/module.css and five foreign message dictionaries.
**Interface:** subject input and body textarea have required +aria-required true; body visible label includes localized ‘필수’. Expanded subject label marks required. Optional situation retains current semantics. Subject summary adds compact ‘자동 입력’ only while subject equals defaultSubject(topic); existing `[data-inquiry-subject-preview]` remains exact subject text. After manual edit marker disappears. No new long paragraph/panel. `data-inquiry-auto-subject` marks the small status. Use existing manual validator; no form submission/email auto-send.
- [x] QA baseline requirement semantics missing fails before edits.
- [x] Implement concise markers and all five dictionary translations.
- [x] Verify blank draft/custom errors, topic auto-title/manual title, optional situation, long/paste limits, navigation guard, copy/mailto structure without actually sending.

### Task 4: Verification, review and deployment
**Owner:** QA scripts +root integration; read-only final reviewer.
- [x] Browser regression authored first at scripts/verify-learning-library-inquiry.mjs; baseline red on old static build; native privacy helper/loopback guard reused.
- [x] Unit tests/typecheck/content and six-locale release static build; share one build/server, not competing build jobs.
- [x] Chrome+WebKit KO/EN/ES/ID1440/390/320 and zh-CN/ja spot checks; actual navigation/anchors/resume/filter/requirement/theme/image smoke, screenshot inspection, focused a11y.
- [x] Fresh independent review; fix real findings, no unrelated refactor.
- [ ] Explicit-file commit+push existing branch, exact-SHA Cloudflare check, passive public UI/asset acceptance; stop task preview/browsers.

Rulings: use quiet normal-flow guide return links rather than new fixed chrome, to preserve the site's understated appearance and avoid covering mobile actions. Existing current checkout is already the authorized ongoing deployment branch; no new worktree or approval needed. Root and implementer file ownership is disjoint; QA edits scripts only. Deployment receipt is stored in ignored test-results/learning-library-inquiry/ after the committed SHA is known.

Local verification complete:322unit tests, typecheck,6locale static export1609assets; Chrome/WebKit45checks each plus2nondefault-query jumps; final Academy paragraph consolidation30scoped checks pass (3timeouts retried singly). Independent whole-diff and scoped follow-up spec/quality reviews pass. Original image hashes preserved; no sourcephoto/worker/config/dependency changes. Runtime evidence stays in ignored test-results/learning-library-inquiry/. Public exact-SHA deployment gate follows the committed source.

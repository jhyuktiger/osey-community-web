# Beginner Question-to-Answer Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. User explicitly approved priorities1–3 and osey.app publication; execute without another approval gate.

**Goal:** Let ordinary beginner questions find existing explanations, put current official guidance beside source-qualified introductory copy, and turn checklist jargon into practical questions.
**Architecture:** Extend the existing shared static search/index with bounded multilingual question intents and plain-summary/glossary content, keeping strict matching/episode rules as fallback. Reuse native external/source links and existing checklist data/IDs; no new backend or service. The real locale compiler produces all six site versions.
**Tech Stack:** Existing Next16.4.3/React19.3/TypeScript/CSS and five dictionaries; no dependency, infrastructure or paid changes.
**Spec:** User approval of priorities1–3 in DESIGN-IS-2026-10-25/post-beginner-comprehension/03-verdict.md; exact live search evidence0/0/23 and source-scope context in01-evidence.md. Priorities4resume-label and5newcomer-study are excluded.

## Global Constraints
- Preserve ivory/blue/navy, all logo/OSEY portrait bytes, six locales, search/history/bookmarks/read IDs, seven public video mappings/automatic embeds and overview01→02→05→checklist.
- No invented financial answers/current availability, silently removed meaningful numbers/negations/conditions, free-form chatbot, quiz gating, new tracking/storage/API, accounts/CMS/payment/wallet/paid changes or operator-ownership assumption.
- Keep blank-query page entries, result kinds/IDs/hrefs compatible with preview and modal restoration, exact EP/part filtering and160character bounds. Existing unknown/qualified queries must not gain unrelated actual results from broad stopword removal.
- Existing five checklist item IDs, six guide/section pairs and related row return/helper safety remain exact. Existing SourceNote callers keep current labels unless explicitly opting in on three introductory lessons.
- Reuse tracked-clean feature checkout0e2a09977042e6a030b5395aa1ece51f6d7a727d. Historical untracked audits remain untouched. Root owns full build/release; workers no build/server/commit/push/subagents.

## Review Focus
- Recognized everyday phrases find relevant known material in all six languages; numeric/episode/negation/unknown qualifiers retain precision. Price intents distinguish subscription vs node cost and never assert one invented fee.
- Search remains consistent in modal/full page, keyboard/empty recovery/back restoration/preview; suggestions must be labelled as new-topic choices, not fabricated matching results. Changing an empty suggestion query should preserve existing real-result navigation/return contracts.
- Real generatedlocale helpers/indexing use translated summaries/glossary while ASCII IDs/episode numbers remain stable. Existing dictionary entries/values remain unchanged.
- Source evidence vs current official guidance is unambiguous, exact known official URL only, native new-tab notice,44px targets and no added dominant CTA/card. Narrow/dark/noJS links remain usable.
- Questions keep all address/operator, network/payment/fee, referrer, subscription/education/maintenance, withdrawal/early-exit distinctions and original deep links/returns.

### Task 1: Bounded question search and related-topic recovery (worker)
Files: src/lib/global-search.ts; small newsearch helper/data asneeded (multilingual intents may live under src/i18n to avoid unintended source translation); src/components/global-search.tsx; src/app/search/search-page-content.tsx; focusednewcomponent/CSS onlyifneeded; meaningful search tests. Do not edit dictionary/UI files owned byroot.
Interfaces: keep createSearchIndex(content),searchContent(index,query) signatures compatible. Any extra export/interface documented to root. Preserve SearchKind and stable IDs/hrefs or justify bounded additions with restoration tests.
- [x] TDD actual model tests: Korean '노드가 뭐야' finds node explanation; '가입 비용' finds separate relevant subscription/node condition sources; analogous en/zh-CN/ja/es/id plain questions find relevant localized sources. Test known exactepisodes/parts and contradictory/unknown numeric/negation qualifiers remain strict. Preserve blank pages,160bound and existing rank/preview/return tests.
- [x] Add short existing introductory summaries/example/scope and DAO/rights glossary to the actual searchable index without duplicating each lesson. Prefer known source destinations and clearly described definition content; do not label plan as current functionality.
- [x] Recognize only bounded complete known natural question/synonym intents; retain normal strict query logic otherwise. Do not globally strip all particles/stopwords or ignore added numeric/episode/negative qualifiers. Data/regex normalization supports native scripts and accents accurately.
- [x] When exact results are empty but a safe known topic is detectable, show up to3 clearly labelled related-topic/new-search choices. Keep actual result count0. No suggestions for explicit unknown episode/part/numeric queries. Modal choices update the query and focus its input using existing state patterns; full-page choices use native GET/search links. Avoid direct result restoration snapshots for IDs not in the actual result list. Unknown unrelated query retains reset/help/inquiry.
- [x] Targeted tests/typecheck/catalog only; report exact new Korean strings for root translations and root browser selectors/scenarios. No fullbuild/commit/subagents.

### Task 2: Official guidance and question-shaped checklist (root)
Files: src/components/beginner-learning-summary.tsx+module.css; src/components/ui.tsx optionalSourceNoteprop; src/app/academy/[id]/page.tsx SourceNoteoptin only; src/data/participation-checklist.ts.
- [x] Capture baseline browser RED: local current-guidance link absent and checklist titles not questions. No prose-mirroring unit tests for simple copy edits.
- [x] Add a quiet '현재 서비스 안내 보기' native external link after scope in BeginnerLearningSummary (01/02/05), using existing participation.officialSiteUrl https://www.odyssey.site/ and new-tab semantics. Add optional sourceLabel prop to SourceNote; introductory01/02/05 pass '발표자료 근거 보기', all othercallers retain '원문 확인'. Keep PDF page/size/language/nativehref unchanged.
- [x] Rewrite only five checklist title strings to short practical questions retaining each condition distinction; preserve IDs,6link labels/targets and fixed return helpers. Scope only sourcewording/CSS needed for wrapping.

### Task 3: Localize, verify, review and publish (root+localizationworker)
Files: five dictionaries; scripts/verify-beginner-answer-flow.mjs; verificationdoc and thisplan.
- [x] Translate only new required Korean UI keys to en/zh-CN/ja/es/id, preserve all1404existing values and validate actual source compiler. Searchintent native phrasing receives appropriate locale tests, not blind Korean replacements.
- [x] Fresh independent whole-diff review when sources settle; resolve material findings. Run npm run build:release once.
- [x] Chromium+WebKit local all6locales390+320views, KO1440light/dark and390dark: ordinary/modal question search+topic recovery, exactepisodes/constraints, source/official link purposes, all5questions/6deep links and returnchain, overview/selfcheck/read/searchsave/photo/native/noJS/focus regressions. Inspect actualscreens.
- [ ] Explicit stage taskfiles only,commit/push existingproductionbranch,wait exactSHA Cloudflare success; fresh passive public PC/mobile read-only checks with DNT/GPC/media/API/mutation blocked. Archiveevidence,stopownpreview,leave trackedtreeclean. No human-comprehension/buyer-intent claim.

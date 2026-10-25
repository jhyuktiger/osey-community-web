# Beginner Information Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Execute the already authorized three improvements and deployment continuously.

**Goal:** Make home orientation, first-start explanation and post-learning continuation understandable without prior ODYSSEY vocabulary.
**Architecture:** Reuse static Next16 routes, existing overview learning context and native disclosure. Keep all persistent IDs and media EP mapping. The overview path becomes lesson01(project) -> lesson02(OneAI plan) -> lesson05(node/participation conditions), then existing participation checklist. Advanced topic paths remain accessible and retain URL/return behavior.
**Tech Stack:** Installed Next16.4.3/React19.3/TypeScript/CSS modules, five translation dictionaries, Playwright Chromium/WebKit. No new dependency or infrastructure.
**Spec:** User approved the three concrete recommendations in the preceding response; DESIGN-IS-2026-10-25/beginner-flow/00-scope.md, 01-evidence.md and03-verdict.md record evidence and intended boundaries.

## Global Constraints
- Preserve ivory/blue/navy, original logos and approved OSEY seal photo; preserve search/filter/bookmark/read-progress, media anchors, original sources and6languages.
- Operator after purchase is UNKNOWN; no CMS/account/handover work.
- Preserve source-linked policy and planned/current distinctions. No promised comprehension time, returns, live-service claim, unofficial badge, extra notice wall, child-directed financial marketing, quiz or forced watching.
- Deploy to existing osey.app service/production branch only after tests/review. User explicitly authorized implementation and publication; no redundant approval gate.
- Work in the existing clean feature checkout; no main-branch mutation, no new worktree/account/service. Leave preexisting DESIGN-IS directories unstaged.

## Review Focus
- Valid explicit /start?topic=... returns must reveal optional topic chooser; default /start prioritizes the first explanation and one entry action.
- Overview navigation across01/02/05 must preserve locale/query/hash, browser back and stored reading IDs; irrelevant/malformed learning params must retain default navigation.
- Guided beginner video next must not compete with the chosen reading next; raw EP links and non-overview topic paths retain media sequence.
- Long ES/ID and CJK copy,320/390/1440viewports, light/dark, keyboard and reduced motion retain readability and usable targets.
- Shared original Korean sentences used on unrelated pages must not receive a destructive translation replacement; no missing dictionary keys after source changes.

### Task1: Home and start orientation
Files: src/app/page.tsx; src/app/start/page.tsx; src/app/start/checklist.module.css; src/i18n/topic-learning-guide.tsx and module.css as needed.
Interface: overview start href /academy/01?learning=overview#lesson-summary; existing topic chooser receives an optional native-disclosure mode, respects explicit valid topic query.
- [x] Replace hero lead with plain project/site purpose (planned project, video/text guidance) while retaining slogan/photo/actions/search.
- [x] Start shows three short concrete explanations: project, planned AI service, participation conditions. One main introduction link starts overview; no compulsory category decision. Existing six-topic guide remains in a quiet native disclosure after intro, auto-revealed on explicit valid topic return. Full sequence/checklist remain.
- [x] Do not write tests mirroring static prose. Root browser check verifies default/explicit-query/back/keyboard interaction and unchanged existing controls.

### Task2: One next beginner topic
Files: src/i18n/learning-path-context.ts; src/i18n/learning-path-navigation.tsx; learning-path-labels.ts; navigation.module.css; src/app/academy/[id]/page.tsx; meaningful tests/learning-path-context.test.ts.
Interface: getTopicLearningPath('overview') -> lesson01,02,05; completion -> localized/start#participation-checklist. Other paths unchanged.
- [x] Before implementation, add/update behavioral tests for overview sequence, locale URLs, stale/foreign params and existing paths. Observe failure.
- [x] Change overview references only; primary guided next has clear label and terminal checklist action. Keep previous secondary.
- [x] Suppress public-video-order next only for valid overview context using existing context-aware wrapper extended with optional topic selector. Preserve direct/video routes and other topics. Expose deep related links through quiet native disclosure; keep source/critical conditions visible.
- [x] Run targeted tests and full unit suite; root integration checks read toggle, one primary next, raw media next and all terminal behavior.

### Task3: Translation, integration, verification and publication
Files: five src/i18n/messages/*.json; scripts/verify-beginner-flow.mjs; package.json test script if useful; verification doc.
- [x] Translate new/changed source sentences and remove obsolete keys only if no longer referenced. Follow exact installed source-localization conventions.
- [x] Root owns bounded browser test: all6locales default entry + overview/context/finish at390; KO1440light/dark, ES/ID320; preserve search/read state, topic selection/back, header language/theme/menu, raw video next. Public checks passive only.
- [x] Run content/unit/type/static release and same scoped Chromium+WebKit checks; verify original image hashes; inspect actual screenshots and fix material layout regressions. Never run indiscriminate historical all-browser suites.
- [ ] Fresh independent whole-diff review, fix verified findings, rerun affected checks. Explicit file staging; commit/push existing production branch; wait exact-SHA Cloudflare success then passive public PC/mobile/locale checks.
- [ ] Show useful public preview and concise changes/validation/limits. No claim of actual first-time human comprehension testing.

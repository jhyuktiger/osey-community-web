# Beginner Reading Continuity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. User already approved implementing recommendations1–3 and publication; execute continuously.

**Goal:** Keep the chosen beginner sequence on re-entry, explain actual lesson content plainly, and identify the current topic/step at the reading anchor.
**Architecture:** Preserve legacy raw last-visited lesson ID and read/bookmark keys. Add narrowly validated matching lesson/topic resume context rather than storing arbitrary URLs. Reuse current topic path model and six-language source generation. Keep #lesson-summary as a stable short heading/header focus target, outside the long article body; enhance it with contextual progress after hydration.
**Tech Stack:** Installed Next16.4.3/React19.3/TypeScript/CSS modules,5message dictionaries, Playwright Chromium/WebKit. No new dependencies/infrastructure.
**Spec:** User accepted priorities1–3 from preceding audit; DESIGN-IS-2026-10-25/post-beginner-flow/00-scope.md and01-evidence.md. Priority4 checklist rewrite excluded.

## Global Constraints
- Preserve ivory/blue/navy, logos/OSEY seal portrait, search/filter/bookmarks/read IDs, public EP mapping/media auto-embed, original source/policy facts, six languages.
- No arbitrary URL persistence, schema injection or external-return navigation. Invalid/stale context uses ordinary safe resume; legacy keys remain readable.
- Home first-reading card and fresh Academy first-story entry use beginner overview; explicit public video links keep publication-order intent.
- Plain answers and everyday task examples describe source-backed plans, never guaranteed live availability, payout or actual acquired rights. Existing condition/source/detail text remains accessible; critical policy/conditions visible.
- Post-acquisition operator UNKNOWN; no CMS/accounts/hosting plan/pricing changes or checklist remapping.
- Work in existing clean approved feature checkout; historical DESIGN-IS audit dirs stay unstaged. Publish only after current release/review and exact-SHA success.

## Review Focus
- Legacy ID only, corrupt/mismatched/foreign topic JSON, browser storage denial, cross-tab/clear events must preserve safe recent-ID behavior and reject stale path context.
- Natural overview02→home/Academy→resume must keep next05 across reload and supported locales; marking02read should follow selected path, not ordinary03; finishing3step path must not claim all8guides read.
- Ordinary direct video visit must not inherit stale beginner context; published EP anchors/order and other valid specialist topics remain usable.
- #lesson-summary hash/focus and header clearance must survive SSR/hydration/history/language; focus frame stays on concise topic header, not article.
- KO/EN/CJK/ES/ID,320/390/1440 and light/dark must preserve readable text,44px controls, correct source facts and no overflow.

### Task1: Safe selected-path resume
Files owned: src/lib/academy-resume.ts (and focused new pure helper if needed), src/components/use-academy-resume.ts, lesson-visit.tsx, home-recent-learning.tsx, academy-resume.tsx, src/app/page.tsx(first-reading href only); related meaningful tests.
- [x] Write behavioral RED tests for matching topic/ID validation, selected-path next/complete vs legacy behavior and locale-safe hrefs.
- [x] Keep ACADEMY_RESUME_KEY rawID; persist allowlisted matching topic context separately. Track current URL query in actual LessonVisit; avoid mount clearing valid context before query hydration.
- [x] Resume home/Academy within selected sequence, including read-marked next and explicit path completion. Keep ordinary8guide completion distinct and raw EP route intent. Existing storage-failure fallback preserved.
- [x] Natural first-story reading entries use overview. Send new Korean source copy to translator; targeted tests only, full suite root-owned.

### Task2: Plain rendered explanations and topic heading
Files owned: src/app/academy/[id]/page.tsx, src/components/node-learning-summary.tsx, src/data/node-learning-summary.ts, focused new beginner-summary data/component/CSS; new i18n contextual heading/progress component; src/i18n/summary-jump.module.css as needed. Do not edit source video titles/IDs, Task1 files or dictionaries.
- [x] For01/02/05 present a short plain answer before names/technical categories, plus concrete source-grounded use/comparison example. Distinguish ODYSSEY project, OSEY guide and OneAI plan accurately.
- [x] Keep original technical explanation accessible through a native detail section. Node policy and rights/current-scope conditions remain visible and original source paths unchanged. OneAI planned prices/dates/details retained with their qualifiers. Avoid appending another long intro on top of all old duplicate paragraphs.
- [x] Keep stable #lesson-summary on concise heading/header (not long article) with actual topic title and contextual beginner step. SSR/noJS topic title present. Use native focus semantics and existing locale/query model; direct routes should say reading summary rather than incorrectly claim beginner step.
- [x] Send all new source strings early to dictionary owner. Avoid static prose-mirroring unit tests; root browser behavior validates anchors/details/visibility/focus. Targeted type/source checks only; no build/server.

### Task3: Localization, integrated verification and publication
Files owned: src/i18n/messages/{en,zh-CN,ja,es,id}.json; root scripts/verify-beginner-reading.mjs and verification documentation.
- [x] Translate new source keys accurately, concise at narrow widths; retain existing keys used elsewhere, preserve percentages/prices/source meaning. New shared i18n component labels must cover6locales.
- [x] Root RED browser case on current exported baseline reproduces natural resume context loss before rebuilding. New suite covers natural resume via home and Academy, reload, marked-next and3step-vs8completion, legacy/corrupt/unavailable storage, direct video vs selected path, first-card entry, heading/topic/step/focus and native detail.
- [x] Run content/unit/type/full6locale static release once integrated. Run bounded Chromium+WebKit suite: all6locale390, KO1440/390dark, ES/ID320; search/bookmark/header smoke and original photo hash. Inspect actual screenshots and source/policy detail preservation.
- [x] Fresh independent whole-diff review: no material findings; final changed-storage checks repeated.
- [ ] Explicit stage/commit/push existing production branch; wait exact-SHA CF success, then passive public PC/mobile checks.
- [ ] Report changes and limits with public preview; no actual first-time-human comprehension claim. Archive plan scratch and stop task preview.

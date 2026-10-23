# Academy Discovery and Action Clarity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Apply the five accepted refinements in order, preserving the current design, OSEY images, immediate videos, search and learning state.

**Architecture:** Continue the existing deployment branch and stable eight-guide catalog. Add optional short video titles to the existing central video data, derive a compact latest-video link from publication order, and reuse existing navigation and search/dialog state handling. No new service or dependency.

**Tech Stack:** Next16.4, React19.3, CSS Modules, current six-locale source compiler, static Cloudflare deployment.

**Spec:** DESIGN-IS-2026-10-23/03-verdict.md and the user's approval to proceed with all five items sequentially.

## Global Constraints

- Keep ivory/blue/navy design, approved OSEY portrait/seal bytes and existing primary CTA order.
- Preserve all eight reading IDs, seven published videos, immediate player display and reading/bookmark/search/return storage contracts.
- Keep language routes and existing mail-app user-send behavior; never forward a search term or draft automatically.
- Free existing hosting only; no new dependencies, service, account or billing changes.

## Review Focus

- Latest destination is publication EP06 on stable guide02 and includes the correct video hash, also after returning from a filtered Academy list.
- Narrow and translated labels wrap without horizontal overflow; full accessible video title remains available.
- Clearing a query preserves the selected Academy topic; resetting all explicitly clears both, including category-only zero results.
- Recent learning copy remains accurate with blocked storage and completed/all-read state.
- Empty-search help/inquiry links close the modal correctly, retain normal focus/navigation guards and do not leak query text into inquiry or telemetry.

### 1 Compact latest-video shortcut

Files: src/data/academy.ts, src/lib/academy-videos.ts, new src/components/latest-academy-video-link.tsx and .module.css, src/app/page.tsx, src/app/academy/page.tsx.

- [x] Add optional videoShortTitle/shortTitle authoring fields and PublishedVideo.shortTitle; keep stable IDs/order and existing title fallbacks.
- [x] Derive the latest video from getPublishedVideos and use AcademyLessonLink with videoKey, full accessible title and a compact visible recent/episode/topic line.
- [x] Home: after HomeJourney before recent-learning row; Academy: after existing count. Preserve primary actions and supplied image component.
- [x] Check actual destination and all existing catalog tests, then inspect PC/mobile geometry.

### 2 Mobile video topic labels

Files: src/components/academy-video-navigation.tsx and .module.css, central video short titles.

- [x] Keep desktop full titles and full accessible labels; add the short topic below the compact mobile episode label.
- [x] Check EP05-1 next OneAI, EP06 previous VIP, minimum touch targets and long translated strings.

### 3 Academy reset scope

File: src/components/academy-library.tsx, a scoped empty-action CSS module if needed.

- [x] Query-present empty state: Search clear button clears only query and focuses the input. Separate All conditions reset clears query/topic and focuses input.
- [x] Category-only empty state offers only all-conditions reset; avoid a no-op query button.
- [x] Verify live query/category URL, results, focus and browser Back behavior.

### 4 Accurate recent-learning wording

Files: src/components/academy-resume.tsx; matching recent marker in academy-library.tsx.

- [x] Use recent-learning wording for the last visited guide, including blocked-storage explanation. Keep actual summary target and all-read/next-guide choices.
- [x] Verify fresh, visited, complete and blocked-storage states locally; no new position-saving behavior.

### 5 Empty-search next actions

Files: src/components/global-search.tsx and .css, src/app/search/search-page-content.tsx and search.module.css.

- [x] Add small Help and Prepare inquiry links to both empty-result surfaces, alongside existing retry/reset behavior.
- [x] Use /support#faq and /support#inquiry, no query payload. Modal links use existing successful-navigation close/state cleanup behavior rather than a new router path.
- [x] Verify keyboard, modal-close, destination focus and dirty-inquiry guard behavior.

### Translations and release

- [x] Add/reuse concise natural translations in all five foreign dictionaries after all source keys are final. Review existing keys and generated locale routes.
- [x] Fresh build:release, relevant catalog tests and local browser acceptance (all six mobile locales, representative PC/light/dark and Chrome/WebKit). Keep probes local-only when seeding learning or testing dirty drafts.
- [x] Independent source review and bounded final polish. Re-run only affected failures, preserve diagnostics and approved photo hashes.
- [ ] Fetch/reconcile remote branch changes without force, commit only task files, push existing auto-deploy branch, confirm exact-SHA Cloudflare success.
- [ ] Passive public PC/mobile checks with DNT/GPC and blocked metrics, no fixtures/learning writes/inquiry input; save receipt and show result.

## Execution record

- Source tasks1–5 implemented in the approved sequence; no asset, storage, mail, API or billing change.
- Continued the clean existing deployment checkout; no attached worktree existed and no simultaneous tracked edits were present.
- Latest route uses the existing AcademyLessonLink and sr-only title because its props intentionally restrict anchor attributes.
- Existing targeted model tests pass (21root checks; reviewer separately27). TypeScript noEmit passes.
- Fresh final release build: 260 unit tests passed, all five foreign locales covered 1,209 source strings, TypeScript/static export and approved image provenance checks passed (1,580 public files).
- Local browser matrix passed: Chrome all six mobile locales at320/390 and KO/EN/ES1440; WebKit KO390/ES320/KO1440; selected dark and no-JavaScript layouts included.
- Browser acceptance identified a real focus failure after discarding a draft and following an empty-search helper within Support. Fixed only the accepted-navigation callback: close the search modal then focus/scroll the existing allowlisted destination on the same localized Support page. The guard and general Support focus handler remain unchanged.
- Focus fix passed Chrome/WebKit cross-page and same-page keyboard, draft cancellation, discard/replay and translated Support cases. Initial diagnostics and corrected harness assumptions (OneAI matches two guides; same-document goto has no HTTP response) retained under ignored test-results/discovery-clarity/.
- Independent source review approved all five improvements, dictionaries and bounded focus fix. Product source and image hashes are recorded before deployment.
- Release steps below are performed after this commit; exact-SHA Cloudflare/public receipts are saved in ignored test-results/discovery-clarity/release-receipt.json.

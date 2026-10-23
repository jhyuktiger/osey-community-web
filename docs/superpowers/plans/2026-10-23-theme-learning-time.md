# Theme Choice and Academy Learning Time Plan

> **For agentic workers:** Use superpowers:executing-plans inline, in the approved1–3 order. Root owns product edits; delegates research, translations, QA and final review.

**Goal:** Make theme choices explicit, recommend unread lessons after completion, and show useful reading/video time without changing the visual identity or existing learning/search state.

**Architecture:** Extend the existing theme preference controller and keep the prepaint resolver. Reuse native select controls for three modes; add one pure unread selector and one time-format/reading-estimate layer against the existing stable catalog. No new service or dependency.

**Tech Stack:** Next16.4/React19.3, CSS Modules, static six-locale Cloudflare deployment.

**Spec:** User approved recommendations1–3 in chat, 2026-10-23.

## Global constraints

- Preserve ivory/blue/navy design, original OSEY portrait/seal bytes, existing primary actions, immediate video embeds and seven video URLs.
- Preserve eight reading IDs, bookmarks, query/return state and manual reading semantics. No account, billing, telemetry or email behavior change.
- Existing saved light/dark preferences remain valid; no saved choice continues to follow the device. Explicit system restores automatic following.
- Video seconds come only from verified YouTube metadata. Reading time is an approximate summary-length estimate, never a playback/completion assertion.
- Existing deployment branch/service only, no force push, no new paid service.

## Review focus

- Prepaint and hydrated theme agree; explicit system responds to OS changes, manual overrides do not; blocked storage retains current-page choices.
- Native controls keep44px targets, keyboard access, clear current choice and no viewport/scroll shifts at320px through1440px.
- Completion recommends the next unread stable guide after the current one, wraps to earlier unread content, excludes current ID and returns no recommendation when all are read. Ordinary sequential navigation stays intact.
- Every video, including EP05-1, gets its own validated seconds; unpublished guides do not imply an available video. Estimates use localized summary text and compact locale-specific labels.
- No regression in inquiry guard, search/bookmark/progress/return state, photo bytes or translated route prefixes.

### 1 Explicit theme modes

- [x] Extend ThemeMode to light/dark/system and add mode/select to the controller while preserving existing toggle compatibility and bootstrap behavior.
- [x] Add model tests first for restoring system after manual, latest system state, legacy preferences and denied writes; observe red then green.
- [x] Replace binary header/menu controls with native three-option selects. Keep compact desktop icon/chevron and labeled full-width mobile menu select. Preserve resize focus fallback.

### 2 Next unread completion recommendation

- [x] Add pure selector tests for later unread, skipped read items, wrapping, unknown IDs, duplicates and all-read.
- [x] Use selector only in LessonProgress completion recommendation; keep context learning paths and ordinary pagination intact.
- [x] Say 다음 미완료 학습 and provide the existing list confirmation action when all guides are complete.

### 3 Academy time labels

- [x] Verify all7 exact video lengths from official YouTube metadata and retain source evidence.
- [x] Add central duration metadata and derived time helpers; test precise formatting, invalid/unknown duration and localized reading estimates.
- [x] Show compact approximate reading time on curriculum entries and exact duration on public video rows/detail headers, without adding a card/banner or search fields.
- [x] Translate new copy into all five foreign dictionaries; preserve all existing translations.

### Verification and release

- [x] Fresh build:release; meaningful model tests, locale/static/photo checks; independent final source review and bounded polish.
- [x] Local browser acceptance: all six mobile locales plus representative desktop/dark, Chrome/WebKit, old/system/blocked theme state and unread completion edge cases.
- [ ] Fetch/reconcile remote, commit task files only, push authorized existing auto-deploy branch; verify exact-SHA Cloudflare success.
- [ ] Passive public PC/mobile checks with DNT/GPC and blocked metrics, no inputs/seeds/learning actions; retain ignored receipt and clean own local server.

## Execution decisions

- Continue the clean existing deployment checkout; prior audit directories remain untouched.
- No new default theme: the approved task clarifies selection, retaining the existing system-following default and saved choices.
- Use native selects to avoid introducing another scroll-locking overlay beside the existing language/search UI.

## Validation record

- Observed red→green model tests for explicit system restore, blocked writes, unread skip/wrap/all-read and localized estimates/exact duration formatting.
- Two fresh release builds passed268 unit tests, TypeScript, five dictionaries covering1,213 source strings and original photo/static checks. Final export has1,580 public files.
- Official YouTube videoDetails lengths: EP01=101s, EP02=62s, EP03=178s, EP04=178s, EP05=157s, EP05-1=170s, EP06=141s. Provenance retained in assets/content/academy-video-duration-sources.json.
- Local46 distinct Chrome/WebKit acceptance checks passed, all six mobile locales and representative desktop/dark. Native WebKit originally overrode min-height and rendered27px; computed-style experiment proved explicit height44px, then bounded reruns confirmed44px with native appearance retained.
- Shared native theme driver and9 historic browser checks now follow the approved three-choice UI. Representative Lucian/Brand/System30 checks passed across Chrome/WebKit; other unrelated historic scenarios were preserved, not rerun wholesale.
- Independent whole-product and test-driver reviews approved. Original diagnostics and final source/QA receipts remain in ignored test-results/theme-learning-time/.
- Existing sequential/context learning navigation, source media URLs, search/bookmark/read records and approved photo bytes remain intact.
- Exact-SHA deployment and passive public receipts are written after commit to ignored test-results/theme-learning-time/release-receipt.json.

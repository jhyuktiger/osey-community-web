# Academy video continuation implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make every published OSEY video easy to continue in episode order without confusing it with the eight reading guides.

**Architecture:** Keep the catalog, guide IDs and URL helpers. Put episode navigation inside each player immediately after its frame. A small footer boundary selects the active video from the actual fragment and separates video continuation from reading navigation; valid topic reading paths remain directly available in reading mode.

**Tech Stack:** Next 16.4.3, React 19, CSS modules, existing six-locale static generation, Playwright Chromium/WebKit.

**Spec:** User-approved correction direction in the current conversation and the reproduced evidence in `test-results/video-journey-audit/source.md`, `mobile.md` and `desktop.json`.

## Global Constraints

- Preserve existing ivory/blue/navy design, approved OSEY portrait bytes, search, reading progress, bookmarks, beginner/topic learning paths and exact Academy list return state.
- Keep guide IDs 01–08, published video keys 01,05,03,04,06,06-1,02,07 and existing YouTube URLs unchanged. Video order is EP01→02→03→04→05→05-1→06→07.
- Never suppress player video navigation because `learning=overview` is valid.
- No automatic playback/advance, new dependencies, floating obstruction, click-to-load step or fabricated viewing data.
- All new user copy must be localized naturally into en, zh-CN, ja, es, id without replacing existing dictionary entries.
- Test at PC 1440×900, mobile 390×844 and 320×844, light/dark, six locales, keyboard and no-JS fallback. Media/analytics/API changes stay blocked in QA; no claim of actual playback completion.
- Work in the existing authorized development branch; do not stage historical untracked DESIGN directories. Release via existing Git→Cloudflare connection and verify exact-SHA public output.

## Review Focus

- Supplement EP05-1 uses the same reading guide as EP05; native fragment navigation and footer must follow the active episode, including history back/forward.
- Valid overview/topic context must keep reading sequence usable while all players keep next-video actions.
- Summary arrival must expose a clear route back to its video without relying on controls behind the sticky header.
- Last EP07 must say it is the last published video and expose the real video list; guide08 must not imply an EP08 exists.
- Unknown or cross-guide fragments must not select unrelated videos; query and localized list-return targets remain validated.

## Task 1: Coherent player and footer navigation

**Files:** modify `src/components/video-player.tsx`, its CSS, `academy-video-navigation.tsx` and CSS, `src/app/academy/[id]/page.tsx`; add small focused footer/summary navigation components or a pure helper only where necessary. Preserve the existing reading and topic components through composition rather than rewriting them.

- [x] Add a failing behavioral regression check proving the reproduced missing overview navigation and/or incorrect video-mode footer continuation; record the expected pre-fix failure. Do not add brittle tests that only mirror JSX strings.
- [x] Add a `navigation` ReactNode slot to VideoPlayer, rendered directly after the iframe frame and before YouTube/inquiry/fallback copy. Supply it for primary and supplementary players with no DefaultLearningSequence suppression. Put supplement explanatory copy after its navigation.
- [x] Make episode/short topic visible and navigation visually distinct but restrained. Size portrait media and spacing so KO390/320 and PC EP03 next controls are visible and hit-testable on video arrival. Longer translations may scroll naturally but controls must immediately follow the player and never be clipped. Keep iframe portrait proportions and useful size.
- [x] Show explicit terminal copy `현재 마지막 공개 영상입니다` and an `전체 영상 보기` link to `/academy#published-videos-title`, using the actual published list heading ID if it differs. Retain summary access. Do not invent another episode.
- [x] Add footer composition that uses the actual same-guide video fragment to choose the continuation (EP05 versus EP05-1). In video mode primary action follows episode order, with reading order under a clearly named collapsed disclosure. Ordinary non-topic pages may also default to video continuation with reading sequence in that disclosure. Valid topic/overview reading mode keeps its current reading navigation directly visible; no-video guide08 keeps reading behavior. SSR/no-JS must offer usable episode and reading links.
- [x] Add a compact summary-entry link to the corresponding player, visible below the sticky header. Reuse native fragment focus/query behavior; do not duplicate a large navigation panel.
- [x] Run focused tests and typecheck, self-review. No full build, deployment or dictionary edits. Commit only owned files after checks. Write a report including exact new Korean keys, red/green evidence, files, limits and concerns.

## Task 2: Locale additions

- [x] Append only required new keys to the five message dictionaries after source settles; preserve all previous values.
- [x] Run locale/catalog verification, semantic check and diff whitespace check; commit only dictionaries. No application changes or build.

## Task 3: Integration, review and publication

- [x] Root prepares a focused reproducible browser contract, runs against pre-fix output for a meaningful failure, then final local release output. Check actual click/hit-test discoverability, not only href presence.
- [x] Run content/unit/type/static release checks. Browser-test full eight-video native chain, overview/topic/summary routes, same-page supplement/back/forward, filtered-list return, end state, preserved photo/search/reading functions, six-locale layout and no-JS fallback in Chromium/WebKit. Use local-only fixtures where actions would otherwise record usage.
- [x] Independently review the implementation diff for spec and quality. Resolve important findings and recheck amended paths.
- [ ] Capture reviewable desktop/mobile screenshots. Push existing authorized branch only after checks. Wait for exact-SHA Cloudflare success; verify public PC/mobile changed routes and immutable photo bytes. Report completion with live link and verification boundaries.

## Execution evidence

Source commits `bfce98a`, `7f9edc9`; locale commit `d043224`. Stable guide/video identities and approved portrait bytes are preserved. Release build:389/389 unit tests, content/type/locale checks and1623 public files passed. Chromium/WebKit baseline reproduced both original defects; same-guide search also had an observed URL/DOM red→green cycle. The final complete static acceptance run passed52/52 checks in `test-results/video-continuation/local-final/`, including real emulated touch actions, six-locale layouts, no-JS, navigation/history/returns, saved/read/search regression, portrait bytes and a network-free request-guard test. Earlier development/harness failures and a report-path collision are documented separately; the final run has fresh structured results and preserved stdout. No actual playback/completion or physical-device study was performed.

The remaining publication checkbox is a release gate executed after the code commit. Exact-SHA deployment and public acceptance evidence is retained in ignored `test-results/video-continuation/` artifacts after that gate completes.

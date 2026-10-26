# Academy video discovery and recent-video return

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans for the approved tasks below.

**Goal:** Help visitors start the first video, reopen the exact last video and scan the published list by episode/topic.

**Architecture:** Keep the eight reading guides and all published video records unchanged. Add an independently validated device-local recent-video key, observed only from actual same-guide video fragments and the existing settled fragment event. Render compact recent-video shortcuts beside existing reading entry points. Reuse the catalog's first video, durations and short titles.

**Spec:** User approved all three recommendations in this conversation: recent opened video on Home/Academy, first-video alternative beside Academy reading start, and episode/topic-first published rows.

## Global constraints

- Preserve existing ivory/blue/navy design, supplied OSEY portrait bytes, search, read/save keys, learning paths, list filters/row return and video continuation from release2e1eee9.
- Keep guide IDs01–08, video keys01,05,03,04,06,06-1,02,07 and YouTube URLs unchanged. Do not renumber or fabricate watched/completed state.
- Recent means last explicitly opened video, not playback position or completion. Do not track seconds, mark reading complete, start media, add analytics or modify privacy/hosting services.
- New storage contains only an allowlisted video key. Unknown/corrupt/cross-guide fragments do not record or erase a valid recent selection. Direct video, native05/05-1 history, same-guide search, new tab/reload and same-device locale changes must work. Reading-only visits preserve the recent video.
- Keep existing reading CTA/resume fully usable. Add one compact first-video alternative on Academy; first visit/SSR/no-JS must expose its native link. Show actual verified duration using existing locale labels.
- Published rows show EP label and existing short topic first; preserve access to actual video title and existing duration/language/latest indicators and destinations. No new thumbnail/card grid, disruptive modal, heavy motion or dependency.
- Add natural translations in en/zh-CN/ja/es/id, preserving all prior1448 entries/locale.
- Keep only authorized files staged, preserve historical untracked DESIGN directories. Existing feature branch and Git→Cloudflare deployment remain the authorized publication path.

## Task1: Source and state implementation

- [x] Add focused behavior tests first for allowed keys, fragment identity, non-video preservation, supplementary key distinction and invalid storage. Run a real pre-fix browser check proving first-video/recent-video affordance absent before editing its implementation.
- [x] Add small recent-video model/store/hook following existing useSyncExternalStore conventions. Record a valid current lesson video only after actual URL intent is settled, subscribing to native history/hash and ACADEMY_FRAGMENT_EVENT. Storage failures degrade to the current tab; cross-tab clears refresh correctly; hydration does not overwrite stored state with an unvalidated fallback. Keep the reading store untouched.
- [x] Render compact Home and Academy recent-video links using AcademyLessonLink/videoKey and translated catalog titles. Keep labels accurate, preserve reading controls and avoid large new panels. Add Academy's first-video native alternative using the real first catalog video and duration. No repeated first-video/recent panels on a fresh visit.
- [x] Update shared PublishedVideoList rows on Home/Academy to scan EP + short topic first. Retain the actual full video title accessibly, no duplicated EP suffix, no clipping/overflow at320px. Keep actual link/return behavior unchanged.
- [x] Read installed relevant Next docs and established design context before editing. Run focused model/browser checks, full unit suite and typecheck; self-review. No dictionaries, full build, deployment or unrelated cleanup. Commit only owned files and report new Korean keys plus tests/limits to root.

## Task2: Locale additions

- [x] Append only finalized source keys to five dictionaries. Verify every previous1448 key/value is unchanged, full catalog coverage and native-language clarity. Commit owned dictionaries only.

## Task3: Verification and release

- [x] Prepare one focused reusable browser script with safe distinct baseline/local/focused/guard/public output paths. Reuse working navigation/safety helpers. All API classification uses pathname; GET/HEAD semantics retained. Guard-only must never overwrite a browser report.
- [x] Build one full release after source/locales settle: content/unit/type/static. Test six locale320 layouts, KO390/1440 light/dark, no-JS first link/list; actual touch390. Chromium/WebKit verify direct05-1, history, same-page search, reading-only preservation, reload/newcontext, locale switch, invalid storage/fragments, storage denial/clear and unchanged read/save/search/first→last video chain/filtered return. Use loopback fixtures only; block API/telemetry/media and mutation requests.
- [x] Review source and complete release diff independently; fix important findings. Capture PC/mobile screenshots and exact evidence, with no claim of actual playback or physical-device study.
- [ ] Push the existing authorized branch only after checks, wait for exact-SHA Cloudflare success, then run fresh GET/HEAD public PC/mobile/localized/no-JS smoke with approved portrait bytes. Public tests must not seed storage or invoke read/save/forms/media; read-only native links/disclosures allowed. Record real deployment/version and close owned previews/browsers.

## Review focus

Recent video is distinct from reading progress; the supplementary video must never collapse to its guide's primary video. Same-page Next links do not emit native hashchange, so reuse accepted-URL coordination. SSR cannot know a hash or device history and must keep stable first-video links. Shared device key must work across localized modules without producing duplicate event subscriptions or overwriting a prior key during hydration. List presentation changes cannot change semantic search results, full title accessibility, tap sizes or return-to-row state.

## Pre-publication evidence

Source commits: `f36f0cb` (five dictionaries), `83e6237` (source/tests), `8398f45` (Home grid correction). The final release build passes content, 401 unit tests, typecheck, five-locale coverage, approved-image provenance and static-export checks. Browser acceptance passes 46/46 records across Chromium and WebKit, with 74 screenshots and two served portrait hash checks. Existing continuation/read/save/search/return regression passes 12/12 records (ten selected behavior cases plus request/safety guards). Six focused recent/locale records pass independently. Runtime/first-party HTTP errors, API attempts and mutation attempts are zero in the final matrices.

Browser QA found the Home wrapper's obsolete three-column override, which forced the new two-child row into an 18px copy column. The one-line Home correction is measured and visually verified in the final matrix. Independent release review also hardened guard output: even an explicitly shared output directory preserves browser reports, proven with byte sentinels. Original failed receipts remain preserved.

Storage unavailable means current-document client navigation only. The existing native language picker loads a new document; a sentinel test verifies that boundary and that an explicit video opening starts new English tab memory. No persistence across document reloads is promised without device storage.

Publication occurs after the final integration commit, so its exact-SHA Cloudflare check, version and fresh public smoke are recorded afterward in the local ignored `test-results/video-discovery/deployment.json` and `release-summary.md`. The publication checklist above is the remaining release gate at this plan's committed snapshot.

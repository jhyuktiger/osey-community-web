# Bitcoin course discovery implementation plan

> Agentic execution: root integrates small server-rendered changes; parallel agents own disjoint basic-lesson connections and resume-label files. Existing user authorization is to adapt useful Plan B Academy strengths without breaking OSEY.

**Goal:** Help a beginner understand the scope of the Bitcoin course, recognize where to resume, and move from a basic explanation to a relevant deeper topic.

**Reference:** Public Plan B Academy `/ko/learn-anytime` inspected November 10, 2026 in native Chrome. Actual catalogue has topic/level/type/price selectors, a beginner starting course, and course goals. Course detail has duration, objectives and curriculum. Reference structure only; no third-party course text, media, branding, ratings or certification claims are imported.

**Architecture:** Reuse authored Next 16.4.3 components, data, CSS Modules, seven-locale static generation and existing local progress. Derive counts and total estimated reading time from published data. Keep basic sequence and primary next-learning navigation. No new account, state store, API or dependency.

## Scope and preservation

- Approved photo, motion, yellow Bitcoin branding, typography, global navigation and section borders remain.
- Search/Back context, all original eight lessons, eighteen topic pages, original source links and persisted progress keys remain.
- No MCP wording review or Claude Code review. Native browser checks and Codex source review only.
- No inferred intermediate/expert labels or invented learner numbers/ratings/certificates.

## Tasks

- [x] Root: add compact course overview near existing introduction: beginner scope, eight lessons and estimated total reading time; brief learning outcome. Improve each existing topic group's choice information with its purpose and real count, retaining all anchors and links.
- [x] Resume agent: add explicit `이어 읽을 글` text on the already highlighted resume row, retaining read status and unchanged selector/store.
- [x] Connections agent: map each basic lesson to one or two existing relevant topic slugs; show links after primary previous/next navigation. Validate complete mapping and real unique destinations.
- [x] Root: translate all added copy into all six foreign dictionaries; verify source catalogue coverage and metadata/source/progress regressions.
- [x] Root: check PC and narrow mobile, light/dark and seven locales using actual static output. Check all eight related paths, no automatic read mutation, resume/revisit, keyboard focus and no horizontal overflow. Verify unchanged photos, game/share assets and search.
- [ ] Root: build and publish through existing deployment flow; verify served output and navigation before reporting completion.

## Review focus

1. Fresh visitor must not be told they are resuming; read and resume labels may coexist honestly for a revisited already-read lesson.
2. Total minutes are a reading estimate, not video duration or a guarantee; data counts must not drift from actual catalogue.
3. Related topics must not replace next lesson, create data circular imports or mark content read just by navigation.
4. Locale generation must prefix new internal links and translate displayed copy without changing stable IDs.
5. Extra course information must wrap on 320px mobile and 200% zoom, with contrast and visible focus in both themes.

## Verified before publication

923/923 unit tests; authored typecheck (stale unused generated development type cache archived), content verification, six foreign translation dictionaries (2292 strings each), seven-language static export (3392 public files) and deployment dry-run pass. Native Chrome/WebKit: 28 PC/mobile language cases, both themes, derived 8-lesson/28-minute overview, five topic counts summing to 18, fresh/resume/read states, related-link keyboard entry and Back, all eight Korean lesson connections, narrow 320px and 720px desktop layout. New overview axe check has no violations; approved media verification passes. Codex source review has no findings; no MCP or Claude Code review. Browser test harness initially targeted a styled hidden radio instead of its visible label; corrected to user-visible label clicks. Raw attempt output retained in ignored test-results.

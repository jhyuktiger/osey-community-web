# Site and channel quality finish implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development for the independent scoped tasks below. Steps track this authorized release.

**Goal:** Finish the current site and OSEY channel experience for acquisition review, keeping the future operator undecided.

**Architecture:** Extend the existing published-video component with an optional channel entry in its section heading, and retain a concise visible video/summary purpose on mobile. Keep all content routes, media IDs, image assets and storage unchanged. Connect the existing isolated usage DOM tests to browser checks and bring the entry documentation and current recovery instructions into line with the deployed application.

**Tech Stack:** Installed Next16.4/React19.3, CSS modules, six-locale static source transform, Node tests/Playwright, existing Cloudflare Free deployment.

**Spec:** User-approved in-chat sequence: site/channel connection, design finish, code/verification/documentation consistency. Approved ivory/blue/charcoal system and supplied OSEY photo remain. This plan scopes visual work to observed shared-component inconsistencies, rather than changing stable page layouts.

## Constraints

- Continue `feat/odyssey-osey-community-mvp` from `a7e85f2`; preserve pre-existing DESIGN-IS directories and user changes.
- Preserve six videos, eight guide identities, all six locales, original-language labels, native anchors, query/Back restoration, search and local reading/bookmarks.
- Keep both guide06 iframes in initial HTML; retain immediate video loading and no autoplay.
- Do not alter the OSEY image, approved mobile content order, reserved first-load layout geometry, project facts, hosting plan or account permissions.
- No new admin/CMS, account capture, paid service, extra generated media, speculative redesign or new decorative motion.
- Separate actual video play/fullscreen observations from geometry fixtures and emulated browser results; do not claim physical-device verification.
- Public QA uses DNT/GPC before loading and blocks usage/presence/RUM; no public draft text or reading records are seeded.

## Review focus

- Long translated headings and channel links must wrap without overflow at320px or shrinking tap targets.
- The mobile purpose text is visually available without duplicating the accessible link name or changing its route.
- Optional channel presentation must not change the home list's existing hierarchy or create nested interactive elements.
- Usage DOM tests remain fully intercepted on loopback, honor selected browser engine, and must never generate production events.
- Recovery documentation distinguishes a Worker version rollback from database restoration and keeps obsolete tunnel recovery historical.

### Task1 — Shared media presentation (root)

Files: `src/components/published-video-list.tsx`, its CSS module, `src/app/academy/page.tsx`, five locale dictionaries.

- [x] Capture current Academy heading/mobile purpose as the failing acceptance baseline.
- [x] Add optional `channelUrl?: string`, passed only by Academy from existing participation data, using safe existing external-link semantics. Heading and channel use existing typography/tokens,44px target and wrapping layout.
- [x] Keep a short localized video/summary cue alongside original-language/latest metadata on mobile, with full existing accessible link purpose retained.
- [x] Inspect mobile320/390/430, desktop1440, all locales, light/dark and keyboard states; preserve the home hierarchy and OSEY photo.

### Task2 — Verification entry points (independent implementer)

Files: package scripts, browser-check runner and a small tested check-discovery helper if needed; existing isolated usage test may use the common browser launcher.

- [x] Write and run a failing regression proving `verify-usage-client.ts` is selected exactly once with Node test/TypeScript arguments.
- [x] Add explicit `test:usage-client`; include the existing loopback-only test in full Chrome/WebKit check runs. Honor the selected browser engine and retain nonzero failure propagation and separate logs.
- [x] Run unit coverage, script syntax checks and the isolated usage browser suite with both available engines. Do not add browser execution to Cloudflare's source-build phase.

### Task3 — Current feature and recovery documentation (independent implementer)

Files: `README.md`, new current-operations document. Historical verification docs remain historical.

- [x] Reconcile six video/eight reading IDs, six locales, optional anonymous usage/presence, actual search-index policy, current photo, build/test commands and DEMO boundaries against source.
- [x] Document current Worker version rollback and post-rollback checks, DO/schema boundaries, backups and deployment-token renewal from verified existing evidence. Do not execute recovery or disclose tokens.
- [x] Link current entry points and clearly label old Mac/tunnel instructions as historical.

### Task4 — Release (root and QA/reviewer)

- [x] Independently review source changes, run appropriate unit/type/release checks, focused Chrome/WebKit UI/state/privacy checks and isolated real-video controls checks where available.
- [ ] Record verification, commit task files only and push existing branch; confirm Cloudflare success and public PC/mobile behavior.
- [ ] Save actual public screenshots and report outcome, preserved features and material verification limits.

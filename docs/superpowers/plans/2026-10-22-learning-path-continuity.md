# Learning Path Continuity Implementation Plan

> **For agentic workers:** Use subagent-driven-development with isolated module ownership; root integrates, reviews, verifies and deploys. The user explicitly authorized implementing recommendations1–3 and the attached-logo photo composite, so proceed without another approval gate.

**Goal:** Preserve selected learning topics and return context, carry the three-item topic reading order through details, distinguish summary reading from video entry, and add the supplied Academy seal above OSEY's open hand.

**Architecture:** Fixed allowlisted query context for the six existing topic paths; locale-aware shared client UI layered over the existing static export. Existing ordinary library returns, source guides, eight IDs/read/bookmarks and published-video order remain intact. A versioned composited photo uses the approved gesture image and user-supplied Academy mark, with original assets retained.

**Tech Stack:** Existing Next16.4/React19/TypeScript/CSS modules/Cloudflare Free; no new dependencies, APIs, credentials or paid services.

**Spec:** User approved audit recommendations1–3 in chat; reference DESIGN-IS-2026-10-22/03-verdict.md items1–3. Photo request specifically allows adding attached Academy mark over open palm while preserving existing person/pose/design.

## Global constraints
- Continue feat/odyssey-osey-community-mvp; preserve unrelated DESIGN-IS folders and existing photo originals.
- Six localized routes, browser/explicit return/history/reload/share, visible keyboard focus and mobile44px targets.
- No arbitrary from URLs/open redirects; accept only six topics and actual path membership. No global weakening of library-return guards.
- Ordinary eight-guide and five-video orders unchanged; topic context only changes its explicit path continuation. No automatic read/watch marking.
- Reading entry lands/focuses lesson-summary; video entry retains immediate player display, no click-to-load gate.
- Public QA uses DNT/GPC and RUM suppression. No synthetic analytics/presence events in production.

## Review focus
1. Invalid, duplicate, malformed or wrong-page topic context falls back to ordinary behavior; query/hash + language switching preserve only valid intent.
2. Browser Back/Forward, fresh reload and copied topic URL restore selected topic without history churn or stale Next router state.
3. Topic last item returns to its exact path; ODS issuance-supply continues to computing-power, not generic return-pool.
4. Summary fragment clears sticky header and focuses accessibly in Chrome/WebKit; ordinary video links and progress storage remain unchanged.
5. Brand seal stays legible/proportional on the open-palm negative space and does not alter identity/occlude face; fallback/original hashes and static responsive variants are validated.

## Tasks
- [x] Write failing pure path/URL validation tests; implement shared model and topic URL state.
- [x] Add contextual return/next/terminal components and localized labels; root integrates details without conflicting global reading-next controls.
- [x] Write focused reading-intent tests; distinguish reading links, preserve query/list origin and normal video entry; verify focus.
- [x] Use built-in image editing with approved photo and attached mark; inspect identity/logo fidelity, save versioned project asset and provenance, update responsive build verification.
- [x] Independent review; unit/type/localization/release build and local Chrome/WebKit six-language/mobile/desktop regression plus screenshots.
- [ ] Scope commit/push, confirm Cloudflare success, opted-out public PC/mobile QA, retain owner analytics functionality.

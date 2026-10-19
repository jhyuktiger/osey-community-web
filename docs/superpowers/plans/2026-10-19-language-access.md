# Language Access and Learning Entry Implementation Plan

> **For agentic workers:** Use subagent-driven-development for independent quantity/media work and a fresh whole-change review before release.

**Goal:** Give all six editions a visible language control, natural count/name labels and direct Academy-summary access while preserving the approved design, portraits, search and learning state.

**Architecture:** Keep the authored Korean/static locale compiler and existing branch. One shared language switcher retains desktop native-details links and adds an accessible native-dialog bottom sheet on narrow screens. Shared i18n labels handle count grammar and summary links without duplicating pages or introducing services.

**Tech Stack:** Next16.4 static export, TypeScript, CSS Modules, native HTML dialog, existing React/Playwright/Cloudflare Git build.

**Spec:** Approved priorities1–3 in this conversation; visual context `.impeccable.md`.

## Global Constraints

- Preserve photo/logo bytes, financial values/conditions/dates, content IDs and learning/bookmark storage.
- Always expose the compact language entry, including1280px foreign editions; native language names remain in the list.
- At<=760px use a modal bottom sheet with48px rows, close/Escape/backdrop, focus restoration, scrolling in short viewports and reduced motion.
- Move theme into the menu on narrow screens so320px retains the existing logo and44px search/menu targets. Desktop theme remains available.
- Remember only explicit user language choices in optional localStorage. A clean Korean root entry may resume that saved edition; explicit localized/detail/query/hash addresses and browser Back keep their requested content. Invalid or unavailable storage is harmless.
- Native links and existing no-JS footer choices remain available; no navigator/IP language inference or translation APIs.
- Summary navigation precedes real videos, uses the existing summary target and never marks a lesson as read.

## Review Focus

-320×568 and landscape short screens; native-dialog focus/scrolling and sheet resize to desktop.
-Keyboard and outside dismissal of desktop language links; menu/search/theme remain usable.
-Current path/query/hash and safe nested return route survive language switching, saved preferences never override explicit shared pages.
-EN/ES singular/plural and ID spacing, both visible and accessible node labels, with exact amounts unchanged.
-Summary hash navigation focuses the article, respects reduced motion and leaves reading/bookmark state intact.

## Tasks

- [x] Add failing preference/count and focused browser regressions against the current source/build.
- [x] Implement always-visible language entry, responsive bottom sheet and menu theme placement with preference validation.
- [x] Correct duplicated node labels and complete month/minute expressions across six languages.
- [x] Add localized Academy-summary jump above published videos and keyboard-focusable summary target.
- [x] Run unit/type/release checks, Chrome/WebKit responsive and interaction regressions; review screenshots and source independently.
- [ ] Commit only this change, push the existing approved branch and verify osey.app. Preserve initial failures and release evidence in ignored `test-results/language-access/`.

Chrome native prepaint-root redirect leaves abandoned-loader request events unclosed in Playwright/CDP; preserve strict63/66 report with CDP proof of fully terminated current document. All functional assertions and WebKit66/66 pass. See docs/57-language-access.md.

# Menu and inquiry refinements implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development for independent header and inquiry work; root integrates, reviews, verifies and deploys.

**Goal:** Fix mobile logo navigation and make inquiry limits and recipient copying clear within the approved design.

**Architecture:** Reuse the header's existing navigation-close function. Keep inquiry draft state and mailto behavior in InquiryComposer, using a small pure limit helper and an independent useCopyFeedback instance for recipient copying.

**Tech Stack:** Existing Next.js 16.4, React 19.3, TypeScript, CSS modules and six localized static editions.

**Spec:** User-approved three changes in this conversation: mobile menu close, inquiry character/limit feedback, recipient address copy; preserve design, portrait, search and learning; verify PC/mobile and publish to osey.app.

## Global constraints

- Continue `feat/odyssey-osey-community-mvp`; preserve existing untracked design audits.
- No photo, business-content, search, learning-storage, API, privacy or hosting-plan changes.
- Keep limits 120/4000/2000 and count using native UTF-16 units to match maxlength.
- Compact inline feedback, existing colors/fonts, keyboard accessibility and 44px touch targets; all six locales.
- Never silently truncate oversized pasted content. Reject that paste and keep the current draft/selection with a clear hint.
- No email sending or collection; existing mailto still opens the user's email app for manual sending.

## Review focus

1. Same-home logo, current menu item, keyboard, modified clicks and inquiry departure guard remain consistent.
2. Selected-range replacement, exact-fit paste and oversized paste retain the intended content and focus.
3. Emoji, line endings and native IME do not acquire manual slicing or data loss; limit feedback matches the effective value.
4. Recipient clipboard rejection/pending/success is independent of full-message copy and does not mark a draft dirty.
5. Long translations at 320px, dark theme, described hints and polite announcements remain readable without introducing large instruction blocks.

## Task 1 — Header navigation

Files: `src/components/header.tsx`, new `scripts/verify-menu-inquiry-refinements.mjs`.

- [x] Capture RED: on unchanged static output the mobile home logo leaves the menu open.
- [x] Add onNavigate to the brand link, reusing selectMenuPage('/'). The installed Next Link guide confirms this only runs on SPA navigation.
- [x] Verify logo tap/Enter closes the menu and restores main focus, while blocked inquiry navigation and modified clicks preserve their behavior.

## Task 2 — Inquiry limits and recipient copying

Files: `src/components/inquiry-composer.tsx`, its CSS module, minimal helper/tests and localized labels or dictionary entries.

- [x] Capture RED: counters and recipient-copy control are absent on the unchanged output.
- [x] Write tests for effective pasted lengths, selected ranges, exact boundaries and newline normalization; implement only the required helper.
- [x] Add concise associated counters and contextual limit/paste feedback to the three fields.
- [x] Add a small address-only copy control with independent pending/success/failure state and a selectable fallback address.
- [x] Verify existing message copy, draft guard and mailto payloads remain intact; never send an email during testing.

## Task 3 — Integration and release

- [x] Run unit tests, type/localization validation and the release static build.
- [x] Inspect PC/mobile screenshots and all six language narrow layouts; test Chrome and WebKit with meaningful boundary and clipboard failure cases.
- [x] Independent source review plus polish pass; record actual results and limitations.
- [x] Commit only this change's files and push the existing deployment branch.
- [ ] Confirm Cloudflare deployment and public real-browser checks, preserving the free plan. Inspect clone/build stages promptly if the pipeline stalls.

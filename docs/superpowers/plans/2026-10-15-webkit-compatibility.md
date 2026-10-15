# WebKit Compatibility Verification Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Extend the completed Chrome review with repeatable WebKit and touch-emulation evidence while preserving the approved product.

**Architecture:** Share browser launch selection across the existing verification scripts; keep their user-behavior assertions. Add one touch-specific smoke script and record engine/version and emulation boundaries. Change production code only after reproducing a concrete defect.

**Tech Stack:** Next.js16.4, React19.3, Playwright1.64, Chromium/installedChrome, WebKit27.2.

**Spec:** `docs/18-full-code-review.md` remaining Safari/iPhone/VoiceOver gap and the user's instruction to proceed to the next task.

## Global Constraints

- Continue `feat/odyssey-osey-community-mvp`, base6384172; preserve existing approved design, OSEY white-shirt portrait and content.
- No domain purchase, DNS change, external hosting deployment or financial/authentication integration.
- Keep the running production preview and tunnel available.
- Distinguish PlaywrightWebKit/device emulation from physicaliPhone, shippingSafari and VoiceOver.
- Browser binaries may live in `/private/tmp/odyssey-webkit-browsers`; no dependency or lockfile update.

## Review Focus

- Native dialogs: touch dismissal, focus return, short viewport controls and body-scroll cleanup.
- Query input: rapid edits, same-route navigation, filtered detail return and Back/Forward.
- Reading storage: manual check/undo, recent visit, denied storage without invented records.
- Native touch: actual tap activation, portrait fit, no horizontal overflow, responsive controls.
- Platform boundaries: clipboard fallback and no-JavaScript routes; keyboard, browser chrome and VoiceOver remain physical-device checks.

## Task1: Run the existing behavioral contract in WebKit

**Files:** Create`scripts/browser-engine.mjs`; modify browser imports/launch in existing `scripts/verify-*.mjs`, `scripts/run-browser-checks.mjs`, and `package.json`.

**Interfaces:** `launchBrowser():Promise<Browser>` reads`TEST_BROWSER_ENGINE=chromium|webkit` (defaultchromium), uses `TEST_BROWSER_CHANNEL||chrome` onlyforChromium; logs actual engine/version. Runner inherits engine and records it in its summary.

- [x] First run WebKit launch against the real production home and confirm actual engine/version/status.
- [x] Add the shared launch helper, reject unsupported engine values before launch and replace only existing import/launch boilerplate. Preserve all test assertions.
- [x] Add`test:webkit` to run existing browser runner with theWebKit engine and a separate default output folder.
- [x] Run the WebKit suite; retain failures, investigate causes, and change app code only with a failing real-behavior reproduction.
- [x] Verify defaultChrome selection and targeted existing behavior still work.

## Task2: Exercise touch and publish bounded verification evidence

**Files:** Create`scripts/verify-mobile-touch.mjs`, `docs/19-webkit-mobile-validation.md`, and selected evidence in`screenshots/webkit-mobile/`; update`README.md`.

**Interfaces:** Touch script consumes`launchBrowser`, `TEST_BASE_URL`, `TEST_CASE`, `TEST_SCREENSHOT_DIR`, and reports actual engine/version plus`emulated:true`.

- [x] Use real touch-enabled contexts and`locator.tap()` for menu/search, guide return, reading undo, participation choices and document modal controls.
- [x] Check portrait contain/single presence/mobile order and 320/390/landscape layouts without replacing approved assets.
- [x] Run the touch script in both engines and save browser-error/geometry evidence.
- [x] Independently review new test infrastructure and any confirmed product fix. Run applicable unit/type/build checks only when source changes justify them.
- [x] Write concise report with real-device Safari/keyboard/VoiceOver checklist, preserve failed raw logs, link preview/screenshots and commit this verified change on the current branch.

## Execution note

The user already instructed execution. Root executes shared infrastructure; an independent agent handles the isolated touch script and another performs a read-only platform-risk audit. Existing branch and production app stay in place. This task is verification infrastructure; no product behavior is approved for speculative changes.

## Outcome

Chrome24/24 PASS; WebKit22/24 with two document-replacement access-control diagnostics retained, not relabeled as success. Both touch suites8/8, unit70/70, typecheck/build PASS. Production changes are limited to header search opener focus and zero reduced-motion transitions. See docs/19-webkit-mobile-validation.md for evidence, native clipboard rerun, platform test adaptations, upstream comparison as inference, and physical-device gaps.

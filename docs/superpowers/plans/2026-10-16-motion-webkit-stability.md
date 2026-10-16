# Academy Motion and WebKit Stability Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans to implement each independently owned task.

**Goal:** Resolve the remaining motion and WebKit failures while preserving the approved UI, images and free hosting.

**Architecture:** Correct the browser fixture's live-request barrier without touching product networking. For motion, compare cached and delayed destination commits and exact shared identity registration; distinguish fixture timing from a demonstrated product defect before choosing any product change.

**Tech Stack:** Installed Next16.4, React19.3, Playwright1.64, TypeScript; existing Cloudflare static export.

**Spec:** `docs/superpowers/specs/2026-10-16-motion-webkit-stability-design.md`

## Global constraints

- No image, design, content, storage-key, CORS, paid-service or dependency changes.
- Preserve the strict error guards and 180–240ms/12px motion assertions. No success by filtering errors, increasing timeouts or repeated retries.
- Production changes require a failing regression and a fresh static build; preserve the current live deployment until validation.

## Review focus

- Pending resize-driven prefetches when a fixture is replaced; native GET/reload/Back remain real user interactions.
- Deep-scrolled list → detail retains the OLD list geometry and uses matching number/title identities when the destination commits with navigation.
- Cold destinations and rapid/canceled/history navigation retain native navigation and learning context.
- Filtered 07→08→list→Back/Forward retains the original row within12px; wait for the matching DOM, not only the URL.
- Reduced motion, blocked storage, cold destination, direct/hash entry and no-JS retain native behavior.

### Task1: Live network quiescence in fixture navigation

**Files:** `scripts/browser-engine.mjs`; a focused browser-navigation regression script.

**Interface:** Keep `navigateDocument(page, url, options)` and its response unchanged. A private per-page tracker observes request/finished/failed activity before the first fixture load.

- [x] Reproduce the old helper entering goto with requests still active; preserve actual-app and delayed-real-image red evidence.
- [x] Promote the real-request fixture regression and run it against the old helper, expecting a pending-request assertion failure.
- [x] Replace the stale lifecycle check with live in-flight tracking and500ms quiet, using a bounded timeout with pending URL diagnostics.
- [x] Verify the regression, static search, Academy return and participation URL in WebKit; keep all pageerror assertions active. Fresh results:4/4,7/7,11/11,4/4, exit0.

### Task2: Shared-motion capture and route readiness

**Files:** `scripts/verify-academy-motion.mjs`; focused diagnostic/regression helpers if required. Product files remain unchanged unless a deterministic product regression identifies a necessary change.

**Interfaces:** Preserve existing list-position, continuation and native Link APIs. Test observations identify each native transition's old/new destination, ready/finished state and selected identity.

- [x] Capture native update/ready/finished geometry and test the scroll hypothesis. A controlled unchanged1031px scroll still produced all12 pairs, refuting scroll position alone; no scroll-intent hook was implemented.
- [x] Compare a fully cached UI round trip with controlled cold destination loading and shared identity registration. Preserve strict12-pair assertions for the cached contract and native navigation for the cold contract.
- [x] Confirm the filtered Back failure's exact DOM/href timing, then synchronize the existing test to the actual destination commit while retaining its final filter/row assertions.
- [x] Verify all12 shared pairs, cold navigation, history/direct/hash/keyboard/storage/reduced/no-JS regressions against the unchanged production export. Chrome and WebKit each10/10,12paired samples, errors0.

### Task3: Integrate, review and deliver

- [x] Independently review helper cleanup, error coverage, transition lifecycle and preservation requirements.
- [x] Run unit/type/export checks and scoped Chrome/WebKit/mobile regressions; preserve every initial failure. Final32-script results combine29 initial passes and corrected resume/home/terms reruns, all with provenance.
- [x] No product code or hosting configuration changed, so no deployment is required. Public HTTP7/core10/touch8 pass while the three Mac services remain unloaded and port3000 stays closed.
- [x] Save current mobile/desktop evidence and update the stability report. Only this task's files are ready for a commit on the existing branch.

## Evidence-driven verification extensions

- Align the stale no-JavaScript home-search and portrait URL assertions with the already approved free static contract. Preserve real GET, exact catalog links, original/approved static image paths and all JavaScript behavior guards.
- Explicitly prepare normal persistence/reload tests before their unchanged native reload calls. A Chrome A/B reproduced orphaned old-document requests without this precondition and3/3 clean scenarios with it.
- The first32-script WebKit run found Academy resume's final error guard failing after12 functional groups; keep the failed run and investigate that consumer separately. Do not claim whole-suite success from functional groups alone.
- The same full run found URL-before-DOM timing in home search and an obsolete mobile caption/photo order assertion in terms readability. Corrected scoped reruns pass12/12,10/10,6/6 respectively, preserving all error guards and the existing approved mobile layout.

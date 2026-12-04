# Sea Apple Materials Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans. Steps use checkbox syntax for tracking.

**Goal:** Preserve the glass beach UI while correcting confirmed material readability and preference gaps.

**Architecture:** Refine existing shared CSS variables and component overrides. Test the shipped stylesheet cascade in a browser fixture; manually verify the real local app.

**Tech Stack:** Plain CSS/HTML, Three.js, existing Playwright browser checks, Cloudflare static export.

**Spec:** `docs/superpowers/specs/2026-12-02-sea-apple-materials-design.md`

## Global constraints

- Preserve blue `#1755e8`, existing font, copy, scene, geometry and interaction behavior.
- No new dependency or system-wide skill/configuration changes.
- Preserve unrelated upstream work and untracked audit files.

## Review focus

- Busy/dark scene beneath small labels: minimum 4.5:1 computed contrast on black/white extremes.
- Accessibility preference changes after render: opaque controls and no blur.
- Active joystick retains opaque fallback, selected run state still distinguishes selection.
- Narrow landscape: targets remain reachable and sheets scroll; keyboard focus returns after dismissal.
- Nested card overrides apply only where an outer frost exists; standalone controls retain their material.

### Task 1: Material checks and minimal CSS corrections

**Files:** `scripts/verify-sea-materials.mjs`, `public/sea/sea.css`, `desktop-ui.css`, `sled-ui.css`, `photo-booth.css`.

- [x] Add browser computed-style checks for contrast, preferences and nested frost.
- [x] Run against baseline and confirm the intended failures.
- [x] Apply material opacity and preference fixes; remove nested frost only.
- [x] Run checks and touch layout regression; inspect actual app at desktop/portrait/landscape.

### Task 2: Review, release and verify

- [x] Independent review; address confirmed defects.
- [x] Required release build and relevant entry/menu browser checks.
- [ ] Record evidence, commit, safely push; wait for deployment.
- [ ] Confirm published resources and public UI; report scope and device limitation.

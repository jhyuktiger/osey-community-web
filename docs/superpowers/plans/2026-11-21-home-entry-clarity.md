# Home Entry Clarity Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for the shared homepage implementation. Independent locale/test work may run in parallel.

**Goal:** Make homepage reading order, clickable shortcuts and optional activities immediately understandable.

**Architecture:** Server-rendered numbered navigation, native fragment navigation and CSS Modules. Reuse all current destinations, media and continuation components; introduce no state or dependency.

**Tech Stack:** Next16.4.5, React19.3, TypeScript, CSS Modules, native Chromium/WebKit.

**Spec:** docs/superpowers/specs/2026-11-21-home-entry-clarity-design.md

## Global Constraints

- Preserve approved images/motion, blue/Bitcoin yellow, seven languages, search/learning/game records and existing destination URLs.
- No human-proofreader MCP or Claude Code review.
- Preserve the three pre-existing modified StockFi/readability browser scripts; stage only this task.
- Work in the existing authorized deployment checkout, coordinating independent file ownership. Do not modify unrelated assets or history handling.

## Review Focus

- A fresh visitor must identify numbered items as optional direct links in a recommended order, not completion states.
- Every complete row must have a usable touch area and visible keyboard focus.
- Native section links must reveal the correct heading below the sticky header in both engines, including reduced-motion and no-JavaScript use.
- Long translations and200% zoom must not clip or overflow. Do not undo the prior scroll reduction with new descriptive blocks.
- Existing beginner sequence01→02→05, search return, media motion and saved records must remain intact.

### Task1: Homepage hierarchy and navigation

- [x] Capture the misleading bar/priority baseline and a failing native contract against the old static output.
- [x] Replace HomeJourney track with nav[data-home-journey], visible purpose/instruction and native ordered links numbered1–3.
- [x] Keep the primary /start action; secondary #home-learning action replaces duplicate /about, which remains step1.
- [x] Move the existing numbered navigation before tutorial/search. Put existing game circle and beach card in aside[data-home-play] after HomeContentPanel.
- [x] Give the existing learning band idhome-learning, tabindex−1, headinghome-learning-title and calm target/focus accent with sticky-header clearance.
- [x] Verify representative mobile/PC screenshots, actual keyboard/touch/anchor behavior, no-JS/reduced-motion, long-language/zoom and record preservation.

### Task2: Localization and existing check contracts

- [x] Add six dictionary translations for only three new complete Korean sentences/labels.
- [x] Update the four journey browser checks to use meaningful numbered-nav selectors and unchanged URLs; remove obsolete fake-line animation expectations.
- [x] Run relevant checks plus required type/content/static build and unit release suite.

### Release

- [ ] Review the exact diff and preserve unrelated work, commit/push through existing Git/Cloudflare workflow.
- [ ] Verify the deployed homepage passively in both native engines and report any actual limitations.

## Verification record

- The native contract failed against the previous output because no numbered navigation was exposed. Baseline captures: `/private/tmp/osey-home-entry-baseline-20261121/`; RED receipt: `/private/tmp/osey-home-entry-red/report.json`.
- Required checks passed: 1,986 unit tests, TypeScript, content inventory, approved media hashes and the 3,544-file public static export.
- Native acceptance: 23 original cases plus one focused 200%-equivalent reflow case passed in each engine. Method: 720×450 CSS viewport, equivalent to responsive reflow at 200% of 1440×900; not physical browser zoom. No overflow/runtime errors or changes to seeded reading/bookmark/game records. A bounded motion case plays and pauses the actual approved portrait loop.
- Native learning anchors work with keyboard and JavaScript disabled, with target focus below the sticky header. All languages retain the original three destinations.
- Same-engine heights: KO390 WebKit 3114→3361 (+247px), KO1440 Chromium 2298→2434 (+136px), ES320 WebKit 3816→3980 (+164px). The added space explains the real clickable reading order through 48px links. Optional play is after reading/search; the site remains substantially shorter than before the earlier simplification.
- Source/spec review passed. Stale legacy assertions were corrected for aria-labelledby, zero animation on the numbered navigation only, and the current visible search-kind label 학습. Approved game/photo motion remains unchanged.
- Legacy journey WebKit passed 6/6 without page errors. Legacy Chromium stops before cases on its existing 5-second request-drain wait for the unchanged approved portrait MP4; it is not reported as a passing run. Focused native Chromium checks separately verify the actual portrait and navigation. No shared request-tracking or product-media workaround was added.
- Reports: `/private/tmp/osey-home-entry-release-{chrome,webkit}/report.json` and `/private/tmp/osey-home-entry-zoom-{chrome,webkit}-final/report.json`. MCP proofreading and Claude Code review remain disabled.

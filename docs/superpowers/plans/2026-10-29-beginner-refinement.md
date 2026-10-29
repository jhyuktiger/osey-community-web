# Beginner Refinement Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for inline implementation; delegate independent evidence/QA and obtain one fresh whole-change review before publication.

**Goal:** Apply approved1–3 while preserving OSEY identity and functioning search/learning, verify PC/mobile and publish osey.app.
**Architecture:** Direct edits to existing server-rendered copy/native disclosure and scoped mobile comparison styles. No new service or state layer.
**Tech Stack:** Next16.4.3/React19.3, TypeScript/CSSModules,7locale static export, Playwright Chromium/WebKit.
**Spec:** docs/superpowers/specs/2026-10-29-beginner-refinement-design.md

## Global Constraints
Baseline ae901100; existing feature branch. Preserve photo/design/IDs/URLs/conditions/units/rates/free configuration. Final Korean must attempt actual MCP after privacy check; failure keeps authored draft and is reported, never paid fallback. No mutation/API/analytics/external media transport during QA. Historical DESIGN-IS directories untouched.

## Review Focus
- Full prior technical checklist answers stay discoverable and intact after folding; currentCheck and guide return targets remain visible.
- Node definition is accurate; policy dates/rates/no-return qualification remain ahead of purchase-related actions.
- Mobile caption/source accessibility and all9rows stay available;44px targets and keyboard heading focus retained at320px and long-language labels.
- NoJS disclosure works, language compilation does not miss new keys, storage/search/learning state behavior unchanged.
- Same comparison URLs/history and actual first row visibility, not only a CSS/source assertion.

### Task1: Plain explanation and checklist detail
**Files:** src/app/nodes/page.tsx, src/data/participation-checklist.ts, src/app/start/page.tsx, src/app/start/checklist.module.css;6message dictionaries.
**Consumes:** existing nodeLearningSummary first sentence and prior checklist answer/currentCheck/links.
**Produces:** unchanged IDs/questions with plain answer+verbatim detail; native closed disclosure.
- [x] Independent baseline acceptance RED before source edits.
- [x] Freeze final authored copy and preserve-map; actual MCP attempt with privacy clearance.
- [x] Apply direct markup/data/CSS and6locale keys; verify original detail facts remain exact.
- [x] Run existing relevant unit tests, type/locales checks and inspect diff.

### Task2: Mobile comparison hierarchy
**Files:** src/components/nodes-panel.tsx, src/components/participation.css, src/app/nodes/nodes.module.css only if needed.
**Consumes:** unchanged compared rows, selection/hash focus, stable table caption/aria association.
**Produces:** native320jump with first actual price row bottom<=780px, no smaller typography.
- [x] Observe baseline native placement RED.
- [x] Reduce inherited mobile top clearance and compact tools/source placement, retaining table semantics and full source details.
- [x] Release build; independent native GREEN two engines + all languages; inspect screens and source/value/controls preservation.

### Task3: Release validation
- [x] Full unit/type/locales/release checks and unchanged brand bytes.
- [x] One fresh most-capable whole-change review; fix material regressions with meaningful RED→GREEN.
- [ ] Commit approved paths, push existing branch, require exactSHACloudflare success.
- [ ] Passive public PC/mobile and HTTP checks; report scope/MCP limitation and clean owned runtime/evidence scratch.

Evidence: test-results/beginner-refinement-2026-10-29/. Final publication receipt stays there to avoid modifying a commit solely to record its own SHA.

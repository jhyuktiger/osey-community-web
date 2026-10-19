# Discovery refinements and EP.01 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Apply approved audit items1–3 and publish the user's first YouTube Short throughout the existing Academy entry points.
**Architecture:** Small changes in the existing components/styles and Academy data. Preserve the static export, existing local stores and URL/Back contracts. Independent node and material changes can be delegated in the shared feature checkout; root owns search/video and integration.
**Tech Stack:** Next16.4, React19.3, TypeScript, CSS modules, Sharp, Playwright Chromium/WebKit, free static Cloudflare hosting.
**Spec:** User approval of DESIGN-IS-2026-10-19/03-verdict.md items1–3 and supplied https://youtube.com/shorts/lgdE_U85d4I?feature=share, title “오디세이, 어떤 프로젝트인가요? | EP.01”.

## Global Constraints
- Continue existing feat/odyssey-osey-community-mvp as user requested earlier; preserve unrelated audit folders. Product tree initially clean.
- Existing approved OSEY photo/logo/OG, source PDF/full previews, search filters/return states and manual local learning must remain.
- Video plays only on request via validated YouTube ID; provide direct YouTube fallback. EP02–08 remain preparation status; no automatic learning completion.
- Source count2, summaries8, guides19 derive from data, no fake visitor/social metrics.
- No new dependency, server submission, data collection, paid hosting, or transaction feature.

## Review Focus
- Field padding and icon focus input; clear button remains independent, labelled,44px and keeps input focus.
- Node return focuses visible selection heading and preserves selected IDs/history, no-JS anchor works.
- Tiny thumbnails preserve document appearance, have reserved dimensions/fallback, full original previews unchanged.
- Supplied Shorts URL passes exact host/ID validation; evil host/path/malformed IDs rejected; no initial third-party iframe requests.
- EP01 publication doesn't mark text as read or state that all8 videos are available; search indexes remain coherent.

### Task1: Search touch and node return
Files: guide-library.tsx/library.css; nodes-panel.tsx and local styles; node-basics content destination; focused browser verification.
- [x] Verify current padding bug and missing return against saved audit evidence.
- [x] Expand field input hit height/focus wrapper safely; add native node return anchor/focus and contextual guide link.
- [x] Check mobile/desktop, keyboard, selected IDs and Back with existing browser tests.

### Task2: Source summary
Files: content-library-summary.tsx/.module.css; resource data if required; public/previews small derived assets; existing content/contact verification.
- [x] Use document-like thumbnails, visible “원문 자료2개” count, small local derivatives.
- [x] Preserve full previews and fallback; check320/390/1440, dark, load failure and byte reduction.

### Task3: Publish EP01
Files: academy.ts; video-player.tsx/.module.css; Home/Academy current availability copy; safety.ts and safety unit cases; focused browser verification.
- [x] Add Shorts URL acceptance tests and observe failure; implement exact URL parsing without weakening official external-resource allowlist.
- [x] Wire EP01 URL/title and video availability; expose click-to-load nocookie player and permanent direct YouTube fallback. Keep original learning title/photo.
- [x] Update stale all-preparation messages; preserve later preparation and local read state.

### Integration/release
- [x] Unit/type/static release build; focused tests in Chromium and WebKit, search/learning/return/resource regressions as appropriate.
- [x] Fresh reviewer over scoped diff; correct material issues.
- [ ] Capture PC/mobile screens, commit only scoped files, push approved development branch for existing automatic Cloudflare build.
- [ ] Verify live revision/assets and focused public flows; report honest playback limits and final links.

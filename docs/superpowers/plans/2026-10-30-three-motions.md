# Three Interaction Motions Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development for the independent panel and Academy scopes, with parent-owned native disclosures and integration.

**Goal:** Add the three approved small interaction transitions without changing content, photographs, navigation or learning behavior.

**Architecture:** Existing CSS handles entry-only panel/disclosure effects, with immediate native exits. A bounded optional Web Animations enhancement on the existing Academy results node runs only after an explicit topic change. No new runtime dependency or full-page transition.

**Tech Stack:** Installed Next16.4.3/React, CSS Modules, native dialog/details and optional Element.animate.

**Spec:** User approved the preceding three-item table:140–180ms search/menu/theme entry;160–220ms FAQ/node disclosure content;120–160ms Academy manual topic results. Claude Code review is deferred until the user returns from Hong Kong and requests it; MCP content proofreading stays disabled.

## Constraints and review focus
- Critical node date/rates/qualification remain outside folded content; no business-data or image changes.
- Focus, Escape, route navigation and exits respond immediately; do not wait for animation completion.
- No Academy result motion on initial rendering, hydration, query/IME edits, native history/return or state restoration.
- Stable input/result/list/article identities, keys, URLs and stored reading/saved state remain.
- Reduced motion disables each new effect. Native no-JavaScript content/disclosures keep working.
- Avoid height/scroll animation, arbitrary stagger, continuous movement, photo motion or opacity-hidden initial reading content.
- Seven languages and the repaired header zoom geometry remain intact.

## Task1: Panels
Files: global-search.tsx/.css; header.tsx/header.module.css; theme-picker.module.css.
- [x] Observe baseline missing panel entry effects in both native engines.
- [x] Add160ms/4px search and mobile-menu entry,140ms theme-popup entry; native exit remains immediate.
- [x] A metadata-only marker distinguishes explicit search opening from restored search; no search logic changes.
- [x] Check immediate focus, typing, Escape, route destinations, native Back and reduced motion.

## Task2: Native disclosures
Files: faq-panel.tsx plus scoped/shared disclosure CSS; node-policy-comparison.tsx/.module.css; nodes/page.tsx and nodes.module.css as necessary.
- [x] Observe native FAQ/node content opens without its proposed body effect.
- [x] Add180ms opacity/tiny-transform entry on the direct body only and a scoped node chevron; retain native details behavior.
- [x] Preserve existing FAQ arrow feedback, source metadata, IDs, page39 links and no-JavaScript operation.
- [x] Check open/close/reopen, keyboard, focus, scroll, source access and reduced motion.

## Task3: Academy topic results
Files: academy-library.tsx; no CSS/helper abstraction unless justified.
- [x] Observe explicit topic changes have no result transition while existing chip motion is distinguished.
- [x] Add140ms opacity-only enhancement to the stable result container for a consumed matching topic intent.
- [x] Cancel on query, URL restore, unmount, pagehide and reduced-motion changes; unsupported APIs fail open.
- [x] Check one motion per changed topic, no rerun on typing/same-topic/history, and preserved keys/scroll/8guides/9videos.

## Integration and publication
- [x] Compare actual static baseline and final bytes in Chromium/WebKit, seven languages,320/390/1440, dark/reduced/no-JS, header640×2 and protected assets.
- [x] Run release checks and implementation-focused review, without invoking Claude Code or MCP proofreading.
Publication protocol: commit/push through the existing Git-connected service, then verify the exact Cloudflare Ready/100% commit/version and normal/animated production states. The separate public verification receipt records completion; first failures and final evidence remain separate.

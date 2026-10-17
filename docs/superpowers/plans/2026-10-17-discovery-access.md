# Discovery Access Implementation Plan

> **For agentic workers:** Use the approved audit priorities 1–3. Implementation is authorized in this session; do not ask for a repeated approval.

**Goal:** Reduce mobile distance to node comparison, expose off-screen guide columns, and provide support task jumps while preserving the approved UI and functionality.
**Architecture:** Small page-local navigation/disclosure changes plus one client table wrapper with measured overflow. Use native links/details, existing theme tokens, CSS Modules, no dependency or backend changes.
**Tech Stack:** Next16.4 static export, React19, TypeScript, Playwright Chrome/WebKit, Cloudflare free static assets.
**Spec:** User approval of prior 1–3 recommendations; DESIGN-IS-2026-10-17/03-full-site-followup/03-verdict.md and 01-evidence.md E1–E3.

## Global Constraints

- Existing feat/odyssey-osey-community-mvp branch and automated deployment are user-selected. Work in this checkout; preserve unrelated untracked DESIGN-IS artifacts; stage only this task's explicit files.
- Preserve source node policy: 2026.11.01 newly joining nodes, two computing benefits each25%→20%, other benefits/rules unchanged, no cash-yield guarantee, original notice reachable.
- Preserve original OSEY photos/logos and home design, search ranking/aliases, local learning/bookmarks, FAQ filters, current email draft and no automatic sending.
- No wallet/payment/staking execution, account or paid-service settings, new dependencies, or new animated decoration.
- Reuse existing44px targets, visible keyboard focus, native no-JS fallbacks, same-page hash/back navigation. No autofocus of mobile inputs.

## Review Focus

- Current hash changes/repeated link clicks/back/forward must focus and reveal the correct destination below sticky header, including empty comparison state.
- Guide overflow updates on resize/font/content and scroll; hints must disappear for fitting tables, reveal all original columns and not cover cell text.
- JavaScript off: real section anchors, policy details and native horizontal table scrolling still work.
-320px/390px/light/dark/reduced-motion layouts must not overflow or hide key policy facts; retain desktop structure and readable type.
- Existing search, Academy learning, node selection query restoration and current email subject/body must remain intact.

## Task 1 — Node task navigation and compact policy

Files: nodes/page.tsx and new page-local module/focus helper if needed; nodes-panel.tsx target tabindex only; node-policy-notice.tsx/module.css. Owner: node worker.
- [ ] Root runs meaningful browser baseline with absent node task-nav/guide hint/support task-nav assertions (expected failure).
- [ ] Add introduction-adjacent links to selection and comparison heading; focusable targets and hash restoration using existing conventions.
- [ ] Keep core notice date/new-joiner/rates/two item names visible; original table/explanation/source in a native default-closed detail, retaining existing references and source data.
- [ ] Reuse existing policy tests and verify source assertions; no build while other workers edit.

## Task 2 — Guide table discovery

Files: new guide-table component/module.css; guides/[id]/page.tsx table wrapper. Owner: guide worker.
- [ ] Keep table header/data/caption semantic content unchanged. Add measured overflow hint outside region; focusable native region.
- [ ] Observe scroll/resize including font/layout changes, clean listeners/observers; SSR/no-JS still scrolls. Add subtle actual-overflow edge indicators without obstructing data. Avoid sticky columns if more complexity than needed.
- [ ] Update hints based on remaining direction, show none for fitting tables. No new idle motion.

## Task 3 — Support task jumps

Files: support/page.tsx/support.module.css/support-hash-focus.tsx and FAQ target tabindex/id if needed. Owner: support worker.
- [ ] Add compact intro-adjacent native links 질문 검색→#faq, 이메일 문의→#inquiry, 공식 자료→#resources-title.
- [ ] Extend existing hash focus logic for these targets; focus headings/sections, never input. Handle native click/repeated clicks/direct deep links/history.
- [ ] Preserve FAQ/form/resources content and existing #official-links entry.

## Integration / verify / ship

Owner: root; task workers share this checkout but disjoint files, do not build or Git mutate.
- [ ] Review changes independently with a fresh reviewer; adjust only actual issues.
- [ ] npm run build:release (96 existing unit tests/typecheck/static export) then freeze output for browser runs.
- [ ] Focused discovery browser behavior checks at1440/390/320, no-JS, overflow resize/keyboard, native disclosure, hash/history; Chrome + WebKit. Existing node-policy/mobile-node/public-ux/inquiry checks relevant to scope. Capture desktop/mobile actual screenshots.
- [ ] Verify image hashes and inspect screenshots; no physical iPhone claim.
- [ ] Commit related source/scripts/docs only and push selected branch; existing Cloudflare Git build deploys.
- [ ] Confirm live unique new elements, rerun focused public Chrome/WebKit and retained search/learning checks; save screenshots and report.

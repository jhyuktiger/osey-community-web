# Inquiry guidance and metadata polish

> **For agentic workers:** Use subagent-driven-development for the independent inquiry and metadata tasks; keep the approved existing branch and unrelated audit files intact.

**Goal:** Finish approved priorities4–5: reduce repeated inquiry instructions and align small library information while preserving the design, OSEY photo, search and learning behavior.

**Architecture:** Refine the existing composer and CSS. Show the auto email subject compactly with an accessible edit disclosure; keep one primary explanation per privacy/manual-email/fallback purpose. Use consistent scoped metadata sizes and wrapping without global typography or footer changes.

**Tech stack:** Existing Next16.4/React/TypeScript static export and CSS Modules, six-language source compiler. No new dependency, server persistence or paid service.

**Spec:** User-approved priorities4–5 from DESIGN-IS-2026-10-19/followup-793cd9e/03-verdict.md and current chat.

## Constraints and review focus

- Preserve recipient, mailto encoding/validation, copy pending/stale protection, optional detail/checklist, no-JS fallback and inquiry navigation guard. Never send an email or write real OS clipboard during tests.
- Custom subject survives topic changes and collapse/reopen; invalid hidden subject must be revealed before focused validation. Draft cancellation must preserve edit state.
- Keep approved12px footer, brand assets and financial content unchanged. New metadata must remain legible in both themes, not clip under long localized labels, and preserve bookmark44px controls.
- Existing search URL/return state, filter scope, bookmarks and learning history remain unchanged.

## Task 1 — Inquiry density

- [x] Confirm the old duplicate instructions and baseline subject layout. Add focused interaction regression for summary/edit/custom topic/validation/copy/mailto.
- [x] Refine inquiry composer + own CSS module only. Report new Korean translation keys to root; update targeted existing browser fixtures for the new accessible disclosure.
- [x] Keep privacy, manual sending and copy fallback discoverable with less repetition; test keyboard and320/390/1440 layouts.

## Task 2 — Metadata rhythm

- [x] Inspect library/guide/FAQ small labels and dates. Define a consistent hierarchy and align related metadata using scoped CSS.
- [x] Modify only relevant library.css metadata/FAQ/detail rules; preserve inquiry rules and footer. Add visual/browser regression verifying sizes, wrapping, bookmark alignment and unchanged content.
- [x] Inspect six languages at320/390/1440 and dark/light themes in Chrome and WebKit.

## Task 3 — Integration/release

- [x] Root translates new keys in five dictionaries and checks the six localized outputs.
- [x] Run release build, targeted inquiry safety/navigation/filter/search/learning regressions and independent code/visual review. Retain5s/500ms browser readiness helper.
- [ ] Commit only this change, push approved branch, verify live osey.app semantics and PC/mobile behavior, save screenshots and report actual results.

# Inquiry guard, filter scope and localized counts

> **For agentic workers:** Use superpowers:subagent-driven-development or executing-plans. Preserve the existing branch and unrelated audit artifacts.

**Goal:** Protect unsent inquiry edits, reset only selected filters, and use natural count phrases in six languages.

**Architecture:** A composer-owned navigation guard protects transient form state without storage. Guide filter actions preserve search, sort and view; explicit full recovery remains available. Shared locale-aware count helpers produce complete phrases and retain stable IDs and content data.

**Tech Stack:** Existing Next 16.4 static export, React, TypeScript and CSS Modules; no new dependency or paid service.

**Spec:** User-approved priorities 1–3 in this chat and DESIGN-IS-2026-10-19/followup-793cd9e/03-verdict.md.

## Constraints and review focus

- Preserve the design, approved OSEY gesture photo, bookmarks, manual reading progress, search URLs and existing browser history envelopes.
- No inquiry draft is sent or persisted. Untouched forms and same-document links must not prompt. Native browser unload confirmation protects refresh/close; internal link confirmation must not commit language preference when cancelled.
- Filter reset clears stage/topic/recent/saved only; explicit “all resources” recovery clears q/sort as well. Individual filter removal must retain accessible focus.
- Counts handle zero, one and many in Korean, English, Chinese, Japanese, Spanish and Indonesian without fragment-based grammar.
- Verify keyboard focus, long text at 320/390 widths, PC layout, existing mailto/clipboard stubs and no-JS fallbacks.

## Task 1 — Inquiry protection (root)

- [x] Add regression browser checks for dirty language/internal navigation, cancel/continue, same-document navigation, untouched form, reload and absence of draft storage.
- [x] Add a localized, accessible navigation guard scoped to the composer. Preserve language preference until confirmed and avoid double prompts.
- [x] Verify Chrome and WebKit, mobile and PC; review browser Back behavior and document actual browser limitations.

## Task 2 — Filter scope (filter agent)

- [x] Update failing reset expectations and add selected-condition removal coverage.
- [x] Separate filter-only reset from full empty-state recovery; render wrapping 44px condition controls above results.
- [x] Preserve q/sort/view/history/focus and adapt localized strings in the five dictionaries. Own guide-library and its filter CSS/tests; root integrates count wrappers afterward.

## Task 3 — Count grammar (count agent)

- [x] Add zero/one/many unit fixtures for complete localized guide, result, filter and FAQ phrases.
- [x] Implement shared count helpers/components and update non-library callsites; provide exact guide-library integration instructions to root.
- [x] Keep counts semantically accurate and label controls accessibly; no invented usage/social metrics.

## Task 4 — Integration and release (root)

- [x] Integrate shared library count labels and new dictionary keys; run build:release.
- [x] Run targeted inquiry/filter/count browser checks in both engines across languages and sizes, plus existing search/learning regression checks. Inspect screenshots and obtain independent code review.
- [ ] Commit only this task’s files, push the approved branch, verify live semantic markers and deployed mobile/PC behavior; report evidence and screenshots.

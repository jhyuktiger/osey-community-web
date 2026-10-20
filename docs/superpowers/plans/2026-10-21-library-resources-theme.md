# Library resources and system theme implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development to implement the independent tasks. User approved all four recommendations; continue existing deployment branch.

**Goal:** Improve mobile library tools and source discovery/card layout, and follow system theme until a user explicitly chooses a theme.

**Architecture:** Reuse existing library state and native filter disclosure, one data-derived source-resource shortcut, and existing source card/preview controls. Add a small testable theme preference helper shared by prepaint bootstrap and Header behavior.

**Tech Stack:** Installed Next16.4/React19.3/TypeScript7, CSS modules/global responsive CSS, static export and existing free Cloudflare Git deployment.

**Spec:** The four approved changes are reproduced in docs/verification-2026-10-21-library-resources-theme.md#changes; user approval “ㅇㅋ 다 진행해”.

## Global constraints

Preserve approved design/OSEY images/logo bytes, all6 language editions, search ranking/query/filter return and reset scopes, learning/bookmark storage, source-language metadata, source links/preview accessibility and immediate nocookie embed. Do not alter billing/infrastructure/credentials. Preserve all existing untracked audits.

## Review focus

- Long Spanish/Indonesian selected sort values at320px and enlarged text.
- Recent filter moved into a native disclosure; keyboard/focus/resizing/no-JS and existing WebKit visibility fix retained.
- Source shortcut count/locale navigation and original metadata/destinations stay accurate.
- PDF images contain their full canvas; one stable opener,44px actions, language descriptions and no-JS originals.
- Prepaint theme, invalid/blocked storage, OS changes and explicit manual preference remain consistent across client navigation/language routes.

## Tasks

- [x] Library worker: move recent filter into panel, retain readable sort/view row, add compact count shortcut, align search description; update affected regressions.
- [x] Theme worker: failing behavior tests, minimal resolver/bootstrap/controller, existing Header controls, focused browser suite.
- [x] Root: shared translated count helper/dictionary entry; responsive PDF card grid and focused geometry checks.
- [x] Run existing unit/type/localization/release checks and preserve approved asset verification.
- [x] Verify6 editions at320/390/1440 in Chrome/WebKit, meaningful search/filter/learning and theme cases, source preview keyboard/no-JS, compare mobile card geometry.
- [ ] Independent source review; commit task files only, push existing authorized branch, confirm public rollout and PC/mobile behavior/screenshots.

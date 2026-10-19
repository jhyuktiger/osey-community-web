# Locale Readability Polish Implementation Plan

> **For agentic workers:** Use subagent-driven-development for the independent copy/CJK tasks and a fresh whole-change review before release.

**Goal:** Make all six editions comfortable to read across phone, tablet and desktop while retaining the approved design, OSEY image and search/learning behavior.

**Architecture:** Keep authored Korean pages and the existing static locale compiler. Adjust reviewed UI dictionary values, shared foreign-language typography/reflow and Japanese/Chinese typography in focused stylesheets. No services, dependencies or translated source duplicates.

**Tech Stack:** Next16.4 static export, React19, CSS, TypeScript, Playwright Chrome/WebKit, existing free Cloudflare Git deployment.

**Spec:** User-approved three-part scope in this conversation; design context in `.impeccable.md`.

## Global Constraints

- Preserve Korean copy/layout, supplied image bytes, logos, content IDs and shared learning/bookmark storage.
- Preserve all business conditions, amounts, percentages, dates, source qualifications and external URLs.
- Polish complete headline phrases, UI labels and layout rather than decreasing all text to fit.
- Chinese/Japanese receive locale system-font fallbacks, comfortable tracking and punctuation wrapping; Latin words should not break arbitrarily in ordinary text.
- Keep navigation, keyboard focus, theme and no-JS static links working. No clipping or hidden functional content.

## Review Focus

- Long Spanish/Indonesian labels at320px and the tablet-to-desktop transition.
- Natural heading fragment order and capitalization; financial text must retain full meaning.
- CJK punctuation/Latin brand mixing and small functional notes.
- Intentional scroll regions (tables/filters) must retain keyboard access and complete content.
- Search/learning/bookmarks persist across locale transitions and theme changes.

## Tasks

- [x] Capture baseline readability defects from current static output; add focused browser verification for six locales and relevant widths.
- [x] Polish EN/ES/ID UI dictionary values, validate full translation coverage and unchanged percentages.
- [x] Add shared foreign typography/reflow and focused JA/ZH typography; import after current styles, remove replaced generic overrides.
- [x] Build with `npm run build:release`; run six-locale visual/overflow checks in Chrome/WebKit plus existing localization behavior tests.
- [x] Review screenshots (320/390/768/1440 and dark samples), fix demonstrated issues, get independent code/content review.
- [ ] Commit only this change, push the existing approved deployment branch and verify published osey.app routes/assets and responsive screenshots.

## Verification evidence

Store screenshots, metrics, browser reports and release logs in ignored `test-results/locale-readability/`. Record exact final results and remaining limitations in `docs/56-locale-readability.md` before committing. Initial failures remain as separate evidence; do not relax checks to produce a pass.

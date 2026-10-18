# About topic access and precise resource labels

> **For agentic workers:** Use superpowers:subagent-driven-development for the two independent, file-owned tasks below. Root owns integration, build, commit and deployment.

**Goal:** Ship approved follow-up priorities 4–5 to osey.app without changing current branding or successful learning/search flows.
**Architecture:** Keep About a server-rendered page, adding ordinary local topic links and scoped responsive CSS. Correct misleadingly broad time/source labels without changing filtering, source data or destination behavior.
**Tech Stack:** Installed Next 16.4, React 19.3, TypeScript, CSS Modules, static Cloudflare assets; no added dependencies.
**Spec:** User's 2026-10-18 request approves remaining recommendations 4–5 from the local `DESIGN-IS-2026-10-18/site-followup/03-verdict.md`: quiet access to ecosystem/OneAI/economic model/roadmap, mobile status beneath heading, ‘최근 수정 30일’, and ‘원문·공개 링크’.
**Baseline:** `0bf47ef`, current user-selected `feat/odyssey-osey-community-mvp`; original untracked audit folders preserved.

## Constraints and review focus

- Preserve original logos/OSEY portrait, colors/type, content and disclosures, recent FAQ return/resume/start-over, search, learning/bookmarks, financial conditions and free static hosting. No generated media, persistent overlay, decorative motion, new API or account permission.
- About links must work with keyboard, direct hash, Back/Forward and JavaScript disabled; target headings must remain visible below the existing fixed header. No JS state is needed if native navigation meets these requirements.
- At 320/390/1440px and 200% text, links and longer labels must reflow without overlap/overflow; keep touch targets at least 44px and current focus treatment.
- Recency must continue using existing `updatedAt`/30-day calculation and `recent=1` state. Explain modification timing, never imply verification of present service availability.
- Keep provided-source/public-link statuses, URLs, source dates and corporate/financial wording unchanged. New labels describe existing material accurately.

## Task 1: About navigation and mobile headings

**Own files:** `src/app/about/page.tsx`, new `src/app/about/about.module.css`, new `scripts/verify-about-navigation.mjs`.

- [ ] Read `.impeccable.md` and installed Next Link/CSS guidance. Capture a meaningful baseline failure for missing local topic access before implementing.
- [ ] Add a quiet, wrapping navigation under the intro with ‘생태계’, ‘OneAI’, ‘경제 모델’, ‘로드맵’. Use stable native fragment links to the corresponding existing headings (unique IDs, `tabIndex={-1}` and header clearance). Preserve all existing sections and links; no sticky navigation/extra cards.
- [ ] Scope the CSS to About. On mobile, place the secondary status text below the ecosystem/roadmap heading, retaining the existing type system. Use native browser focus first; add a minimal route-only helper only if a reproduced browser failure requires it.
- [ ] Browser verification covers actual click/keyboard/direct-hash/history/no-JS, clear focus/heading position, light/dark, 320/390/1440px plus large text and no overflow. Avoid unit tests that mirror simple markup/CSS.
- [ ] Run syntax/type checks and self-review. Root performs the coordinated final build; do not build concurrently or commit/push. Report exact files, baseline and verification in `test-results/about-source-polish/about-implementation.md`.

## Task 2: Recency and source destination labels

**Own files:** `src/components/guide-library.tsx`, `src/app/support/page.tsx`; update only the matching help sentence in `src/data/guides.json` and affected existing browser locator strings if required. New `scripts/verify-resource-labels.mjs`; `src/components/library.css` only if longer label actually breaks existing reflow.

- [ ] Read actual filter/source semantics before editing. Use existing unit filter coverage; no new unit test that only repeats literal copy.
- [ ] Replace the recency button with ‘최근 수정 30일’; use the same wording consistently for active context and recovery action. Keep `recent=1`, filtering/order/counts and reset behavior unchanged. Align the brief help-guide explanation if it names the old control.
- [ ] Change the support task-nav link targeting `#resources-title` from ‘공식 자료’ to ‘원문·공개 링크’. Preserve all destination headings, source statuses, URLs, metadata and resource previews. Do not reinterpret official verification.
- [ ] Verify the renamed control still applies and restores the existing date filter, the empty recovery acts correctly, and the renamed source link reaches/focuses its original section; check mobile long-label reflow and 200% text. Update only stale accessible-name locators in existing scripts, never weaken gates or expected counts.
- [ ] Run syntax/type checks and self-review; root coordinates final build/release. Report exact files and evidence in `test-results/about-source-polish/labels-implementation.md`.

## Integration and release

- [ ] Root checks both diffs for scope/conflicts, independent task reviews and one final combined review.
- [ ] Root runs `npm run build:release` and new Chromium/WebKit scripts on the frozen export. Run relevant existing library-layout/return, public UX and learning/search regressions; no numeric gate changes or unrelated legacy Back/table-hint/RSC fixes.
- [ ] Visually inspect PC/mobile screenshots and original portrait. Add `docs/46-about-source-polish.md` with actual outcomes/limits.
- [ ] Commit only this task's files, push existing branch through authorized Git→Cloudflare Builds, verify public routes/actions/screenshots at osey.app, preserve unrelated audit folders and record final ignored evidence.

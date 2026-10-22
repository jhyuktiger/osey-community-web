# Home and Library Refinement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Make home reading entry land at its summary, bring guide results earlier into view and clarify static source labels, then deploy to osey.app.

**Architecture:** Reuse the existing Academy reading URL contract and static locale generation. Limit library work to scoped layout/spacing and provenance badges to their existing home/about contexts; do not change filtering, persisted data or source information.

**Tech Stack:** Next16.4 App Router/static export, React19.3, TypeScript7, CSS modules, six dictionary locales, Cloudflare Free.

**Spec:** User-approved priorities1–3 from DESIGN-IS-2026-10-22/post-lucian-icons/03-verdict.md and this turn's explicit implementation/deployment request.

## Global Constraints

- Preserve ivory/navy/blue design, approved OSEY photo/seal hashes, search,8 stable reading IDs,6 public videos,19 guides, six locales and stored bookmarks/return state.
- Keep current shared development branch feat/odyssey-osey-community-mvp and existing authorized auto-deployment. Existing audit folders are user/untracked work; never stage or overwrite them.
- No new dependencies, paid services, accounts, tracking, affiliation claims or unrelated priorities4–5 changes.
- Read current local Next Link/use-client docs before touching React code. Read .impeccable.md for established context. Public browser checks use DNT/GPC before page code and block usage/presence/RUM; videos isolated for geometry.

## Review Focus

- Home reading link in all locales lands/focuses below sticky header and browserBack returns to home; published-video intent remains intact.
- Empty/restored/long multilingual library content and saved/recent controls retain44px targets and no overlap/overflow in list/grid.
- Filters,sort,view,query and exact return state remain stable across list/detail/back; JS-disabled native details still work.
- Static source copy retains the distinction between documents, roadmap and future business concepts in all six languages; no dead action labels remain in home/about ecosystem rows.
- Light/dark/reduced motion, icon fallback and original OSEY identity remain intact without globalCSS changes leaking to support/other pages.

## Task1 — Home reading and ecosystem provenance

Files:src/app/page.tsx,src/app/about/page.tsx,src/app/home-ecosystem.module.css,src/app/about/about.module.css,src/i18n/messages/{en,zh-CN,ja,es,id}.json.
Consumes:academyResultHref(id,returnTo,'reading') from src/lib/academy-return.ts; existing Link props and locale source rewriting. Produces:same home card with reading-intent destination and six-locale noun-based source label‘공개 문서 기준’; unchanged real source links. Keep all badge copy semantically distinct. Scope typography/border changes to ecosystem source labels, not all quiet-label uses.

- [ ] Capture live RED for home reading destination before editing; audit already records missing fragment and summary below viewport.
- [ ] Use the existing pure URL helper for home card, retaining class,accessible name,describedby,photo and content; do not introduce a new global client wrapper.
- [ ] Replace misleading action wording consistently in home/about + five dictionaries; present ecosystem provenance as quiet text without button-like border/padding. Keep actual source navigation unchanged.
- [ ] Verify actual client transition, directURL/newtab/SSR, back behavior and locale paths; independent source review.

## Task2 — Library first results

Files:src/app/guides/guides.module.css,src/components/library.css,src/components/guide-filters-panel.module.css; adjust markup in guides/page.tsx or guide-library.tsx only if CSS cannot meet clear layout without removing content.
Consumes:existing GuideLibrary state/components, classes and native details; produces less vertical stacking, same semantic controls and result order. Target390px first title≤590px (baseline~660),1440px first title≤650px (baseline734), desktop baseline row cadence≤200px (baseline222). These are practical visual budgets, never justify clipping/hiding descriptions or shrinking hit areas.

- [ ] Record baseline geometry from current public version; no CSS-mirroring unit tests.
- [ ] Tighten scoped intro/search/tool spacing and desktop row rhythm; choose safe wrapping at320px across locales. Keep full controls/labels and all content available. Preserve optional resume/saved rows.
- [ ] Verify filter disclosure/native fallback,search,reset scope,sort,list/grid,return context,empty recovery and existing bookmark focus behavior.
- [ ] Independent visual/source review before release.

## Task3 — Verification and release

Files:scripts/verify-home-library-refinement.mjs,docs/verification-2026-10-22-home-library-refinement.md. Runtime artifacts ignored under test-results/home-library-refinement/.

- [ ] Add bounded behavior/geometry browser regression script with explicit cases, privacy controls and truthful failures; show home reading regression fails on current public version before implementation.
- [ ] Run npm run build:release once after product edits. Expected unit/type/static/locale/photo checks pass. Run focused Chrome/WebKit suite locally and appropriate existing filter/bookmark regressions; fix genuine failures, no unnecessary full-suite repetition.
- [ ] Visually inspect PC/mobile light/dark and long-locale screenshots; preserve original failure logs and browser-versus-device limits. Whole-diff independent review.
- [ ] Commit only task files, push existing deployment branch, confirm Cloudflare build exactSHA succeeds, run bounded public checks and save release receipt/previews. Stop only own local preview server.

## Rulings

- Existing explicit user instruction is approval to implement and deploy these three known refinements; no further plan/worktree/account permission is required. Continue in the current non-main development checkout used for this deployed site, avoiding branch/account changes.
- A reading anchor requires behavioral regression coverage. Reversible copy/spacing receive meaningful browser checks instead of unit tests that simply duplicate CSS/copy implementation.
- Tasks1 source files overlap home/labels and are grouped under one implementer; Task2 owns only library styling. Root coordinates build/review/deploy and does not allow simultaneous writes to shared product files.

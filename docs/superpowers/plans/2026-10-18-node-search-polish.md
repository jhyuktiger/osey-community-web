# PC Node Comparison and Matched Search Preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox syntax for tracking.

**Goal:** Deliver the user-approved audit recommendations4–5 on osey.app while preserving the current design, approved portrait, search navigation and learning state.
**Architecture:** Extend the existing difference/full comparison controls to desktop rather than adding a second comparison. Add one shared safe excerpt presentation for global-dialog and full-page search; existing matching/ranking and history state remain authoritative.
**Tech Stack:** Installed Next16.4, React19.3, TypeScript, existing CSS, node:test and Playwright Chrome/WebKit; no new dependency or backend.
**Spec:** User2026-10-18 request explicitly approves PC difference summary and matched-body previews. Audit `DESIGN-IS-2026-10-18/next-polish/03-verdict.md` items4–5: desktop currently9rows vs mobile3rows, query‘중도’ returns body-only matches without visible explanation. Existing brand constraints are `.impeccable.md`.

## Global Constraints

- Work in existing `feat/odyssey-osey-community-mvp`, baseline229623c. Preserve unrelated untracked audit folders. Root alone builds, controls server, stages/commits/pushes and deploys via existing Git Cloudflare free static service.
- Read relevant installed Next docs before product edits. Preserve all business values, policy dates, caveats, source links, guides data, approved portrait/OG, filters/bookmarks/learning and search ranking/aliases/IDs/hrefs/24result cap/160query cap.
- Restrained ivory/blue, no extra decorative motion/cards or new data collection, accounts, funds features or hosting services.
- Browser fixtures use `scripts/browser-engine.mjs`, local static3001, escalated browser launch. WebKit uses `PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers TEST_BROWSER_ENGINE=webkit`. Do not build while browser checks run.

## Review Focus

- Empty, single, invalid and all-node URL selections; price/quantity/policy/DAO notes remain intact and full details accessible; no-JS shows all9rows.
- Resizing and keyboard focus: desktop-visible mode toggle must stay focused; only disappearing mobile jump needs fallback. Maintain44px targets and320px/200% layout.
- Body-only Korean query, aliases, conjunctions, NFKC/digit punctuation and long text: excerpt is original visible source with correct ranges, bounded and nonmisleading; ranking remains byte-for-byte equivalent.
- Untrusted query/text punctuation, markup and emoji: safe React text/mark only, no HTML injection or executable regex from raw query; no split surrogates, invalid marks or empty/false matches.
- Larger result rows must preserve modal scrolling/keyboard active descendant, current Back restoration and FAQ arrival/focus, full-page search/reset, light/dark contrast and short viewport usability.

---

### Task 1: Desktop difference summary

**Own:** `src/components/nodes-panel.tsx`, `src/components/participation.css` scoped comparison styles only, `scripts/verify-mobile-node-comparison.mjs` only intentional desktop/focus expectations, new `scripts/verify-desktop-node-comparison.mjs`.
**Interface:** Existing computed `differenceCount/commonCount`, `differencesOnly`, `enhanced` and selection URL. No data changes, new URL parameter or duplicate comparison.

- [ ] Capture browser RED on baseline3001:1440px summary hidden and9defaultrows, while390shows3. Record exact visible rows/table height andsource values.
- [ ] Make summary/status and full9/difference toggle available after enhancement at all widths; default2nodes display3 computed difference rows, all4 show6,1node all9 and0 recovery. Toggle reveals every existing condition and note. Caption accurately describes visible rows at all widths; no-JS retains all9.
- [ ] Update resize focus handling so still-visible mode toggle keeps focus; existing disappearing mobile jump still moves to visible comparison heading. No changes to other participation layouts.
- [ ] New browser checks1440/768/760/390/320, light/dark, keyboard/touch44px, URLselection/back/forward,0/1/2/4nodes, toggle counts/actualsourcevalues, mode retained across resize, large text/no-JS; meaningful RED→GREEN. Only adjust old expectations that explicitly required desktop summary hidden or mode-toggle focus fallback.
- [ ] Type/syntax checks and report; freeze source for root coordinated build. No build/server/Git or subagents.

### Task 2: Safe matched-content preview

**Own:** New `src/lib/search-preview.ts`, `src/components/search-preview.tsx`+scoped module as needed, `tests/search-preview.test.ts`, global-search rendering/import only +scoped preview styling, `src/app/search/search-page-content.tsx`+search.module scoped preview, `src/lib/global-search.ts`/search.ts only minimal optional source/mapping support if necessary, new `scripts/verify-search-preview.mjs`.
**Interface:** Existing SearchResult/index/searchContent remain same IDs/order and matching. Shared preview accepts a result and bounded query, returns at most160Unicodecharacters of original source plus safe mark ranges/parts, or null. Do not use normalized offsets as original offsets. Raw source extraction may add optional index metadata but cannot alter matching corpus/ranking semantics.

- [ ] Add failing meaningful tests using actual catalog (query‘중도’), Korean/English aliases, conjunctions, compatibility Unicode/digit punctuation, source tables/paragraphs, empty/unmatched/metadata-only and malicious query/source text; capture RED. Pin existing search result IDs/order unchanged.
- [ ] Implement bounded pure preview helper and shared React text/mark component. Add a short extra excerpt only when title+description do not explain the match and actual source content supplies it; preserve title/description/kind. Keep original wording and indicate cropped edges with ellipses, no generated claims. Do not fabricate hits for alias/tag-only matches. Mark only actual normalized-equivalent source ranges. Long words/emoji safe.
- [ ] Use identical helper/component in modal and full search; retain route/history handlers/keyboard/result identity. Styling uses existing tokens, quiet readable text, subtle marks with adequate contrast in both themes and wrap on320px; do not line-clamp away the hit.
- [ ] Unit RED→GREEN, type/syntax checks, new browser verifier for‘중도’/aliases/security, PC/mobile/full search/modal, keyboard navigation and Back/result-scroll, no empty-state regression, dark/light/no overflow/short viewport and native static no-JS page links. Capture baseline browser RED where possible before root rebuild.
- [ ] Report and freeze. No build/server/Git or subagents.

### Root integration and release

- [ ] Independent task reviews; resolve findings, preserve failed evidence. Build once frozen with `npm run build:release`; run new targeted Chrome/WebKit and relevant prior node, home/search, search-return, portrait/learning checks. Broaden only for fresh concerns.
- [ ] Most-capable independent final review, polish normal-size screenshots and public evidence. Stage only taskfiles/report/plan, commit existing branch and push to authorized remote; wait for public new summary+preview markers, then verify public PC/mobile Chrome/WebKit, unchanged asset bytes/metadata and actual screenshots. Keep audit folders untouched. Record exact limits instead of claiming all legacy scripts pass.

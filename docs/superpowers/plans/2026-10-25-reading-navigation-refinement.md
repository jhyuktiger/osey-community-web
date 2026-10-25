# Reading Navigation Refinement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. User explicitly approved priorities1–3 and publication; execute continuously without another approval gate.

**Goal:** Match guide current-section labels to actual content, make the introductory three-reading scope/action clear and preserve checklist origin through related guides.
**Architecture:** Reconcile native fragment landings after real sticky geometry settles, preserving scrolling/input/history and saved reading. Reuse the existing overview01→02→05 route with concise three-vs-eight copy and one early mobile CTA. Extend checklist context only across published related-guide edges with cycle-bounded catalog validation, while keeping library/from and learning context contracts separate.
**Tech Stack:** Existing Next16.4.3/React19.3/TypeScript/CSS modules,5message dictionaries, Chromium/WebKit. No new dependency or infrastructure.
**Spec:** User approved first3 priorities from DESIGN-IS-2026-10-25/post-participation-checklist/03-verdict.md; detailed evidence01-evidence.md and visual/checklist-indicator-data.json. Priorities4termhelp/5selfcheck excluded.

## Global Constraints
- Keep ivory/blue/navy, logos/OSEY seal portrait, search/bookmarks/read IDs, public video IDs/EP mapping and automatic embeds, six locales, source-qualified policy/rights facts.
- Preserve overview01→02→05→checklist and existing Home/Academy resume. No time/comprehension claims, full-library removal, prominent disclaimer, sticky CTA overlay or photo redesign.
- No arbitrary return URL, new global guide history, persistent URL or weakened library/from handling. Related continuations follow published catalog edges only; invalid/conflicting context falls back safely.
- Future operator after acquisition remains unknown; no CMS/accounts/payment/wallet/paid-plan changes. User already authorized production push/deploy.
- Reuse existing tracked-clean feature deployment checkout e93fd7d; historical untracked DESIGN-IS dirs remain unstaged. Root owns single integrated build/browser/review/release; workers run targeted tests only.

## Review Focus
- Fragment section2/4 must match sticky number/title after500/1500ms on320/390/1440, including source/related, fractional geometry, enlarged type, native reload/history. Manual scrolling must update naturally after hash entry.
- Late font/header/bar changes must not steal focus/scroll after deliberate keyboard/pointer input; ordinary reading/resume/start-over and storage failures remain usable.
- Native links and noJS text work; single mobile start action is visible on first320×640/390×844 view without small body text or removed simple answers. Distinguish introductory3/full8; retain current resume intent.
- Checklist→related→related and cycles/unknown/wrong-pair/conflicting queries remain bounded to published guide graph and fixed original row; library/from, learning-topic and language context remain independent.
- Use actual localized source transformation in helper tests and all6locale narrow UI checks; original image hash/search/save/read/library regressions included. No empty-filter test success.

### Task1: Correct native guide fragment alignment and current indicator
Files: src/components/guide-reading-nav.tsx, guide-reading-nav.css ifneeded; focused pure helper under src/lib and meaningful unit tests only if geometry/lifecycle logic warrants it. Existing reading-position helpers/contracts unchanged unless justified to root.
- [x] Reproduce audit cause with focused RED geometry/lifecycle tests. Root separately captures browser RED on current export.
- [x] Reconcile actual native fragment with measured header/bar clearance and small fractional tolerance. Preserve real current-section selection on further scroll; no permanently forcing current to stale hash. Keep source/related labels and TOC interactions.
- [x] Protect deliberate input, history and no-hash saved position/start-over behavior; send root final selectors/interface changes. Targeted tests/typecheck only; no fullbuild/browser/server/commit.

### Task2: Explicit starter scope and early mobile start action
Files: src/app/start/page.tsx+checklist.module.css; src/app/academy/page.tsx; src/components/academy-resume.tsx(startlabelonly); src/components/home-journey.tsx; src/app/page.tsx(band/featurelabelonly); all5dictionaries exclusively.
- [x] Root RED shows narrow Start action below fold and inconsistent introductory/full-library entry. Do not add prose-mirroring tests.
- [x] Keep one primary first-reading link but place it early enough for320×640/390×844; retain three simple answers. Use concise introductory3 wording; no invented aggregate minutes. Home starter journey uses overview, condition journey opens checklist. Academy lead distinguishes first3/full8 and fresh action makes starter scope clear; do not replace selected-path resume labels or existing search/library rows.
- [x] Update Home band/full-order copy and appropriate first-card status to distinguish starter path from full library, preserving full-library navigation. Translate newkeys accurately in5dictionaries without overwriting old values. Targeted locale/type/source checks only; root fullUI verification.

### Task3: Bounded checklist continuation through related guides
Files: src/lib/participation-checklist.ts; src/components/related-guide-link.tsx; relevant participation-checklist tests and bounded newtests. Keep existing guide-return.ts and dictionary/task2files untouched.
- [x] Meaningful RED: network wallet-check→related signup→oneai drops original checklist return. Derive expected edges from actual guide catalog, include cycles/unknown/forged/conflicting query inputs.
- [x] Keep direct checklistGuideHref for original explicit item/guide/section pairs. Add exported checklistRelatedHref(id,currentId,search) -> string|null for an actual allowed published edge from valid checklist origin. Extend getChecklistReturnTarget to matching reachable published guide IDs only with cycle-safe catalog traversal. No arbitrary target/hash persisted; returns fixed originating row. RelatedGuideTarget tries this branch before unchanged library behavior and never requests library restore for checklist flow.
- [x] Verify all5actual generatedlocale helper outputs, wrong/unknown/external/conflicting values and original library continuation tests. No browser/build/server/commit; report semantics and exactnewexports to root.

### Task4: Integrated verification and authorized publication
Root files: scripts/verify-reading-navigation.mjs; verification doc; plan/ledger.
- [x] Fresh browser RED on oldexport for sticky native section mismatch/earlystarter/relatedcontext. Integrate allworkers and fresh independent whole-diff review; resolve material findings.
- [x] One final npm run build:release after source settles; Chromium+WebKit scoped matrix all6locale390 and320starter, KO1440light/dark+390dark, enlarged text, actual checklistchain/contextfallback, hashes/search/bookmark/read/nativeheader checks. Inspect actualscreens; no source prose duplication tests.
- [ ] Explicit stage only taskfiles, gitdiffcheck, commit and push existingproductionbranch. Wait exactSHA Cloudflare success; fresh passive public PC/mobile checks with DNT/GPC and no seededstate/actions.
- [ ] Archive task scratch/evidence, stop taskpreview, leave trackedtree clean; report implemented3changes/validation and physical-device/user-study limits accurately.

## Local acceptance receipt
Final release370/370tests,TypeScript/catalog/locale/static1614filesPASS. FreshChromium20/20+WebKit20/20,errors[],all6locale390+320firstviews and KO1440themes. ExpandedinlineTOC defect foundduringruntime fixedwithCSS-onlyoverlay andreviewed;unchangednativecase nowpasses. See docs/verification-2026-10-25-reading-navigation.md. Publicationreceipt follows exactSHA deployment in ignoredtest-results/reading-navigation/.

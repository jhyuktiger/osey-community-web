# Guide Continuity, Source Pages and Footer Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development for the three disjoint tasks; root integrates their components, reviews and releases. Steps use checkbox syntax.

**Goal:** Keep the reader's library task through related-guide navigation, open cited PDF pages with visible page labels, and restore a restrained footer without changing existing design or measurement preferences.

**Architecture:** Extend the bounded existing guide-return model and add a related-only link. Add explicit vetted guide-to-PDF page metadata with a localized source link using the existing PDF helper. Keep full analytics wording in the existing site disclosure/settings surface and expose only a concise truthful summary plus the current settings link.

**Tech Stack:** Existing Next16.4.3 static export, React19, TypeScript/Node tests, six locales, Playwright Chrome/WebKit and existing free Cloudflare service. No added dependencies.

**Spec:** User explicitly approved all three recommendations in this conversation. Evidence and design constraints: DESIGN-IS-2026-10-24/03-verdict.md and04-handoff-prompt.md.

## Global Constraints

- Preserve ivory/blue/navy identity, approved OSEY portrait/seal bytes, search/filter/bookmarks, eight stable reading IDs, seven public videos and six locale routes.
- Preserve native Back/Forward, direct detail entries, global search returns, topic-learning paths, share URL sanitation, storage-restricted fallbacks and locale boundaries.
- Do not change analytics collection/defaults/consent/settings, Worker/schema/API/billing, current hosting, or source PDF bytes. No production synthetic events, playback, messages or emails.
- Keep prior audit directories and actual private reports untouched and outside commits/deployments.
- Existing checkout is clean except audit artifacts and has no attached worktree; continue the authorized existing deployment branch in place with exclusive per-file ownership. Root alone commits/pushes.

## Review Focus

- A valid related chain must restore the original filtered row, not the second guide's unrelated position; tampered/direct-entry origins must not gain arbitrary scroll or navigation authority.
- Related loops, native history, modified/new-tab clicks and storage failure must retain safe defaults and avoid stale origin reuse after a new list choice.
- Static Suspense fallback and no-JS links remain useful; localized imports/hrefs must work in generated builds, not merely typecheck.
- Cited printed page versus PDF viewer page must be visually verified. Multiple ranges/dates must use curated metadata; whole-document guides must not mistake document length55 for a citation to page55.
- Footer summary must be accurate about anonymous counts and GA4, keep settings reachable and full wording available, and fit320px long-language/dark views without hiding controls.

### 1. Related-guide continuity

Ownership: implementer modifies src/lib/guide-return.ts, creates src/components/related-guide-link.tsx and meaningful guide-return tests. Root owns src/app/guides/[id]/page.tsx integration.

Produces `RelatedGuideLink({id,currentId}:{id:string;currentId:string})`, preserving existing resource-link markup/title. Only the explicit related-link path gains origin continuation. Reuse validated guide/library IDs and the recorded original list position; do not simply relax the current pathname guard.

- [x] Write failing tests for direct and multi-hop origins, source row retention, unrelated/tampered links, new-list reset, loops/history and blocked storage.
- [x] Confirm red, implement a bounded continuation using existing model, then run focused tests.
- [x] Root replaces only the detail related GuideLink with RelatedGuideLink; verify generated locale/static behavior and browser row offsets.

### 2. Cited PDF page links

Ownership: implementer creates explicit guide page metadata, a localized `GuideSourcePdfLink({id,locale}:{id:string;locale:SiteLocale})`, focused validation tests and retained PDF mapping evidence. Root owns GuidePage call integration. Existing SourcePdfLink/helper and PDF files remain unchanged unless a concrete necessary fix is reported first.

- [x] Read the actual PDF; extract relevant page text, render representative pages37/38/39 and verify all selected citation page mappings, retaining original SHA and source evidence.
- [x] Add curated page/range metadata for guides with actual citations; whole-document guides retain the full-document link. Do not regex parse numbers out of source prose.
- [x] Verify published IDs, finite page/range bounds, caption localization, multiple-range labels and no page55 inference from document length. Use existing helper page fragments and visible numbers for viewers that ignore fragments.
- [x] Root integrates localized source component in GuidePage; verify hrefs, captions and unchanged source-file hash in all locale outputs.

### 3. Concise footer disclosure

Ownership: implementer modifies footer.tsx/footer.module.css, usage-privacy-note.tsx and analytics-copy.ts only. No global dictionary or GA4 behavior changes.

- [x] Keep full footerNote copy in existing closed site disclosure, add a short accurate localized summary outside it, and preserve the current visible analytics settings link.
- [x] Match current typography/spacing and44px controls; preserve no-JS and light/dark behavior. No new visual system or extra modal.
- [x] Verify six-language summary completeness and retained full copy; root performs actual mobile/PC disclosure/settings regression.

### Integration, verification and release

- [x] Fresh independent review of each task and complete integration; resolve actionable findings before release.
- [x] Run test:content, all unit tests, TypeScript and build:release; verify six-locale output, original photo/PDF bytes and no private report exposure.
- [x] Local isolated browser checks in Chrome/WebKit: direct/multi-hop/loop/history guide return, filtered/grid row offsets, blocked storage, translated routes; source href/labels; footer summary/open/closed/settings; search/bookmark/reading/theme smoke. DNT/GPC plus blocked metrics/mutations; no playback/email.
- [ ] Fetch/reconcile remote, commit only reviewed task files and push the authorized existing branch. Verify exact-SHA Cloudflare build/version, then passive public PC/mobile checks without synthetic metrics.

## Rulings and execution record

- User's explicit implementation/deployment request authorizes proceeding through the concrete plan and existing deployment without another plan/permission stop.
- Small visual footer copy uses browser verification; behavioral return/source-metadata boundaries receive meaningful tests. No implementation-mirroring tests for simple CSS/copy.
- Baseline:2bcfc7e (fast-forwarded from753b6e9 to preserve concurrent approved Next16.4.3 security and Academy SEO changes); baseline/release/browser evidence will be kept under ignored test-results/guide-source-footer/.

- Verification:317 unit tests, TypeScript, test:content and integrated six-locale static build passed (1,621 public files). Reviewer independently approved22 focused return/source cases and locale/path/storage boundaries.
- Local Chrome legacy footer10cases and existing analytics-settings11cases passed, including no-JS,200% text, dark themes, cross-tab settings and DNT/GPC locks.
- Related-origin permission deliberately remains same-tab memory only, mirroring the existing Academy model. New-tab/reload URLs keep validated filters but do not acquire extra custom row-restoration authority. A new list choice resets continuation.
- PDF slides are unnumbered; all22 cited positions were visually checked as one-based viewer positions with no cover offset. Source metadata covers17 cited guides and2 full-document cases. Original PDF bytes remain unchanged.
- Final local Chrome156/WebKit27.2 each passed18/18 checks with no browser errors. Twelve measured row restorations per engine had0px delta;42 PDF controls per engine covered all six locales. Dark1440/320,200% text, no-JS, blocked storage, reload/new-tab and existing search/bookmark/reading/topic paths passed. Receipts: ignored test-results/guide-source-footer/browser/{chrome,webkit}-local-r4/results.json.
- Independent final review approved the QA command, passive no-JS public boundary, footer fixture update and operations documentation without actionable findings. The local passive contract passed2/2 checks before public use.
- Immediately before release, fast-forwarded the disjoint Naver verification commit9487a4e and preserved both Google/Naver tags. Fresh integrated build:release passed317/317 tests, TypeScript, six-locale compilation, image hashes and1,620-file static export. No runtime, measurement, PDF or approved portrait bytes changed.

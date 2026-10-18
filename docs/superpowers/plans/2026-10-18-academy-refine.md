# Academy Photo and Reading Orientation Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for this single cohesive Academy change; read-only reference research is delegated separately.

**Goal:** Apply the user's approved recommendations1–3 to Academy and publish verified PC/mobile results at osey.app.
**Architecture:** Keep existing server page, CSS Modules and client library. Reuse useAcademyResume/selectAcademyResume and reading-progress stores; no new storage model. Ship the existing reviewed image bytes and original safe fallback.
**Tech Stack:** Existing Next16.4,React19.3,TypeScript,CSSModules,Playwright,free staticCloudflareGitBuilds.
**Spec:** User approval in this turn plus DESIGN-IS-2026-10-18/new-portrait-review/03-verdict.md recommendations1–3. Reference-site research is recommendations only, not added product features.

## Global Constraints

- Continue feat/odyssey-osey-community-mvp from3e728a6; preserve unrelated untracked audit folders and any user changes. No worktree/new branch/dependency required for this established development branch.
- Keep original gesture image, its exact asset/provenance SHA, contain/center/alt/preload/sizes/fallback; Home card and OG logo unchanged. Do not regenerate,crop,retouch or re-encode assets.
- Academy image frame uses1586/992 ratio, replacing old desktop1.24/mobile2.1. Remove tiny decorative overlay captions; existing OSEY Academy identity and text remain elsewhere.
- Reduce Academy mobile first-title document Y by at least64px from measured1149px at390 and1219px at320. Aim≤1050/1120 respectively, while retaining44px touch controls,title hierarchy,visible photo and all discovery controls. Use scoped spacing and concise redundant introduction, not smaller body text or hidden functional controls.
- Highlight exactly the existing resume selection when mode='resume'; last visited valid and unread. No highlight for no/invalid history,read last visit,all complete or a filtered-out lesson. Preserve order/count,one title-named link per row,read badges,manual-only marks,query/history/scroll return and shared title/number motion.
- Consolidate row-level video-preparation repetition; keep truthful page-level video-preparation notice and every lesson's unavailable-video notice. No fake video readiness or inflated people/activity counters.
- No implementations of audit recommendations4–5,referencecontact/recruitment/forms/SNSchannels or unconfirmedlinks. Research existing contactcomposer and suggest only. No personal data collection,new API/auth/token/payment/hostingchanges.

## Review Focus

- Empty/no-JS/SSR first visit must keep direct first-story and curriculum links,without invented resume state.
- Cross-tab visited/read/clear events and blocked storage must stay consistent with hero; reuse existing hooks rather than direct storage reads.
- Mobile text wrapping at320,200% text,tablet760 and desktop1440 must retain controls,focus and no horizontal overflow after natural photo ratio.
- Photo fallback must keep the new reserved frame; originalbytes/OG/Home remain intact.
- Query/category/Back row restoration and same-document list-jump focus cannot be displaced by the added state badge.

### Task 1: Academy Photo, Mobile Density and Resume Row

**Files:** Modify src/app/academy/page.tsx,page.module.css;src/components/academy-library.tsx,academy-rows.module.css,academy-resume.module.css,academy-result-link.tsx. Create scripts/verify-academy-polish.mjs. Update scripts/verify-share-preview.mjs only for removed decorative labels. Add docs/50-academy-refine.md with implementation,validation and bounded reference notes.

**Interfaces:** Consumes useAcademyResume().lastVisitedId,useReadingProgress().readIds,selectAcademyResume(lastVisitedId,readIds). Produces a data-resume-lesson row marker and descriptive '읽던 편' badge only for the existing resume selection; no new public API/storage.

- [x] Step1: Add focused browser verifier before implementation and run against baseline127.0.0.1:3001; expect failure for old ratio/overlay,first-title distance and missing unread04 row marker. Record actual RED. Existing selector units already cover resume policy; add no filename/CSS-mirroring unit tests.
- [x] Step2: Apply scoped ratio/caption/mobile spacing changes and row integration. Keep available notices and accessible names/44px targets. Use a subtle existing soft/blue row background/badge; preserve tab order and motion.
- [x] Step3: npm run build:release (unit119+,types,static303+) and focused verifier GREEN onChrome/WebKit. Check valid/invalid/read/allread/filtered/empty/clear/cross-tab/blockedstorage cases,whole-row links,keyboardlistjump,noJS,photo byte/fallback and first-title targets. Run relevant existing Academy entry/resume/return,rowclarity,mobilegeometry andshare checks; no broad unrelated churn.
- [ ] Step4: Independent fresh whole-change review; resolve material findings. Review normal-size PC/mobile screenshots. Commit only scoped files,then push existing branch to authorizedGitCloudflarebuilds; verify publicnewmarker/CSS,allpublicbytes/security,actualsearch/manualread/resume/Backflow andscreenshots. Archive execution scratch in ignored test-results/academy-refine/.

**Reference research:** https://www.globalleaderhub.com/ shows overlapping stock avatars and unverified350K+,leader recruitment process/form and repeatedCTAs. Assess structure/copy/contact clarity,not efficacy/AIauthorship. ExistingOSEYemailprefill/copy/YouTubealreadyworks; suggest concise real-contentproof/contactstrip only. Never add fakeproof or submitreferenceforms.

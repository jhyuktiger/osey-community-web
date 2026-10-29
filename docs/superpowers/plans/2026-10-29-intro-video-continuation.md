# Intro Video Continuation Implementation Plan

> **For agentic workers:** Execute product changes inline via superpowers:executing-plans; independent native acceptance and existing-study refresh run in parallel, then one fresh whole-change review.

**Goal:** Complete remaining item4 on osey.app and prepare item5 honestly without supplied participants.
**Architecture:** Extend existing navigation hook with allowlisted topic; condition existing footer composition on overview. Reuse translated reading navigation. Refresh existing private study template/PDF only.
**Tech Stack:** Next16.4.3/React19.3/TypeScript/CSSModules,7locale static export, Playwright Chromium/WebKit, existing printableHTML/PDF.
**Spec:** docs/superpowers/specs/2026-10-29-intro-video-continuation-design.md

## Global Constraints
Baseline a89e420; same featurebranch. Retain photo/style/search/learning, publication order, current route validators and noJS fallback. No paidservice/dependency, recruitment or invented human outcomes. Humanstudy stays NOT RUN0people. Final Korean MCP failures reported, original retained.

## Review Focus
- Valid overview01/02/05 video entry sees next intro/finish without disclosure; ordinary video/topic routes remain collapsed.
- Unknown/duplicated learning queries, lesson03 outside overview, language prefixes and sameguide query transitions follow current validators.
- Video publication-order routes and fragment/back/history memory unchanged; no new automatic read completion.
- Native noJS and keyboard focus remain usable; mobile targets44px, wrapping and photos unchanged.
- Existing printableHTML/PDF agree; observer answer key not exposed on participant sheet,0participants/NOT RUN explicit and private artifacts notpublic.

### Task1: Expose contextual reading continuation
**Files:** src/components/use-academy-lesson-navigation.ts, academy-lesson-footer.tsx, academy-lesson-footer.module.css; scripts/verify-intro-video-continuation.mjs.
**Consumes:** getLearningPathContext allowlist+existing mode/videoKey; unchanged readingNavigation ReactNode.
**Produces:** learningTopic returned by hook; overview in video mode renders existing readingNavigation in visible container, ordinary users keepdetails.
- [x] Independent baseline nativeRED before product edits.
- [x] Minimal hook/footer/CSS change, no new sitecopy or route algorithm.
- [x] Releasebuild and both-engine/7locale nativeGREEN, existing video regression expectations updated only for valid overview.

### Task2: Current study readiness
**Files:** docs/usability/2026-10-25-beginner-task-study.md; private-reports/2026-10-25/beginner-study/worksheet.html/.pdf andvalidation.md.
- [x] Inspect existing template; update current3task subset and observation keys without adding participant outcomes.
- [x] Privacyclear final changed Korean, actual MCP attempt, retainoriginal/report if quota fails.
- [x] Regenerate and visually validate currentPDF with existing workflow. Keep private/out exclusion.

### Task3: Validate and publish
- [x] Fullunit/type/locales/release, independent nativePC/mobile and privatefile exclusion.
- [x] Fresh most-capable whole-change review, meaningful regression fixes ifneeded.
- [ ] Commit/push approvedpaths; exactSHACloudflare success then passivepublicPC/mobile verification.
- [ ] Report4published,5prepared but realpeoplepending; preserve no-MCP-claim limit. Clean only owned scratch/runtime.

Evidence: test-results/intro-continuation-2026-10-29/.

# Focus, PDF Cues and Intentional Prefetch Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development with disjoint task ownership and root integration/release. Steps use checkbox syntax.

**Goal:** Keep keyboard browsing at the restored guide result, explain PDF actions before opening and reduce speculative route loading without changing the visual design.

**Architecture:** Extend the existing explicit-return restoration at its final DOM boundary; expose verified source-file sizes through localized existing PDF controls; use an intent-based Link wrapper for secondary navigation/catalog links while retaining default prefetch on primary next-step actions.

**Tech Stack:** Existing Next16.4.3 static export, React19, TypeScript, six locales, Playwright Chrome/WebKit, existing free Cloudflare hosting. No new dependency or service.

**Spec:** User approved the preceding three recommendations with “진행하자”. Evidence and full constraints: DESIGN-IS-2026-10-24/post-guide-source-footer/01-evidence.md and03-verdict.md. Approval includes the established PC/mobile validation and existing osey.app deployment workflow.

## Global Constraints

- Preserve ivory/blue/navy design, OSEY portrait/seal bytes, current typography/layout and6locales;8reading guides/7public videos/search/filter/bookmarks/topic-learning/email flows remain functional.
- Preserve curated PDF citation pages/fragments, original-language/new-tab labels, PDF bytes, native lightbox and native closed footer/full disclosure/settings.
- No analytics defaults/collection/preferences/Worker/schema/API/billing changes. No production synthetic inputs, learning writes, playback or email. Local tests use disposable contexts and DNT/GPC with measurement/mutation blocking.
- Root alone integrates, commits and pushes the existing authorized feature/deployment branch. Do not stage prior DESIGN-IS audit directories, private reports, test-results, build output or scratch ledgers.
- Continue the clean primary checkout with per-file ownership: no attached worktree exists; prior in-place deployment preference and explicit authorization persist. No worktree or dependency installation is necessary.

## Review Focus

- Focus only follows an authorized explicit return; do not hijack fresh/direct/global-search entries, native history, modified/new-tab clicks, missing rows or input the reader makes before restore completes.
- Restored row focus must not alter exact scroll/filter/sort/view or break the following Tab order; locale paths, storage restrictions and delayed hydration must remain safe.
- Source PDF byte counts must describe the actual PDF rather than preview images; decimal MB labels must stay localized and fit320px/long translations, including cited-range captions and no-JS.
- Intent prefetch must preserve href/ref/onNavigate/dirty-guard semantics, modified clicks, same-page native anchors, mobile-menu closing and6locale compiler behavior. Keep important primary next-step prefetch; no blanket disabling.
- Compare cold baseline/post-change route requests and encoded/decoded JS under identical local six-second conditions; prove intent navigation still works and do not equate readiness proxy with TTI or claim an unmeasured speed gain.

### Task 1: Restore result focus with explicit guide return

**Ownership:** src/components/guide-list-restore.tsx; narrowly necessary guide-return/result/return-link files and a focused browser regression script. No Header or prefetch/PDF files. Preserve current model interfaces unless a demonstrated need is recorded.

**Interface:** GuideListRestore({ready:boolean}) remains unchanged; existing return authorization and recorded original row remain authoritative.

- [x] Add a meaningful failing browser assertion reproducing filtered grid node-purchase→related node-basics→bottom return via Enter: row restores≈210px and next Tab must remain near the original result rather than jump to intro. Reuse audit fixture locally, no production input.
- [x] Implement minimal focus continuation at the restored original title link using preventScroll; cancel/avoid focus or scroll when user interaction/new navigation supersedes the pending restore. Do not focus search or every library render.
- [x] Verify direct/multi-hop/history/newlist/direct-entry/reload/newtab/storage failure and active input cancellation. Keep controls/labels/layout unchanged. Run meaningful focused tests and report red/green evidence.

### Task 2: Verified PDF metadata and clear action labels

**Ownership:** source PDF metadata/generation script/resources, SourcePdfLink/ResourcePreviews/ResourceLightbox, localized PDF cue helper/component and6locale label additions; relevant source metadata tests. No focus/prefetch files.

**Interface:** SourcePdfLink existingresourceId/label/page/className API remains valid. Add source.bytes using actual on-disk PDFs, not preview.bytes. A localized existing-control cue should use decimal MB (e.g.11.2MB and5.0MB), explicit PDF format and existing page caption; no new modal/button/renderer.

- [x] Test actual source bytes against file stat and verified PDF hashes, preserving both original files. Cover both resources and locale-aware size output. Missing/invalid values must not print NaN or pretend preview bytes are source bytes.
- [x] Add byte generation/metadata and concise format/size rendering to existing source surfaces without duplicating PDF/page information already shown in Support cards. Keep citation labels/fragments/language/new-tab notices.
- [x] Change visible generic preview action to “첫 페이지 확대” and full-document action to “원문 PDF 열기” with natural6locale equivalents. Accessible names/modal scope stay accurate; fallback remains useful without JavaScript.
- [x] Verify six-locale compiler output, no overflow at320px including dark/200% text,44px controls and unchanged image/PDF bytes. Copy/CSS needs browser verification rather than mirror unit tests.

### Task 3: Secondary-link intent prefetch

**Ownership:** new bounded intent-link helper/component if needed, Header, AcademyLessonLink optional prefetch policy prop, PublishedVideoList and selected secondary home/catalog consumers. Do not alter primary actions or return semantics. Root owns package.json/docs and aggregate QA.

**Interface:** Preserve existing Link-compatible href/ref/onNavigate/children/ARIA/event props. AcademyLessonLink may accept a clearly typed optional secondary intent-prefetch policy, with existing callers defaulting to current behavior. Primary start/next unread/selected-topic actions retain default prefetch.

- [x] Capture baseline local Home/Academy KO1440/390 six-second network/resource timing using current static out before rebuild. Exclude blocked metrics/media from claimed savings; report encoded and decoded bytes separately.
- [x] Write red tests for secondary routes not warming before intent, intent enabling eligible same-origin prefetch, data-saver/slow-network safe fallback if used, and unchanged native navigation/event contracts. Use actual browser boundary verification after integrated build rather than source-string matching.
- [x] Apply secondary-only policy to header/general catalog links. Hover/keyboard focus may warm eligible target; touch/no-JS navigation stays functional. Avoid a global router patch, new dependency or speculative abstraction.
- [x] Verify baseline/post metrics on identical profiles and actual navigation/menu closing/native anchors/return context. Run focused unit tests and typecheck; document tradeoffs without a latency claim from one sample.

### Integration and release

- [x] Independent task reviews for spec/quality, then full integration review. Resolve real findings; preserve all disjoint ownership and unrelated changes.
- [x] Run test:content, full unit tests, typecheck and build:release. Verify6locale output, SEO tags, source metadata and original image/PDF hashes/private-output exclusion.
- [x] Local Chrome/WebKit at1440/390/320 and selected long locales/light/dark/no-JS: focus restoration/next Tab/input cancellation; source captions/lightbox; prefetch metrics+intent; menu/search/saved/reading/topic-path regression.
- [ ] Fetch/reconcile remote, commit only reviewed task files and push existing authorized branch. Verify exact-SHA Cloudflare success; passive public acceptance and original-image checks. Stop own preview/browser contexts; save ignored final receipt.

## Rulings / execution ledger

- Explicit user approval of the prior concrete recommendations authorizes implementation and the established existing-site deployment; no new plan approval stop is needed.
- The three tasks have disjoint source ownership and independent interfaces. Run their implementers concurrently to satisfy proactive delegation; root alone writes integration files and releases. This safely overrides the generic serial-implementation preference in the SDD skill.
- No new worktree is needed: native artifact inventory is empty, branch is already feat/odyssey-osey-community-mvp, tracked working tree is clean and prior audit files remain untouched.

- Final local verification:322unit tests/typecheck/sixlocale static build (1,613assets), task/integration reviews approved. Chrome/WebKit each18PDF/layout checks +18existing source/footer/search/learning checks pass; focus/nextTab/cancellation/reload/direct and intent-prefetch browser contracts pass both engines. Originalimage/PDF hashes retained.
- Same local cold six-second comparison: Home1440 requests82→52, JS encoded293,375→228,624B; Home39063→50/237,483→228,624B. Academy144093→41/281,139→212,341B; Academy39059→41/215,982→212,341B. No latency/TTI/energy claim; observation profiles/cache/transport controls are retained in ignored test-results/focus-pdf-prefetch/.
- Ruling: actual2x PDFtext fixtures cover changed resource/card/dialog subtrees and pass. Wholepage forcedfixed-px2x exposed unchanged header overflow (ES320+9px/ID1440+313px); recorded as an existing limitation, outside this approved pass. No wholepage200%reflow claim.

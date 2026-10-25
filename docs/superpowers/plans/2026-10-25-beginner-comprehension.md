# Beginner Help and Self-check Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. The user explicitly approved priorities4–5 and publication; execute within that scope without another approval gate.

**Goal:** Explain the remaining difficult terms locally and let a newcomer optionally check one key idea after each introductory reading.
**Architecture:** Reuse TermHelp in the node summary. Add one small native details disclosure per introductory lesson with a client-enhanced radio question and immediate feedback; retain a useful native answer fallback without JavaScript. Results stay ephemeral and independent from read marks, learning sequence and telemetry. Existing source localization produces all six locales.
**Tech Stack:** Existing Next16.4.3/React19.3/TypeScript/CSS modules and five message dictionaries; no dependency, service or infrastructure change.
**Spec:** User's direct approval of remaining priorities4–5 from DESIGN-IS-2026-10-25/post-participation-checklist/03-verdict.md and current request. Preserve the existing visual identity, OSEY portrait, search and learning.

## Global Constraints
- Preserve ivory/blue/navy, supplied logos and seal portrait bytes, six locales, search/bookmarks/read IDs and all seven video mappings/embeds.
- Keep overview01→02→05→checklist, selected topic/context and all read/next controls available regardless of answer. No scores, pass gate, completion/certification claims, new analytics events, storage, cookies or API.
- One optional collapsed question only on01/02/05, no quiz on other lessons. No broad rewrite, glossary page, modal, large card stack or decorative icons.
- Unknown future operator/acquisition arrangements remain unknown. No paid/account/CMS/payment/wallet changes; deployment is explicitly authorized.
- Reuse tracked-clean approved feature checkout fc4aa579ef538e55523e4832453ad91d86162915. Historical untracked audits remain unstaged. Root owns single final build/release; workers do not build/commit/push or mutate other task files.

## Review Focus
- Wrong→correct→change answer→reset must not retain stale correctness. IDs must remain stable across locales; no result may mark a lesson read or block next learning.
- Native closed disclosure preserves reading flow; question/feedback remains usable by keyboard and at320px/200% text with44px controls and visible light/dark states.
- NoJS exposes a native optional answer/explanation without inert buttons or hidden essential copy. Radios/fieldset/legend and live feedback have proper unique names/IDs; no unexpected focus movement.
- Localization must translate data and text through the actual compiler while preserving query/hash/context and original dictionary entries.
- Public verification must be passive (GET/HEAD/DNT/GPC, no quiz/read/form/save/media actions); local active QA is loopback only. Viewport checks do not establish human comprehension or physical-device usability.

### Task 1: Local difficult-term help (root)
Files: src/components/node-learning-summary.tsx; src/data/glossary.ts.
- [x] Browser RED: oldexport has0termhelp controls on05. Retain01/02 clear openings and existingU explanation.
- [x] Add existing TermHelp terms=['dao','rights'] after node conditions and before technicaldetails. Simplify only these two definitions, retaining source/conditional boundaries (no guaranteed voting/distributions).
- [x] Check existing term behaviors: one open, Escape/close/outside focus and nativefallback; root final browser validates placement/themes.

### Task 2: Optional introductory self-check (worker)
Files: new src/data/lesson-self-check.ts; new src/components/lesson-self-check.tsx; new src/components/lesson-self-check.module.css; src/app/academy/[id]/page.tsx import+render only; meaningful tests ifneeded.
Interfaces: export LessonSelfCheck({id}:{id:string}); data keyed stable01/02/05 with question, options stableEnglishIDs/text, correctOptionId, explanation. Unknownlesson rendersnull. Root owns dictionaries and all otherfiles.
- [x] Meaningful RED in root baseline browser and/or actual component behavior test. Do not add prose snapshots or tests of copied implementation. Use TDD for nontrivial state logic.
- [x] Render LessonSelfCheck key=id after SourceNote and before LessonProgress. Native details defaultclosed, summary='한 문제로 확인하기', short optional cue. Once hydrated show accessible radio fieldset with three choices. Selecting a choice immediately gives concise correct/retry status and the explanation; any changed choice recomputes status. Always show a native '#lesson-summary' explanation link after answering, preserving currentquery. A small reset button clears selection+feedback and focuses first radio without scrolling. No submit/form/network, auto focus, scoring or read-state changes.
- [x] Native noJS fallback: nested details '답과 설명 보기' with correctoption and explanation; native samehash explanationlink. Hide inert enhanced controls untilmounted, show fallback untilenhanced.
- [x]01 tests OSEY's guide role;02 distinguishes presented OneAI plan from currentlyavailablefeatures;05 checks actual participation/subscription/benefit conditions rather than treating computingpower as cashyield. Use only established page facts, short neutral learner-friendly language, three choices each. Success label='핵심을 짚었어요'; retrylabel='설명을 다시 살펴보세요'; reset='다시 고르기'; link='설명 다시 읽기'. No need to choose/pass to keepreading.
- [x] Reuse semantic tokens/thinrules,14–16pxminimumcopy,44px labels/controls, naturalwrapping, visible selectedstate+focus, reducedmotion. Report exactnewkeys fortranslation then focusedtests/typecheck only. No fullbuild/commit/subagents.

### Task 3: Translate, integrate, verify and publish (root plus localizationworker)
Files: five src/i18n/messages dictionaries; scripts/verify-beginner-comprehension.mjs; verificationdoc; thisplan.
- [x] Translate only newly required Korean keys (newdefinitions/question/choice/feedback/fallback) into en/zh-CN/ja/es/id; preserve all existingentries. Validate actual catalog/compiler and focused tests.
- [x] Fresh independent whole-diff source review after settled productfiles, including termplacement,selfcheckstate/accessibility/nativefallback and real sixlocale transformation. Resolve material findings.
- [x] Run npm run build:release once source settles. Local Chromium+WebKit: all6locales390/320, KO1440light/dark+390dark; all3questions wrong/correct/change/reset, keyboard and nativefallback, no state/network sideeffects, no quizotherlessons, existing search/save/read/topicpath/checklistreturns/hash/portrait checks. Inspect actualscreens.
- [ ] Stage only taskfiles, commit/push currentproductionbranch, await exactSHA Cloudflare success. Passive public PC/mobile checks on freshly served artifact, including terms/disclosure/nativecontent and imagehash, no quizlearningactions. Archive taskledger/evidence, stop ownpreview, leave trackedtreeclean.

## Local acceptance receipt
Release372/372unit+TypeScript/catalog/locale/static1620PASS. Chromium19/19+WebKit19/19;runtimeerrors[]. Allsixlocales390and320,KO1440themes,measured200%text,keyboard/noJS/storagedenial,andrealread/path/search/save/imageindependenceverified. Independentwhole-diffreviewclean. PublicationreceiptrecordedafterexactSHAdeployment.

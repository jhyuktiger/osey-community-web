# Node summary and video inquiry implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. User has explicitly authorized implementing remaining recommendations4–5 and deployment.

**Goal:** Make the node learning summary easy to scan and hand off a published video question to the existing email composer with trusted context.
**Architecture:** Static structured node-summary component using centralized notice data; extend existing inquiry identifier allowlist with validated published-video IDs. The existing player gains an optional internal inquiry link; server lesson page supplies it only when a published context resolves.
**Tech Stack:** Next16.4 static export, React19, TypeScript, CSS Modules, six page editions, existing free Cloudflare Git deploy.
**Spec:** User's approved remaining4–5 request; prior audit E4; existing supplied ODYSSEY [2026] No.002 dated2026-10-16 and V5 p39.

## Constraints
- Continue feat/odyssey-osey-community-mvp from32c537b; preserve preexisting untracked audit folders.
- Preserve design/palette/photo bytes, original logos, immediate no-autoplay player, episode search, published sequence01→05, stable eight-guide IDs, filters/Back, reading/bookmarks, inquiry drafts/navigation guard/removal/copy/email behavior.
- Do not add backend submission, tracking, external account integration, payment or billing changes. Do not send email during tests.
- Policy remains exactly two named computing benefits at25%→20% for nodes newly joining from2026-11-01; no clock-derived entitlements, cash-return claim or invented old-join-date guarantee. Other benefits/rules unchanged per the provided notice; retain source and rights/conditions caveats.
- Root owns lesson template integration and final verification/docs. Summary agent owns new summary data/component/CSS plus all five dictionaries. Inquiry agent owns context resolver, composer/player changes and inquiry unit tests. Browser agent owns focused script only.

## Review focus
- Policy values/date/items/source derive from nodeBenefitPolicy, remain visible and legible320px; summary does not repeat the old long paragraph/key-point list.
- `video-01` and `video-05` resolve only if getPublishedLessons validates publication; pending/unknown/encoded/duplicate/external identifier inputs fail closed.
- Context uses only trusted title/episode, canonical localized page and verified YouTube URL. Never carry incoming title/email/from/query parameters into email.
- User-authored subject/body/situation stay editable and unchanged when reference is added/removed; existing dirty-navigation protection is retained.
- Six-edition localization of resolver imports, video metadata, context labels and mail text; no-JS useful summary/native email fallback; keyboard/touch/contrast and photo remain intact.

### Task4 — Structured node summary (summary agent)
Files: new src/data/node-learning-summary.ts, src/components/node-learning-summary.tsx/.module.css; five src/i18n/messages dictionaries.
Interfaces: `NodeLearningSummary()` server component, marker `[data-node-learning-summary]`; policy marker `[data-node-policy-change]`; existing central nodeBenefitPolicy fields, no model/learning-ID changes.
- [ ] Short overview of four node types and supply distinction, visible policy change rows and scope, concise separate conditions. Existing generic lesson.summary remains for search indexing; new component replaces its visible duplicate/key-points only forguide05.
- [ ] Source notice link lives in new summary; root removes old duplicate notice paragraph. Existing V5 SourceNote/progress/share remain outside.
- [ ] Minimal existing-style sections/rows, no new generated assets/animations/cards; all critical terms visible without expanding.
- [ ] Translate own plus inquiry-agent exact new source keys to five dictionaries; verify locale coverage. New layout verified with focused browser rather than mirror tests.

### Task5 — Trusted video inquiry (inquiry agent)
Files: src/lib/inquiry-context.ts, inquiry-composer.tsx and CSS only ifneeded, video-player.tsx/.module.css, tests/inquiry-context.test.ts plus relevant email tests.
Interfaces: optional `InquiryContext.videoUrl?:string` for trusted published source; `VideoPlayer` optional `inquiryHref?:string` renders Link marked `[data-video-inquiry]`. Root passes href derived from `resolveInquiryContext('video-'+id)` and inquiryContextHref.
- [ ] Write failing video resolver/composed-message/invalid-input/localized-compiler tests; preserve FAQ/guide expectations exactly.
- [ ] Accept literalvideo-XX only if validated published lesson; derive topic/title/page/YouTube source from data, never userquery.
- [ ] Append trusted video title (including actualEP), page and YouTube URL to composed email/copy text; keep userdrafts separate and reference removable. Show clear video-specific reference hint.
- [ ] Add quiet inquiry link near existing player fallback, touch44+, published only. Send exact new translation keys to summary owner; do not independently edit dictionaries.
- [ ] Verify units/full suite/type/locale compiler fixtures; no build/commit/deploy.

### Integration and verification (root + browser agent + fresh reviewer)
- [ ] Wire NodeLearningSummary only for05, retain #lesson-summary/focus/source/progress/share; other seven summaries unchanged. Wire inquiryHref only if trusted published context resolves.
- [ ] Browser red on old static output, then one build:release after all owners ready; no rebuild while browser checks run.
- [ ] Test six editions390/1440 plus narrow320, WebKit subset, guide05policy readability/source,01/05inquiry vs02pending, decoded mailto/reference removal/customdraft, episode search and read/bookmarks/Back. No actual email send.
- [ ] Fresh code/content review, fixes and scoped reruns. Explicit-stage only task files, commit/push, wait for public markers, public PC/mobile and security/assets checks, real screenshots and concise report.

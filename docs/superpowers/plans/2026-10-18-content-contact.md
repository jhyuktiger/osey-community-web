# Content and Contact Discovery Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for this small, approved change. Root implements the cohesive presentation update; reconnaissance and final review are read-only delegations.

**Goal:** Add the three user-approved content/contact recommendations and publish verified PC/mobile results to osey.app.
**Architecture:** Add scoped server-rendered home overview/contact components; consume existing lesson/guide/resource/channel data and existing safe links/preview image fallback. Add static inquiry steps inside the composer intro without changing its state or mailto behavior.
**Tech Stack:** Existing Next16.4/React19.3/TypeScript/CSSModules; free static Cloudflare Git Builds.
**Spec:** User explicitly approved actual material thumbnails/content counts, email/YouTube contact area and inquiry procedure; preserve current design, OSEY gesture photo, search and learning, and deploy after PC/mobile checks. Chat description: overview in Home Academy band, contact area at Home bottom, procedure in existing inquiry intro.

## Global Constraints

- Continue feat/odyssey-osey-community-mvp from772779f; no new branch/dependency/hosting/token/permissions. Preserve unrelated DESIGN-IS folders and user changes.
- Counts derive from lessons.length and guides.length, currently8/19. Use only the two existing sourceResources WebP covers, with their existing fallback, fixed-size circles and lazy loading. No new assets, people, avatar/member/activity counts, timers or animated counters.
- Keep Home hero/start/search order and photo position/bytes, Academy frame/learning/filters/stores, all business content and OG unchanged.
- Contact email action goes to /support#inquiry; existing composer prepares current draft for manual email sending. Use approved YouTube and official-site URLs via ExternalResource. No fake Kakao/SNS buttons or new external resources, no recruitment form or data collection.
- Inquiry steps are static ordered instructions: 문의 내용 정리 → 이메일 앱에서 확인 → 직접 전송. Do not imply sent/completed state. Keep composer IDs, topic/defaults, validation, optional details, copy feedback, no-JS fallback and privacy. No draft in URL/storage/requests.
- Scoped CSS; existing palette/type/icons, flat rows, no nested cards/glows. All controls44px+, both themes,320/390/760/1440, enlarged text and keyboard navigation.

## Review Focus

- Tiny document thumbnails have an explicit material link/label and cannot imply real user avatars; counts represent available text, not published video.
- Thumbnail loading failure keeps the reserved circle and useful source link; no impact on OSEY photo/OG or support preview styles.
- Contact links retain fixed validated destinations/new-tab semantics; email link never submits a form or bypasses current-draft validation.
- Direct and SPA inquiry hash arrivals still focus the section; mobile title/subject remain visible and steps do not dominate the form.
- No-JS content discovery and channel links work; inquiry limitations remain truthful; text enlargement wraps without cutting labels or creating horizontal overflow.

### Task 1: Content Overview, Contact Strip and Inquiry Steps

**Files:** Create src/components/content-library-summary.tsx,module.css; community-contact.tsx,module.css. Modify src/app/page.tsx and inquiry-composer.tsx,module.css only. Add docs/51-content-contact.md. Use ignored test-results/content-contact/ acceptance probes/evidence; no implementation-mirroring unit tests for display-only copy/layout.
**Interfaces:** Consume sourceResources existing preview/title fields; lessons.length; guides.length; participation.officialSiteUrl/youtubeChannelUrl; ResourcePreviewImage; ExternalResource. No new storage/business logic/API.

- [x] Step1: Write focused behavioral browser acceptance probe in ignored evidence folder, run against772779f local static preview3001 and observe missing overview/contact/steps RED. Record baseline hero and inquiry geometry.
- [x] Step2: Implement scoped components in Home Academy band and Home bottom; add concise static steps to existing intro. Keep primary mobile controls early and existing state untouched.
- [x] Step3: Run build:release (119unit/types/static); probe Chrome/WebKit for source/count links, reserved images/actual failure,44px, keyboard hash focus, native/no-JS links, two themes and enlarged text. Run existing relevant inquiry-email, Home search/recent-learning and portrait/learning regressions; inspect actual PC/mobile screenshots. No broad unrelated test fixes.
- [ ] Step4: Fresh independent final whole-change review on most capable model; fix material findings once with evidence. Commit scoped files, normal push existing deployment branch, verify public deployment assets/security, current new modules and essential search/learning/inquiry flow, save public screenshots. Record results and limitations; clean only this plan's scratch.

# Public UX Refinements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Track steps with checkboxes.

**Goal:** 사용자가 승인한 개선1–3을 기존 화면을 보존하며 구현·검증하고 osey.app에 배포한다.

**Architecture:** 기존 정적 Next 앱과 검색 함수를 유지한다. 미공개 영상 안내는 작은 텍스트 행으로, 검색 UI는 검색 함수의 순서 그대로, 홈의 공식 안내는 기존 지원 페이지의 정확한 위치로 연결한다. 새 서버·의존성·이미지는 추가하지 않는다.

**Tech Stack:** Next.js16.4, React19.3, TypeScript, CSS, Node test, Playwright Chrome/WebKit, Cloudflare Static Assets Free Git Builds.

**Spec:** 사용자 승인 메시지와 DESIGN-IS-2026-10-17/03-verdict.md의1–3번.4번 문의 양식 편집은 제외.

## Global Constraints

- 현재 feat/odyssey-osey-community-mvp 브랜치를 이어 사용하며 사용자 변경과 이전 감사 폴더를 보존한다.
- 기존 디자인·오세이 사진·로고·텍스트 내용·검색 alias·키보드·기기 내 학습 기록을 유지한다.
- 새 디자인 토큰·유휴 모션·캐릭터·의존성·유료 서비스·거래 기능을 추가하지 않는다.
- 설치된 node_modules/next/dist/docs의 CSS, Link 해시 및 접근성 문서를 구현 전에 읽는다.
- 배포는 사용자가 승인했다. 로컬 릴리스 검증 후 Git push로 기존 서비스에만 배포한다. 토큰 비밀값을 열거나 새 토큰을 만들지 않는다.

## Review Focus

1. 320/390px에서 미공개 안내가 본문을 밀지 않으며 긴 제목에도 가로 넘침이 없어야 한다.
2. 검색어 자료의 상위 결과와 ArrowDown/Enter 이동은 같은 관련도 순서여야 한다.
3. 빈 검색, 결과 없음, FAQ 직접 열기, 정적 /search의 뒤로 가기는 유지되어야 한다.
4. 홈→공식 안내 해시, 직접 URL, 같은 페이지 문의 해시, 뒤로 가기에서 헤더에 가려지거나 초점을 잃지 않아야 한다.
5. 공개 영상 URL이 있는 경우 기존 클릭 후 YouTube 로드 동작, 학습 읽음·복귀·테마·모션 감소는 유지되어야 한다.

### Task 1: Three scoped public UX refinements

**Files:**
- Modify src/components/video-player.tsx and a colocated CSS module; keep existing youtube-player branch.
- Modify src/components/global-search.tsx and its CSS only if needed. Keep src/lib/global-search.ts ranking unchanged; check src/app/search/search-client.tsx for order parity.
- Modify src/app/page.tsx, src/app/support/page.tsx and scoped support styles. Touch focus handling only if a browser test demonstrates the need.
- Create scripts/verify-public-ux.mjs, using scripts/browser-engine.mjs. No snapshot/source-mirroring unit tests.

**Interfaces:** VideoPlayer(url,title), searchContent(index,query), existing validated ExternalResource, existing FaqPanel and inquiry anchor remain compatible. New stable support target is #official-links on the existing official links heading/column; home’s existing card links there. Put an ‘운영 이메일 문의 안내’ internal link next to the official-site link so both promised actions are available at the destination. Reuse /support#inquiry and existing contact details.

- [x] Write focused browser regressions and run against unchanged local static baseline to observe failures: compact missing-video notice(max110px at320/390), global ‘자료’ first guide then FAQ with keyboard Enter matching, official-links hash target visible and matching navigation purpose.
- [x] Compact the no-video branch to a status label ‘영상 공개 준비 중’ and one short sentence ‘지금은 아래 학습 요약을 먼저 읽어보세요’. Retain an in-page jump link if it adds value within110px; no large placeholder frame. Keep populated-video branch unchanged.
- [x] Render dialog results in searchContent order. Preserve row colors, spacing, icons and descriptions; show each result’s kind as muted metadata instead of fixed type groups. Use one array for visual order and keyboard selected index. Cap24 and distinguish 상위24 results from a total. Blank query remains the six starting pages.
- [x] Link home’s ‘공식 사이트·문의’ to /support#official-links. Add stable focusable target and scroll-margin for sticky header to existing official section, plus internal inquiry link. Verify native Next Link behavior first; if necessary apply narrow support-only focus handling rather than redesign shared navigation.
- [x] Run npm test and typecheck. Run the focused browser script on local new build at1440/390/320, with search empty/clear/FAQ and approved images, progress and hash/back/focus assertions. Record failing/passing output and unchanged assets. Do not change unrelated tests to accept regressions.
- [x] Self-review, produce a report with changed paths, relevant test results and concerns. Root handles Git commit and push after review.

### Task 2: Review, release, public verification

**Files:** release notes in docs/31-public-ux-refinements.md; screenshots/public-ux-refinements/. No runtime or hosting config changes.

- [x] Independently review Task1 diff for spec and quality; resolve material findings and verify amended behavior.
- [x] Run npm run build:release (unit/typecheck/static build), then targeted public-ux, existing search/Academy/resume/return/theme/navigation checks on local static preview. Run focused Chrome and WebKit at mobile sizes. Save desktop/mobile screenshots.
- [ ] Confirm only intended source/test/plan/report paths are staged; preserve the prior untracked audit folder. Commit on existing branch, push to its existing remote, and observe Cloudflare Ready with matching commit and traffic100%.
- [ ] Check live osey.app for all3 changed behaviors plus portrait/logo HTTP and mobile rendering. Save public screenshots and summarize actual results with any limitations. Do not claim actual iPhone or Kakao app testing.

## Plan self-review

No task conflicts: Task1 owns product/tests, Task2 owns verification/release notes/screenshots. Tasks share current code output sequentially; existing ranking and asset paths are fixed interfaces. All user requirements are covered. Execution is already authorized by the user's current request, so no additional planning approval is required.

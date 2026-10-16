# Inquiry Email Composer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Track checkable steps.

**Goal:** 문의 영역에서 작성한 이메일 제목·본문을 이메일 앱에 채워 넘기고 복사 대안을 유지해 osey.app에 배포한다.

**Architecture:** 문의 영역만 클라이언트 컴포넌트로 분리하고 기기 메모리의 입력 상태를 사용한다. 순수 mailto 조합 함수로 안전한 인코딩과 줄바꿈을 처리한다. 기존 FAQ·복사 피드백·지원 해시·정적 호스팅은 유지한다.

**Tech Stack:** Next16.4, React19.3, TypeScript, CSS Modules, Node test, Playwright Chrome/WebKit, Cloudflare Static Assets Free.

**Spec:** 사용자 현재 승인 요청, DESIGN-IS-2026-10-17/03-verdict.md의4번. 참고 RFC6068 및 .superpowers/sdd/2026-10-17-inquiry-email/inquiry-prep.md.

## Global Constraints

- feat/odyssey-osey-community-mvp 브랜치를 유지한다. 기준3047f23. 이전 감사 폴더와 사용자 변경을 보존한다.
- 기존 아이보리·블루 디자인과 오세이 사진·로고·검색·학습 기록·FAQ·지원 바로가기를 유지한다.
- 수신자는 승인된 participation.supportEmail의0sey7ya@gmail.com이며 사용자가 변경하지 않는다.
- 서버 요청·DB·localStorage·sessionStorage·분석 이벤트에 문의 내용을 저장/전송하지 않는다. 자동 발송하지 않는다.
- 의존성·유료 서비스·계정/토큰/호스팅 설정은 추가하거나 변경하지 않는다. 기존 Git 자동 배포만 사용한다.
- 설치된 Next Client Components/CSS 규약과 현재 AGENTS를 읽고, 새 코드에는 동일 브랜드·기존 컴포넌트 패턴을 적용한다.

## Review Focus

1. 한글·emoji·&·?·+·%·#와 여러 줄을 넣어도 제목/본문이 한 번만 디코딩되어 정확히 전달되고 수신자·추가 헤더가 바뀌지 않아야 한다.
2. 주제 변경·FAQ 필터 변경·복사 대기 중 편집이 작성한 내용을 지우거나 오래된 복사 성공을 표시하지 않아야 한다.
3. 빈 제목/공백 본문은 이메일 앱을 열지 않고 해당 입력에 오류와 초점을 표시해야 한다. 체크리스트는 필수 조건이 아니다.
4. 모바일 작성→이메일 열기/복사 순서,44px 터치 영역, 키보드 초점·대비·입력 중 확대/가로 넘침을 확인한다.
5. JS 미활성/지연·이메일 앱 없음·긴 내용에서는 가짜 접수 성공이나 유실을 주장하지 않는다. 복사 대안을 유지하고 길이를 몰래 잘라내지 않는다.

### Task 1: Editable inquiry and safe email handoff

**Files:** create src/components/inquiry-composer.tsx, inquiry-composer.module.css, src/lib/inquiry-email.ts, tests/inquiry-email.test.ts, scripts/verify-inquiry-email.mjs; modify src/components/faq-panel.tsx to render the extracted section. Adapt only changed readonly/copy expectations in existing verify-browser/refero scripts and support intro copy if needed.

**Interfaces:** InquiryComposer receives approved email and existing topic labels; keep #inquiry, #inquiry-title, #inquiry-topic, #inquiry-template and .inquiry-template stable. New #inquiry-subject input. Use existing useCopyFeedback without changing its concurrency contract. Export a pure createInquiryMailto(recipient:string,subject:string,body:string):string; recipient is trusted configuration, not user input. Keep helpers small and test behavior, not JSX source.

- [x] Write mailto unit tests and focused browser regressions before product code. Observe baseline readonly/missing-subject failure against local3001 and unit failure for missing helper.
- [x] Provide editable subject(max120) and body(max4000) with existing preparation template as initial body. Default subject is `[OSEY 문의] ${topic}`. Topic changes update only unchanged generated defaults; preserve custom subject/body. Do not reset drafts on FAQ filters.
- [x] Build mailto with individually UTF-8 percent-encoded subject/body, subject on one line without control characters, body CRLF, reserved characters and emoji preserved. Handle malformed UTF-16 without a render exception. Do not invent a universal mailto length cap or silently truncate typed text.
- [x] Place ‘작성한 내용으로 이메일 열기’ and existing ‘문의 문구 복사’ after the inputs; copy subject and body together. Keep the recipient visible, preparation checklist voluntary, and main design layout. Update copy feedback on all edits while retaining pending lock/stale-completion protection.
- [x] Validate blank subject/body on explicit open action, focus invalid field, associate error text. No form GET of user content. Before hydration prevent editing stale unwired inputs; provide honest no-JS direct-email guidance. All inquiry email entry actions must use the current draft when JS is active.
- [x] Say the email app opens with the text and user reviews/sends there. If app fails/omits a long message, provide copy-and-paste guidance. No ‘접수 완료’ state. No persistence, requests, analytics or URL query recording of the draft.
- [x] Preserve existing visual language with scoped styling; editable field font16px on mobile to avoid input zoom,44px targets, visible textarea focus, light/dark/reduced-motion. Do not generate/change imagery.
- [x] Run npm test/typecheck, a coordinated static build and focused Chrome test at1440/390/320. Intercept only the external mailto default navigation in tests so real email is never sent or an OS app opened; assert the clicked URI’s decoded subject/body. Verify clipboard and privacy behavior with fixtures. Report exact output and concerns; root handles Git/deploy.

### Task 2: Review and production verification

- [x] Independently review full Task1 diff and resolve material findings.
- [x] Run npm run build:release and focused Chrome/WebKit plus relevant existing FAQ/copy/mobile/support/search/learning regression scripts. Save PC/mobile screenshots and compare approved source asset hashes.
- [ ] Commit intended files on existing branch, push once to its private remote, verify Cloudflare Ready with matching source and100% traffic.
- [ ] Verify https://osey.app/support#inquiry with the same safe browser test and viewport screenshots. Store deployment proof in ignored test-results/inquiry-email/live and report actual limits of browser emulation/external email app testing.

## Preflight review

Task1 owns composer/helper/tests and Task2 consumes it sequentially; no file ownership conflict. FAQ filtering stays in FaqPanel, inquiry state in its stable child. This plan only implements the approved4th item. User already authorized implementation and deployment; no additional planning approval is needed.

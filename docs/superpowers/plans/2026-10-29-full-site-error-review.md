# PC·모바일 전체 오류 검토와 수정

> **For agentic workers:** Use systematic-debugging and verification-before-completion. Implement the independently reproduced bounded fixes in place on the existing feature branch; no new worktree, service or dependency is needed.

**Goal:** PC·모바일의 재현 가능한 오류를 고치고 기존 디자인·원본 오세이 사진·검색·학습 기능을 유지한다.

**Architecture:** 기존 정적 결과와 운영 응답을 읽기 전용으로 대조한다. 재현한 독립 결함의 발생 지점만 수정하고 동일 검사를 다시 실행한다.

**Tech Stack:** Next16.4/React19,7개 언어 정적 출력,Playwright Chrome·WebKit,axe.

**Spec:** 사용자의 전체 PC·모바일 검토 및 수정 요청과 `.impeccable.md`의 디자인·기능 보존 조건.

## Global Constraints

- 기존 사용자 자료·사진·금융 수치·정책과 검색·학습 상태를 변경하지 않는다.
- 로컬 적극 검사는 loopback만 사용하며 API·외부 서비스 변경 요청을 차단한다.
- 실제 기기·외부 영상 재생·실제 초보자 사용성 검증을 했다고 표현하지 않는다.
- 기존 연결 브랜치와 Cloudflare 서비스만 사용한다.

## Review Focus

- 404의 SSR/no-JS 언어 선택도 실제 존재하는 목적지여야 한다.
- 404 hydration 이후 언어 선택 클릭·새 탭 열기가 잘못된 주소로 되돌아가면 안 된다.
- 정상 경로의 query/hash 및 학습 복귀 상태는 유지한다.
- DEMO의 모든 값은 `--`로 유지하며 설명과 값의 관계를 유효한 목록 구조로 표현한다.
- 목록 구조 수정으로 390/1440px 배치나 라이트·다크 대비를 바꾸지 않는다.

## Task1: 404 언어 복구

**Files:** `src/i18n/locales.ts`, `src/i18n/language-switcher.tsx`, `src/app/not-found.tsx`, 해당 회귀 검사.

- [x] 기존 정적 HTML의 끊긴 링크와 실제 시트의 잘못된 목적지 재현.
- [x] 현재 실패하는 목적지/일반 경로 보존 검사 작성 및 RED 확인.
- [x] 오류 화면에서 각 언어의 홈으로 연결하는 최소 수정.
- [x] SSR/no-JS 및 hydrated 동작·정상 검색/학습 URL 보존 재검증.

## Task2: DEMO 목록 의미 구조

**Files:** `src/app/dashboard/page.tsx`, `src/components/dashboard-details.tsx`, `src/components/library.css`, 해당 회귀 검사.

- [x] 양 너비에서 axe definition-list 오류 재현.
- [x] 실제 렌더링 값·주석의 관계 회귀 검사를 먼저 실패시킨다.
- [x] 설명을 유효한 dt/dd 구조 안에 넣고 시각적 크기·간격을 보존한다.
- [x] 모든 값/설명·7개 언어 변환 및 양 너비/엔진의 검사와 화면 확인.

## Task3: 짧은 가로 화면 메뉴 스크롤

**Files:** `src/app/globals.css`, 해당 native 브라우저 회귀 검사.

- [x] 실제 소형폰 가로 크기568×320에서 sticky header의 메뉴 하단이 화면 밖에 고정되어 body만 스크롤되는 결함 재현.
- [x] header 행 높이를 뺀 viewport 안에서 메뉴 자체를 스크롤시키는 최소 CSS 수정.
- [x] 7개 언어·두 엔진·가로/세로/태블릿 경계에서 마지막 항목까지 도달·클릭과 Escape 복귀 확인.

## Task4: 최종 통합·공개 확인

- [x] 전체 단위 검사·타입·번역·원본 이미지·릴리스 빌드.
- [x] 두 결함 GREEN, 기존 검색/문의/학습/공통 셸 회귀, 독립 코드 검토.
- [ ] 기존 브랜치 push 및 정확한 SHA의 Cloudflare 성공 확인.
- [ ] 보호된 공개 화면과 HTTP 검사, 자체 서버·브라우저 정리.

발생 당시의 원본 실패와 최종 영수증은 Git 제외 `test-results/full-site-review-2026-10-29/`에 보존한다.

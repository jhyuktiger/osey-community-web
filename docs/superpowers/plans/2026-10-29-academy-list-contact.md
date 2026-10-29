# Academy 목록·공식 자료 동선 Implementation Plan

> **For agentic workers:** Use executing-plans for this small in-place refinement, delegate independent browser acceptance preparation, then obtain one fresh whole-change review.

**Goal:** 승인된 4~5번을 기존 디자인·기능을 보존하며 구현하고 검증 후 osey.app에 배포한다.
**Architecture:** CSS Module의 기존 반응형 flex와 번역된 native 링크를 재사용한다. 상태·저장소·주소·콘텐츠 데이터는 바꾸지 않는다.
**Tech Stack:** Next16.4.3/React19.3, 7언어 정적 출력, Playwright Chromium/WebKit.
**Spec:** `docs/superpowers/specs/2026-10-29-academy-list-contact-design.md`

## Global Constraints

- 기준096baa7, 기존 배포 브랜치 재사용, 역사적 DESIGN-IS 디렉터리는 수정·스테이징하지 않는다.
- 기존 디자인·사진·회차·사업 수치·검색·학습·복귀 보존. 새 의존성·서비스·유료 기능 없음.
- 로컬 활성 검사는 loopback과 GET/HEAD만 허용하며 API·통계·외부 미디어·변경 요청은 차단한다. 공개 검사는 수동 상태 주입·문의 전송 없이 읽기만 한다.

## Review Focus

- 긴 스페인어·베트남어의 320px 메타 정보가 넘치거나 잘리지 않는지 실제 문자열로 검사한다.
- 현재 8개 행의 실제 영상 언어 정보와 읽기 행동·접근 가능한 설명을 유지한다. 언어 정보가 없는 경우에도 빈 자리로 줄을 만들지 않는다.
- 최근 학습·읽음 배지가 있는 행도 새 메타 정보와 겹치지 않는다.
- 공식 자료와 이메일의 번역된 레이블·locale prefix·해시가 각각 올바른 목적지와 포커스를 유지한다.
- 필터된 목록의 명시적 복귀·검색·저장·영상 연결이 유지된다.

### Task 1: 모바일 학습 행 밀도

**Files:** `src/components/academy-rows.module.css`; test `scripts/verify-academy-list-contact.mjs`.
**Interfaces:** `.lesson-availability`의 기존 시간/언어/읽기 span과 관련 id를 보존한다. PC 규칙은 유지한다.
- [x] 기존 정적 출력에서 390px 시간·언어의 다른 줄 배치와 행 간격을 실제 브라우저 RED로 기록한다.
- [x] 760px 이하에서 메타 정보 flex-wrap, 14px, 읽기 cue 별도 줄·44px를 적용한다.
- [x] 7언어 모바일과 PC·배지·08번·필터를 실제 브라우저로 확인한다.

### Task 2: 공식 자료 카드 약속 일치

**Files:** `src/app/page.tsx`, `scripts/verify-public-ux.mjs`; test `scripts/verify-academy-list-contact.mjs`.
**Interfaces:** 기존 번역된 두 문자열과 `/support#official-links` 재사용; 별도 `/support#inquiry`·외부 공식 주소 유지.
- [x] 기존 제목과 공식 자료 목적지의 불일치를 RED로 기록한다.
- [x] 제목·설명을 설계의 기존 문구로 바꾸고 과거 검사의 제목 selector를 갱신한다.
- [x] 7언어에서 native 공식 자료 진입·이메일 문의·키보드 포커스·Back을 확인한다.

### Task 3: 검증·배포

- [x] 최종 릴리스 빌드: 전체 unit·typecheck·번역·이미지·정적 출력 검사.
- [x] 두 엔진 PC·모바일 실제 화면과 기존 검색·읽음·저장·영상·복귀 집중 회귀 검사.
- [x] 새 컨텍스트 전체 변경 코드 검토와 UI 마무리 후 필요한 수정만 처리한다.
- [ ] 기존 브랜치에 명시 파일만 커밋·push, 정확한 SHA Cloudflare 성공과 공개 화면·HTTP 검사 확인.
- [ ] 한국어 MCP 가능 여부 기록, 자체 서버·브라우저·작업 scratch 정리.

증거는 `test-results/academy-list-contact/`에 보존한다.

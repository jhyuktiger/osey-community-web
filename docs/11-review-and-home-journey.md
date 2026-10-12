# 코드 리뷰 수정과 홈 여정선 적용

2026-10-12. 기존 `feat/odyssey-osey-community-mvp` 브랜치에서 진행했다. 시작 시 작업 트리는 깨끗했고, 승인된 독립 여정선 예시를 실제 홈에 연결했다.

## 변경 결과

| 영역 | 변경 | 확인 근거 |
|---|---|---|
| 홈 여정선 | 검색 아래 기존 ‘프로젝트 이해 · 순서별 학습 · 참여 조건 안내’를 세 단계 안내 링크로 연결. 각각 `/about`, `/academy`, `/start`로 이동 | mouse/Enter, JavaScript 비활성 브라우저에서도 기존 페이지 이동 |
| 진입 모션 | ‘여정.’ 밑줄과 파란 안내선·세 지점을 홈 렌더링 시 한 번 재생. 데스크톱 최대 1,200ms, 760px 이하 최대 600ms | 실제 CSS Animation 완료·반복 횟수·타이밍 검사 |
| 모션 감소 | `prefers-reduced-motion: reduce`이면 완성된 정적 선과 밑줄 표시 | 애니메이션 0개, 링크·사진 즉시 표시 |
| Academy 상태 | 지연된 다른 탭 이벤트의 과거 값 대신 현재 저장값 재확인 | 수정 전 Node 2개·실제 두 탭 회귀 실패, 수정 후 통과 |
| 모바일 메뉴 | 현재 페이지를 다시 선택해도 닫고 본문으로 초점 이동. 1190px 경계를 넘어 데스크톱으로 전환하면 닫고 보이는 메뉴로 초점 유지 | 수정 전 현재 경로 2건·화면 확대 실패, 수정 후 6개 검사 통과 |
| 화면 축소 시 초점 | CSS가 메뉴 링크를 먼저 숨기는 경우에도 이전 초점을 기억해 보이는 메뉴 버튼으로 복원 | 데스크톱→모바일 전환 키보드 검사 |

여정선은 **안내 순서**다. 읽음 완료나 실제 계정·거래 상태를 표현하지 않는다. 기존 Academy의 읽음 기록과 저장 키는 유지했다. 애니메이션 라이브러리·새 의존성·추가 클라이언트 컴포넌트 없이 서버 컴포넌트와 CSS Modules로 구현했으며, 모션은 transform·opacity만 사용한다.

## 보존한 내용

- 기존 따뜻한 아이보리·블루 디자인과 라이트/다크 테마.
- 승인된 `public/brand/osey-white-shirt-front.webp`와 사진 컴포넌트의 비율·contain·대체 텍스트·OSEY 로고 fallback. 홈 사진은 한 번만 표시하고 움직이지 않는다.
- Academy 카드의 제목·설명·순서·링크·하단 상태 문구.
- 검색·필터·노드 비교·스테이킹 기간·FAQ·복사·가이드·승인 자료 미리보기.
- 기존 사업 콘텐츠, 공식 링크 검증, 미공개 영상·미연동 기능의 상태 표시, 대시보드 DEMO.

기존 Refero 검사의 홈 소스 파일 해시 고정은 이번 승인된 홈 수정에 맞춰 제외했다. 승인 사진·PDF 2개·가이드·FAQ·Academy 콘텐츠 **6개 원본 해시 비교는 유지하고 통과**했다. 관련 데이터와 이미지 파일에는 변경이 없다.

## 수정 파일

| 구분 | 파일 |
|---|---|
| 홈 연결 | `src/app/page.tsx` |
| 신규 여정선 | `src/components/home-journey.tsx`, `src/components/home-journey.module.css` |
| 상태·메뉴 수정 | `src/components/use-reading-progress.ts`, `src/components/header.tsx` |
| 회귀 검사 | `tests/reading-progress-storage.test.ts`, `scripts/verify-reading-progress.mjs`, `scripts/verify-mobile-menu.mjs`, `scripts/verify-journey.mjs` |
| 실행·기존 검증 범위 | `package.json`, `scripts/verify-refero.mjs` |
| 증빙 | 이 보고서, `screenshots/journey-review/` |

## 검증 결과

실제 로컬 프로덕션 빌드에서 확인했다. 모바일은 Chrome 화면 크기 에뮬레이션 기준이다.

| 검사 | 결과 |
|---|---|
| `npm test` | 23/23 통과 |
| `npm run typecheck` | 통과 |
| `npm run build` | 통과, 정적 페이지 39개 |
| `npm run test:review` | 16개 그룹 통과 — 두 탭 상태 4개·메뉴 6개·홈 여정선 6개 |
| `npm run test:e2e` | 최종 메뉴 보완 후 10개 그룹 통과 |
| `npm run test:enhancements` | 7개 그룹 통과 |
| `npm run test:refero` | 8개 그룹 통과 |
| 320·390·768·1440px | 가로 넘침 0, 모바일 제목→소개→시작 버튼→검색→Academy 순서 유지 |
| 새 여정선 링크 | 터치 영역 최소 44px, 키보드 초점과 Enter 이동 정상 |
| 모션·레이아웃 | 1회 재생, 모바일 단축, 모션 감소 시 정적, 버튼·검색·사진 프레임 전후 좌표 동일 |
| 자동 접근성 검사 | 검사한 라이트·다크 주요 화면의 WCAG A/AA 위반 0건 |
| 브라우저 실행 오류 | 0건 |
| 독립 최종 코드 리뷰 | 추가 수정이 필요한 결함 없음 |

Node `stripTypeScriptTypes` API의 표준 ExperimentalWarning은 출력되지만 테스트 실패는 없다. 저장 회귀 단위 검사는 실제 훅 소스를 실행하고 React 구독·브라우저 입출력 경계만 대체한다. 브라우저 검사는 실제 두 탭의 저장 이벤트를 지연시켜 화면과 저장값을 함께 확인한다.

기존 복사 검사에는 격리된 Clipboard Promise fixture를 사용하며 시스템 클립보드를 변경하지 않는다. 실제 iPhone·Safari·스크린리더 실기 검증과 공개 배포·도메인 연결은 이번에 수행하지 않았다.

## 미리보기와 증빙

[로컬 미리보기](http://127.0.0.1:3000/). 홈을 새로 열거나 새로고침하면 여정선이 한 번 재생된다.

- 데스크톱: `screenshots/journey-review/hero-1440-light.png`
- 모바일: `screenshots/journey-review/hero-390-light.png`
- 전체 화면과 320·768px, 다크 모드, 모션 감소 캡처도 같은 폴더에 저장.
- 결과 요약: `screenshots/journey-review/verification-summary.json`
- 전용 검사 로그: `screenshots/journey-review/review-final.log`
- 기존 회귀 결과와 접근성 JSON: `screenshots/journey-review/regressions/`

로컬 실행:

```sh
npm run dev
```

검증된 프로덕션 실행:

```sh
npm run build
npm start
```

브라우저 검사에는 로컬 서버와 Google Chrome이 필요하다. 필요시 `TEST_BASE_URL`, `TEST_SCREENSHOT_DIR` 환경 변수로 주소와 출력 경로를 변경한다.

다음 우선순위는 Academy 학습 이어보기다. 이어서 공식 문의 경로와 공개 배포 설정을 확인한 뒤 `osey.app` 연결을 준비한다. 실제 자금 이동 기능은 별도 공식 연동·승인 단계에 남아 있다.

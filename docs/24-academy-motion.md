# Academy 다음 학습·제목 이어짐

후속 기록: [모션·WebKit 검사 안정화](27-motion-webkit-stability.md). 아래 결과와 실패 원문은 당시 기록으로 보존한다.

2026-10-16. `DESIGN-IS-2026-10-16/03-verdict.md`의 승인된 추천 4–5를 기존 `feat/odyssey-osey-community-mvp` 브랜치에 적용했다. `docs/23-mobile-reading-sharing.md`의 읽기·공유·모바일 진입 동작을 유지한다.

## 적용한 동작

- 수동으로 읽음 체크를 하면 버튼 아래에 다음 순서의 실제 이야기 제목과 바로가기를 표시한다. 200ms 동안 불투명도와 4px 이동으로 나타나며 버튼의 키보드 포커스는 유지한다. 체크 취소 시 바로가기를 숨긴다. 저장된 체크를 복원할 때에는 등장 효과를 다시 실행하지 않는다.
- 마지막 08편에서는 09편을 만들지 않는다. 마지막 편만 체크한 경우 실제 `1/8편` 등의 수동 체크 개수를 표시하고 학습 목록으로 연결한다. 8편 모두 체크한 경우에만 “8편의 학습 요약을 모두 읽음으로 표시했어요.”라고 안내한다. 영상 시청 인증과 수동 체크의 구분도 유지한다.
- 제목 이어짐은 `/academy`와 `/academy/01`, `/academy/02`, `/academy/08` 사이의 제한된 시범 적용이다. 동일한 편 번호와 제목만 React `ViewTransition`의 이름으로 연결한다. 나머지 03–07편은 일반 탐색을 유지한다. 제목·번호의 공유 전환과 브라우저의 텍스트 크로스페이드는 모두 200ms다.
- 페이지 전체와 브랜드 사진을 전환 대상으로 지정하지 않았다. Academy 안에서는 루트 스냅샷을 제외하고, 클릭을 막는 전환 오버레이도 해제했다. 지원하지 않는 브라우저에서는 일반 링크 탐색으로 동작한다. `prefers-reduced-motion: reduce`에서는 새 바로가기와 제목·번호 모두 애니메이션을 실행하지 않는다.
- 새 다음 이야기 바로가기와 기존 이전·다음 이야기 링크에 검증된 `from` 목록 주소를 전달한다. 실제 같은 탭의 이야기 링크로 이어간 경우에만 원래 목록 행의 복귀 위치를 메모리에서 이어받는다. 별도 저장 키나 저장 필드를 추가하지 않았다. 직접 주소·새 탭·변조된 목록 주소에는 기존 복귀 검증 규칙을 적용한다.

## 기존 동작을 유지한 구현

Next 16.4의 설치된 `node_modules/next/dist/docs/01-app/02-guides/view-transitions.md`와 Link 문서, React 19.3의 실제 런타임·타입을 확인한 뒤 내장 API를 사용했다. 외부 모션 라이브러리나 의존성은 추가하지 않았다.

역방향 전환은 목록 필터와 저장된 행 위치가 새 화면의 스냅샷보다 먼저 준비되어야 한다. 새 클라이언트 탐색은 Next의 목적지 검색 매개변수로 목록을 초기화하고, 검증된 명시적 목록 복귀만 `useLayoutEffect`에서 위치를 복원한다. 이런 복귀에 한해 Next의 자동 스크롤을 끄며 나머지 링크는 기본 스크롤을 유지한다. 초기 서버 렌더와 JS 비활성 환경은 기존처럼 단일 8개 학습 목록을 제공한다. 서버/클라이언트 구분에는 React의 `useSyncExternalStore` 서버 스냅샷을 사용한다. 첫 렌더의 모드는 `useState`로 고정해 하이드레이션 중 기존 목록·검색 입력 노드를 교체하지 않으며 이후 실제 클라이언트 마운트에서만 목적지 검색 매개변수 경로를 선택한다.

수동 체크 키는 기존 `odyssey-osey-reading-progress-v1` 그대로이며 수동 체크와 방문·본문 위치 기록은 계속 분리되어 있다. 목록 위치 키 `odyssey-osey-academy-list-position-v1`의 `id/target/scrollY/offset` 형식도 유지했다. 저장 실패 시 기존 메모리 동작과 안내를 사용한다.

기존 디자인·본문·19개 가이드·검색·필터·메뉴·공유·읽기 기능과 실행 불가 상태를 바꾸지 않았다. 홈의 흰 셔츠 인물 사진과 승인된 Academy JPEG는 바이트 단위로 동일하다.

- `public/brand/osey-white-shirt-front.webp`: SHA256 `3345932b488326c7de1fff535da43aaeb9a20d2ece54bc4d077bb99afa41a0eb`.
- `public/brand/osey-academy-ivory-v2.jpg`: SHA256 `4e7a7ae908aab62bf16abd74f406bf332483ca693f377abca9de14d9cb6e6d5a`.

## 변경 파일

- `src/components/lesson-progress.tsx`, `academy-progress.css`: 수동 체크 근처의 다음 이야기·마지막 편 상태와 200ms 등장.
- `src/components/academy-lesson-link.tsx`: 이전·다음 이야기의 검증된 목록 주소 전달과 실제 탭 내 연결 기록.
- `src/components/academy-lesson-identity.tsx`: 01·02·08편의 번호·제목 공유 이름, 다른 편의 일반 표시.
- `src/app/academy/layout.tsx`, `academy-motion.css`: Academy 내부에 제한한 공유 전환 스타일과 모션 감소 처리.
- `src/app/academy/[id]/page.tsx`: 번호·제목 연결과 기존 순서 링크의 목록 맥락 전달.
- `src/components/academy-library.tsx`, `academy-result-link.tsx`, `academy-list-restore.tsx`, `academy-return-link.tsx`: 목적지 필터 초기화, 시범 링크 프리패치, 스냅샷 이전 행 복원과 검증된 복귀 스크롤.
- `src/lib/academy-return.ts`: 원래 행을 이어받는 동일 탭 전용 메모리 연결. 원래 주소·ID·저장 형식 검증 유지.
- `tests/academy-continuation.test.ts`: 정상 연결, 관련 없는 출발점·변조 주소·잘못된 ID 거부, 새 목록 선택 시 이전 연결 초기화.
- `scripts/verify-academy-motion.mjs`: 새 흐름·실제 브라우저 전환·접근성 경계·반응형 검증.

## 검증 기록

새 브라우저 검사부터 작성해 변경 전 프로덕션 3000번에서 다음 이야기 영역이 없고 공유 번호·제목 그룹이 0개임을 확인했다(RED). 이어서 개발 3001번에서 구현을 검증했다(GREEN). 역방향 검사도 실제 전환 그룹을 확인하도록 확장해 필터·복귀 위치가 늦게 적용되던 문제를 발견하고, 같은 커밋 안에서 복원하도록 보완했다. 최초의 전체 목록 Suspense 폴백은 JS 비활성 DOM에 숨겨진 목록을 중복 생성해 제거했고, 최종 검사에서는 정확히 8개 링크를 확인했다.

- `npm test`: 82/82 통과. 기존 79개와 새 동일 탭 복귀 3개.
- `npm run typecheck`: 통과.
- `verify-academy-motion.mjs`: Chrome 155.0.8059.80과 WebKit 27.2에서 각각 9/9 그룹 통과. 기존 8개 그룹과 리뷰 후 추가한 지연 하이드레이션 포커스 검사다. 01·02·08 × 390·1440px의 양방향 실제 네이티브 번호·제목 그룹과 200ms 시간을 확인했다. 페이지·사진의 양수 시간 애니메이션은 없었다. 03편은 일반 탐색을 확인했다.
- 같은 검사에서 수동 체크·취소·재방문·마지막 편의 실제 체크 개수·모두 체크한 상태·필터를 유지하는 순서 이동·원래 행 복귀·Back/Forward·저장 차단·모션 감소·미지원 API·JS 비활성 탐색을 확인했다.
- 320·390·760·1440px의 밝은/어두운 테마에서 가로 넘침이 없고 다음 이야기 링크의 높이가 44px 이상이었다. Chrome·WebKit 스크린샷을 각 8개 생성하고 대표 모바일 밝은 화면과 데스크톱 어두운 화면을 시각 점검했다.
- 기존 Academy 행 명확성 검사: Chrome에서 5/5 그룹 통과. 한 행의 단일 이름 링크·키보드 대상·읽음 취소·레이아웃·JS 비활성 링크를 확인했다.
- 기존 Academy 복귀 검사: Chrome·WebKit에서 각각 상호작용 10/10 그룹 통과. 개발 모드의 마지막 no-JS 복귀 한 항목은 `/academy` 정적 폴백을 기대하지만 Next 개발 SSR은 필터를 포함한 `/academy?q=node`를 반환해 각각 총 10/11로 종료됐다. 기존 검사 코드는 바꾸지 않았다. 동일 항목은 변경 전 프로덕션 3000번에서 통과했다. 최종 프로덕션 빌드 이후 루트 작업에서 다시 확인한다.

실행 명령:

```sh
npm test
npm run typecheck
TEST_BASE_URL=http://127.0.0.1:3001 TEST_SCREENSHOT_DIR=test-results/academy-motion/chrome node scripts/verify-academy-motion.mjs
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers TEST_BROWSER_ENGINE=webkit TEST_BASE_URL=http://127.0.0.1:3001 TEST_SCREENSHOT_DIR=test-results/academy-motion/webkit node scripts/verify-academy-motion.mjs
TEST_BASE_URL=http://127.0.0.1:3001 TEST_SCREENSHOT_DIR=test-results/academy-motion/chrome-return node scripts/verify-academy-return.mjs
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers TEST_BROWSER_ENGINE=webkit TEST_BASE_URL=http://127.0.0.1:3001 TEST_SCREENSHOT_DIR=test-results/academy-motion/webkit-return node scripts/verify-academy-return.mjs
TEST_BASE_URL=http://127.0.0.1:3001 TEST_SCREENSHOT_DIR=test-results/academy-motion/chrome-row node scripts/verify-academy-row-clarity.mjs
```

스크린샷과 기계 판독 결과는 `test-results/academy-motion/chrome/`, `webkit/`에 있다. 각 `results.json`의 `transitionSamples`에 실제 번호·제목의 양방향 애니메이션 그룹과 시간이 기록된다. 대표 화면은 `academy-next-390-light.png`, `academy-next-320-dark.png`, `academy-next-1440-dark.png`다. `test-results/`는 기존 Git 제외 경로다.

이 구현 작업은 테스트용 개발 서버 3001번만 실행했다. 프로덕션 빌드·서비스 재시작·공개 도메인·배포·통합 커밋은 루트 작업에서 별도 검증한다.

## 독립 리뷰 후 하이드레이션 포커스 보완

독립 리뷰에서 느린 네트워크로 JS가 늦게 도착할 때 이미 선택한 서버 검색 입력이 교체되는 P2 회귀를 확인했다. `/academy`의 JS 응답을 보류하고 서버의 검색 입력만 클릭한 뒤 JS를 풀어 주는 브라우저 검사를 먼저 추가했다. 수정 전 개발 3001번에서는 원래 입력과 현재 입력이 달라 `sameNode=false`로 실패했다(RED).

원인은 서버 스냅샷의 `false`가 클라이언트의 `true`로 바뀔 때 `AcademyCurriculum`과 `Suspense > AcademyClientLibrary > AcademyCurriculum` 사이에서 부모 컴포넌트 종류가 바뀌는 것이었다. 첫 렌더의 모드를 `useState(clientRender)`에 고정하는 최소 변경으로 서버에서 시작한 목록 트리를 계속 유지했다. 이후 SPA에서 새로 마운트하는 목록은 기존 목적지 매개변수 경로를 사용한다. 검색 입력을 다시 강제로 포커스하는 코드는 추가하지 않았다.

수정 후 동일 검사에서 Chrome 155와 WebKit 27.2 모두 원래 입력 노드·포커스를 유지했고 단일 8개 링크를 확인했다(GREEN). 새 검사는 포커스만 다루며, 하이드레이션 이전에 입력한 텍스트가 초기화되는 기존 동작을 이번 변경의 결함으로 취급하거나 확장하지 않았다. 수정 후 단위 테스트 82/82와 타입 검사도 재확인했다. 새 포커스 검사의 개별 결과는 `test-results/academy-motion/chrome-focus/`, `webkit-focus/`에 있다.

이 수정 후 전체 모션·흐름 검사를 다시 실행해 Chrome·WebKit 각각 9/9 통과, 각 12개의 양방향 전환 표본, 기록된 페이지 오류 0개를 확인했다. 필터·원래 행 복귀·Back/Forward를 포함한다. 기존 Chrome 목록 복귀 검사도 다시 실행해 상호작용 10/10을 재확인했으며, 개발 모드 no-JS 정적 폴백 기대값 차이 1개는 앞서 기록한 내용과 동일했다.

## 최종 프로덕션·공개 주소 검증

위 개발 단계 기록 이후 독립 리뷰가 수정된 검색 입력 노드 보존을 별도 브라우저로 재현하고 P2 해결을 승인했다. 최종 코드에서 `npm test` 82/82, `npm run typecheck`, `SITE_URL=https://osey.app npm run build`가 통과했다. 빌드한 41개 페이지를 기존 3000번 운영 서비스에 반영했다. 도메인과 서비스 구성은 [도메인 연결 기록](25-osey-domain.md)에 있다.

| 최종 프로덕션 검사 | 결과 |
| --- | --- |
| Chrome 새 Academy 모션 | 9/9 그룹, 종료 0, 페이지 오류 0. 실제 양방향 전환 표본 12개 |
| WebKit 새 Academy 모션 | 기능 9/9, 양방향 표본 12개. 아래 기존 진단 4개로 오류 가드 실패, 종료 1 |
| Chrome 기존 Academy 복귀 | 11/11, 종료 0. 개발 모드에서 달랐던 no-JS 정적 폴백 항목도 통과 |
| Chrome 기존 Academy 행·홈 최근 학습 | 각각 5/5, 8/8, 종료 0 |
| WebKit 기존 Academy 복귀 | 최초·변경 없는 재실행 모두 기능 11/11. 기존 진단 각각 2개·1개로 오류 가드 실패, 종료 1 |
| 공개 `osey.app` 배포 검사 | 6/6, 종료 0. 주요 경로·검색 SSR·모든 public 자산 바이트·보안 헤더·404·robots |
| 공개 `osey.app` 공유·사진 검사 | 7/7, 종료 0. 승인 JPEG·새 도메인의 OG 주소·모바일/PC 이미지 디코딩·실패 복구·홈 인물 사진 1회/contain |

WebKit 프로덕션 결과를 전체 성공으로 표기하지 않았다. 기록된 오류는 문서 교체 중 `_rsc` 미리 읽기 요청의 `due to access control checks`이며, 이전 작업에서 유지한 [WebKit 진단](19-webkit-mobile-validation.md#남겨-둔-webkit-진단)과 같은 형태다. 이전 독립 최소 재현과의 원인 연결은 추론이며, 이번 작업에서 엔진 원인을 새로 증명했다고 주장하지 않는다. 오류를 필터링하거나 CORS·prefetch·의존성 내부를 변경하지 않았다. 실제 iPhone Safari 확인은 별도 항목으로 남는다.

원본 모션 보고서·테마별 화면·공개 사진 검사·기존 회귀 결과 사본은 `screenshots/academy-motion-domain/`에 보관했다. [최종 검증 집계](../screenshots/academy-motion-domain/verification-summary.json)는 실패 가드를 포함한 종료 상태를 기록한다. 공개 주소에서 390px·1440px 화면을 별도로 촬영했으며 이 촬영 흐름에서는 페이지 오류가 0개였다. [모바일 동작 영상](../screenshots/academy-motion-domain/public/mobile-motion-preview.mp4)은 실제 브라우저 녹화이며 200ms 동작을 느리게 편집하지 않았다.

최종 검사 재실행:

```sh
TEST_SCREENSHOT_DIR=test-results/academy-motion-final/chrome npm run test:academy-motion
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers TEST_BROWSER_ENGINE=webkit TEST_SCREENSHOT_DIR=test-results/academy-motion-final/webkit npm run test:academy-motion
TEST_BASE_URL=https://osey.app TEST_REPORT_DIR=test-results/osey-domain npm run test:deployment
TEST_BASE_URL=https://osey.app TEST_SITE_URL=https://osey.app TEST_SCREENSHOT_DIR=test-results/osey-share npm run test:share-preview
```

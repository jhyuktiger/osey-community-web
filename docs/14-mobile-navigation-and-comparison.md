# 모바일 탐색·복귀·노드 비교 개선 — 2026-10-15

개발 브랜치 `feat/odyssey-osey-community-mvp`, 기준 커밋 `ba8674c`. 사용자가 승인한 UI/UX 추천 1~3번을 구현했다. 4~5번의 전체 글자 크기/메뉴 명칭 변경과 홈 재방문 바로가기·용어 도움말은 이번 범위에 넣지 않았다.

## 구현한 동작

| 개선 | 동작 | 보존한 기준 |
|---|---|---|
| 모바일 자료실 필터 | 900px 이하에서는 필터를 기본 접고 선택 수를 표시, 검색·현재 조건·결과를 먼저 보여줌. 펼친 필터에서 ‘결과 N개 보기’로 닫고 결과 수로 포커스 이동 | 데스크톱 좌측 필터, 단계·주제·저장·최근·정렬·검색·목록/카드·실제 건수 복구 |
| 읽던 자료실 복귀 | 가이드 상·하단 링크가 허용된 검색 조건으로 복귀. 선택했던 행의 화면 위치를 복원하며 모바일 필터 펼침 여부가 달라져도 행 위치를 기준으로 계산 | 직접 진입의 전체 자료실 기본 링크, 브라우저 뒤/앞, 기존 상세 정적 생성·목차·출처·공유·북마크 |
| 모바일 노드 비교 | 760px 이하 카드 축소와 비교 위치 바로가기, 실제 값이 다른 행 우선 표시, 전체 9항목 전환, 항목명·노드명 고정 스크롤 표 | 노드 4종·전체/해제/선택·URL/이력·9개 원문 조건과 수치·서비스 연결 대기 |

모바일 기본 두 노드에서는 가격·발행 수량·구독 기간 3개가 다르고 나머지 6항목은 같다. ‘전체 9항목 보기’로 공통 조건도 표시한다. 네 종류를 고르면 실제 차이 6개·공통 3개로 계산된다. 한 종류만 선택했을 때는 차이 모드를 적용하지 않는다. 데스크톱과 JavaScript 없는 최초 HTML은 전체 9행을 유지한다.

## 실측 변화

같은 390px Chrome 화면과 데이터 기준이다. 개선 전 값은 점검 문서의 `ba8674c` 측정, 개선 후 값은 공개 미리보기에서 확인한 반올림 값이다. 사용자 과제 시간·전환율을 측정한 수치는 아니다.

| 항목 | 개선 전 | 개선 후 |
|---|---:|---:|
| 기본 자료실 필터 영역 높이 | 약 528px | 67px |
| 자료실 첫 가이드 시작 위치 | 약 1235px | 775px |
| 노드 선택 카드 그리드 높이 | 약 763px | 414px |
| 기본 두 노드 비교표 너비 / 보이는 영역 | 550 / 354px | 354 / 354px |
| 필터 목록 → 상세 → 자료실 | 3개 → 전체 19개 | 같은 3개·조건·행 위치 유지 |

공개 주소에서 홈·필터 선택/닫기·상세 복귀·노드 차이/전체 보기의 실제 동작도 확인했다. `test-results/mobile-ux-public/results.json`에 측정·실행 결과를 분리했다.

## 복귀 정보와 접근성

- `from`은 정확한 내부 `/guides` 경로만 허용하고 검색어 160자, 공개된 단계·주제, 정렬·최근·저장·보기 방식만 정규화한다. 외부 URL·다른 경로·다중 인코딩 경로·비정상 좌표는 허용하지 않는다.
- 위치는 탭의 `sessionStorage` 키 `odyssey-osey-guide-list-position-v1`에 공개 가이드 ID·허용된 내부 목록 주소·제한된 좌표만 저장한다. 저장소가 차단되면 같은 탭 메모리를 사용한다. 직접 방문·다른 글의 방문에는 복귀 위치를 강제로 적용하지 않는다.
- 결과 링크는 검색어마다 바뀌는 복귀 URL이 불필요하게 prefetch되지 않도록 해당 링크의 prefetch만 끈다. 기존 통합 검색 링크 동작은 보존한다.
- 접힌 필터 내부는 키보드 순서에서 제외된다. 화면 크기가 바뀌어 포커스된 모바일 컨트롤이 감춰질 때는 보이는 위치로 이동한다. 저장 필터의 마지막 항목을 해제하면 보이는 필터 버튼 또는 데스크톱 저장 버튼으로 포커스가 돌아간다.
- 모션 감소 설정을 유지한다. 자료실 위치 복원과 비교 위치 이동은 즉시 실행한다. 새 애니메이션 라이브러리는 없다.
- JavaScript가 없으면 필터 내용과 가이드 복귀 기본 링크, 노드 전체 조건을 숨기지 않는다. 실제 필터 선택은 기존처럼 클라이언트 기능이다.

## 변경 파일

- `src/components/guide-filters-panel.tsx`, `guide-filters-panel.module.css`: 모바일 필터 공개/접기와 반응형 포커스.
- `src/components/guide-library.tsx`, `library.css`: 필터 통합, 선택 수, 복귀 링크/행 식별자, 결과 이동 포커스.
- `src/lib/guide-return.ts`, `guide-result-link.tsx`, `guide-return-link.tsx`, `guide-list-restore.tsx`, `src/app/guides/[id]/page.tsx`: 허용 URL/좌표 정규화, 복귀와 위치 복원.
- `src/components/nodes-panel.tsx`, `participation.css`의 노드 전용 규칙: 축소 카드, 실제 차이/전체 표, 고정 행·열, 비교 진입.
- `tests/guide-return.test.ts`, 새 브라우저 검증 세 파일, `package.json`: 검증 명령.
- `scripts/verify-guide-bookmarks.mjs`, `verify-refero.mjs`: 상세 링크에 복귀 쿼리가 붙어도 동일한 가이드 이동을 검증하도록 선택자/도착 경로 검사를 갱신.
- `DESIGN-IS-2026-10-15/`: 이번 실행의 근거가 된 직전 읽기 전용 점검 문서. 해당 보고서의 측정값은 개선 전 `ba8674c` 기준이다.

기존 OSEY 사진·로고·PDF·표지, 노드/가이드/FAQ/Academy 데이터는 수정하지 않았다. 스테이킹 스타일·공식 연결 값·DEMO 금융 상태·개인정보 수집 방식도 이번 범위에 변경하지 않았다.

## 실행과 검증 명령

```sh
npm test
npm run typecheck
npm run build
npm start
# 위 서버가 실행 중일 때
npm run test:mobile-ux
```

기존 `test:e2e`, `test:lucian`, `test:refero`, `test:enhancements`, `test:review`, `test:learning`은 회귀 점검에 사용한다. 기존 화면 기록을 덮어쓰지 않도록 회귀 검사 출력은 `test-results/mobile-ux-regression/`으로 분리한다.

새 결과·화면 폴더:

- `screenshots/mobile-guide-filters/`: 모바일 접힘/펼침, 라이트/다크, 데스크톱.
- `screenshots/guide-return/`: 390·1440px 목록 복귀와 위치 복원.
- `screenshots/mobile-node-comparison/`: 320·390·768·1440px 노드 비교, 카드와 비교표 확대 화면.

Chrome 기반 모바일 화면 크기 검증이다. 실제 iPhone·Safari·VoiceOver의 터치/음성 탐색, 실제 계정과 거래는 검증한 것으로 주장하지 않는다.

## 최종 검증 결과

| 검증 | 결과 |
|---|---|
| `npm test` | 51/51 통과, 새 복귀 URL·좌표 검증 5개 포함 |
| `npm run typecheck` / `npm run build` | 통과, 상세 페이지 정적 생성 유지 |
| 모바일 필터 브라우저 검사 | 8/8 통과 |
| 자료실 복귀 브라우저 검사 | 6/6 통과 |
| 모바일 노드 비교 브라우저 검사 | 11/11 통과 |
| 기존 주요 기능 `test:e2e` | 10/10 통과 |
| 기존 북마크·자료 확대·검색 복구 `test:lucian` | 23/23 통과 |
| 기존 목차·FAQ·복사·PDF·해시 `test:refero` | 8/8 통과 |
| 기존 검색·진행·선택 모션 `test:enhancements` | 7/7 통과 |
| 기존 저장·모바일 메뉴·홈 여정 `test:review` | 16/16 통과 |
| 기존 홈 검색·Academy 이어 읽기 `test:learning` | 22/22 통과 |
| 공개 HTTPS 주소의 홈·자료실·노드 기능 점검 | 3개 경로 통과 |
| `git diff --check`, 승인 자산·콘텐츠 비교 | 통과, 원본 변경 없음 |

새 브라우저 시나리오 25개와 기존 86개, 합계 111개 시나리오 그룹을 확인했다. 공개 주소의 별도 세 화면 점검은 이 수에 합산하지 않았다. 새 필터의 6개, 노드의 8개 화면/테마 axe 검사에서 위반이 없었고 새 기능 런타임 오류는 0건이었다.

검증 중 발견한 두 사항을 해결했다. 독립 리뷰가 재현한 노드 모바일 전용 컨트롤의 화면 크기 변경 시 포커스 소실은 안정적인 비교 제목으로 복원하고 레이아웃 확정 후 가시성을 확보하도록 수정했다. 기존 복사 회귀 검사의 상세 링크 정확 일치 선택자는 새 복귀 쿼리를 허용하되 같은 가이드 도착을 확인하도록 갱신했다. 테마 전환 중 대비 검사는 전환이 끝난 프레임을 기다려 판정하며 제품 색상은 변경하지 않았다.

처음 실패를 확인한 진단 기록은 Git 제외 경로 `test-results/mobile-ux-red/`에 보존했다. 최종 세 기능의 `screenshots/*/results.json`에는 통과 결과만 남겼다. Node 테스트 하네스의 기존 실험 API 경고 외에 빌드·타입 오류는 없었다.

## 화면 바로 보기

- 자료실: [모바일 접힘](../screenshots/mobile-guide-filters/guide-filters-light-390.png), [모바일 펼침](../screenshots/mobile-guide-filters/guide-filters-light-390-expanded.png), [다크](../screenshots/mobile-guide-filters/guide-filters-dark-390.png), [데스크톱](../screenshots/mobile-guide-filters/guide-filters-light-1440.png).
- 목록 복귀: [390px](../screenshots/guide-return/guide-return-390-restored.png), [필터 펼침 후 복귀](../screenshots/guide-return/guide-return-390-layout-restored.png), [1440px](../screenshots/guide-return/guide-return-1440-layout-restored.png).
- 노드: [모바일 카드](../screenshots/mobile-node-comparison/selection-390-light.png), [두 노드 비교](../screenshots/mobile-node-comparison/comparison-390-light.png), [320px](../screenshots/mobile-node-comparison/comparison-320-light.png), [데스크톱](../screenshots/mobile-node-comparison/nodes-1440-light.png).

외부 공유 주소는 기존 `https://worlds-whose-dash-amy.trycloudflare.com`을 유지한다. 임시 터널·Mac·서버가 실행 중일 때 이용할 수 있으며 도메인 구입이나 영구 배포를 진행한 것은 아니다.

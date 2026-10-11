# 커뮤니티 이용 편의 개선 구현 보고서

작성일: 2026.10.12 · 최종 빌드·Chrome 검증 기준

이번 개선은 기존 ODYSSEY × OSEY 화면에 통합 검색, Academy 읽기 진행, 선택 배경 이동을 추가했다. 궁금한 내용으로 바로 이동하고, 읽은 내용을 기기에서 이어 확인하며, 현재 선택을 쉽게 구분하게 하는 범위다. 추가 Refero 후보 5개는 `docs/08-refero-recommendations.md`의 제안으로 남아 있으며 이번 구현 범위와 구분한다.

아래 동작은 실제 소스와 로컬 실행 결과를 기준으로 정리했다. Refero 추가 제안은 이번 변경에 적용하지 않았다.

## 통합 검색

헤더 검색 버튼 또는 **⌘ / Ctrl + K**로 검색 창을 연다. 빈 검색어에서는 처음 방문한 이용자를 위한 주요 페이지를 보여주고, 입력하면 종류별 결과를 제공한다.

| 대상 | 개수 | 검색 내용과 이동 위치 |
|---|---:|---|
| 주요 페이지 | 6 | 시작·프로젝트·Academy·노드·스테이킹·지원 안내 → 해당 페이지 |
| 가이드 | 19 | 제목·설명·도입부·태그·본문·목록·표 내용 → `/guides/[id]` |
| Academy | 8 | 제목·부제·주제·핵심 내용·요약 → `/academy/[id]` |
| FAQ | 20 | 질문·답변·분류 → `/support#faq-[번호]` |
| 합계 | **53** | 기존 공개 안내 콘텐츠의 로컬 검색 |

검색은 기존 한국어·영어 별칭과 정규화를 재사용한다. 예를 들어 `node`와 `노드`, `staking`과 `스테이킹`을 같은 개념으로 찾고 여러 단어는 모두 포함하는 결과를 선택한다. 최대 입력은 160자, 결과는 최대 24개다. 제목 일치도를 우선해 후보를 정렬한 뒤 페이지·가이드·Academy·FAQ로 묶어 보여준다. 검색 대상은 이용자에게 표시되는 콘텐츠이며 JSON 필드 이름이나 숨은 메타데이터를 본문처럼 검색하지 않는다.

네이티브 `dialog`를 사용하고, 열 때 입력란에 초점을 둔다. **↑ / ↓**는 결과 선택을 순환하고 **Enter**는 선택한 결과로 이동한다. **Esc**, 닫기 버튼, 바깥 영역 클릭으로 닫을 수 있으며 단축키를 다시 눌러 닫을 수도 있다. 한국어 입력 조합 중에는 방향키·Enter 검색 탐색을 실행하지 않는다. 활성 결과와 결과 수는 ARIA 속성과 상태 문구로 전달한다. 모바일 메뉴가 열려 있으면 검색을 열 때 메뉴를 닫는다.

FAQ 링크는 필터 적용 여부와 무관한 원본 질문 번호를 유지한다. 도착하면 FAQ 검색어·카테고리를 초기화하고 해당 `details` 답변을 펼친 다음 즉시 그 위치로 이동한다. 지원 페이지 안에서 다시 검색한 경우에도 별도 이벤트로 답변을 연다. 해시 변경과 뒤로·앞으로 이동도 같은 처리를 사용한다.

주요 소스: `src/lib/global-search.ts`, `src/lib/search.ts`, `src/components/global-search.tsx`, `src/components/global-search.css`, `src/components/header.tsx`, `src/components/faq-panel.tsx`.

## Academy 읽기 진행

기존 저장 키 **`odyssey-osey-reading-progress-v1`**을 유지했다. 기존에 저장한 유효한 읽음 표시는 새 키로 옮기거나 초기화하지 않고 이어 사용한다. ID `01`–`08`만 인정하고 중복·알 수 없는 값·잘못된 JSON을 정리해 진행 수가 실제 8편을 넘지 않게 한다.

상세 화면의 “읽음으로 표시 / 학습 내용 읽음” 버튼으로 표시를 추가하거나 취소한다. 목록은 전체 8편 기준의 읽음 수와 가는 진행 바, 각 편의 읽음 배지를 보여준다. 주제 필터나 검색으로 일부 편만 보여도 전체 진행 수는 유지된다. 버튼은 `aria-pressed`, 진행 바는 `progressbar`, 개수는 라이브 상태 문구로 현재 상태를 전달한다.

목록과 상세 화면은 공통 저장소를 구독한다. 같은 탭의 페이지 이동과 다른 탭의 `storage` 변경에 따라 상태를 갱신하며, 변경 직전 최신 저장값을 다시 읽는다. 저장 공간을 사용할 수 없으면 현재 실행 중인 메모리에서 체크를 유지하고 저장 불가 안내를 표시한다. 이 경우 새로고침 뒤의 복원을 보장하지 않는다.

**읽음 표시는 학습 요약을 읽었다고 이용자가 직접 체크한 로컬 상태다. 영상 시청 인증·수료 인증·계정 활동 기록이 아니다.** UI에도 “학습 체크는 이 기기에만 저장됩니다. 영상 시청 인증과는 별개입니다.”라고 표시한다. 현재 8편의 승인된 공개 YouTube URL은 없으며, 기존 영상 준비 중 상태와 텍스트 요약을 유지한다.

진행 바는 180ms의 짧은 크기 전환, 읽음 배지는 180ms의 작은 등장 효과를 사용한다. 모션 감소 설정에서는 전환과 배지 애니메이션을 제거한다.

주요 소스: `src/lib/reading-progress.ts`, `src/components/use-reading-progress.ts`, `src/components/lesson-progress.tsx`, `src/components/academy-library.tsx`, `src/components/academy-progress.css`.

## 선택 배경 이동

공통 `SelectionHighlight`를 Academy 주제와 스테이킹 기간 선택에 연결했다. 선택된 요소의 실제 위치·크기를 측정해 배경만 **180ms**로 이동한다. 화면 폭이나 글자 크기 변화로 버튼·라벨 크기가 달라지면 `ResizeObserver`가 위치를 다시 맞춘다.

Academy의 `전체`·`프로젝트`·`ODS·참여`·`사업 구상` 버튼은 기존 `aria-pressed` 상태와 필터 동작을 유지한다. 스테이킹의 자유형·30·90·180·360일은 기존 라디오 입력, 기간 설명, URL의 `period` 상태와 뒤로·앞으로 복원을 유지한다. 배경 요소는 `aria-hidden`이며 클릭을 가로채지 않는다. 측정 전에는 기존 선택 스타일을 표시하고, 측정된 이후 이동 배경을 사용한다.

**`prefers-reduced-motion: reduce`에서는 배경 이동 전환을 제거하고 즉시 선택 상태를 표시한다.** 본문·인물 이미지·페이지 전체를 움직이는 효과는 추가하지 않는다.

주요 소스: `src/components/selection-highlight.tsx`, `src/components/selection-highlight.css`, `src/components/academy-library.tsx`, `src/components/staking-panel.tsx`.

## 기존 승인 범위 보존

아이보리·블루·네이비, 기존 타이포그래피·메인 구성·브랜드 로고와 승인된 OSEY 이미지를 유지하는 범위의 개선이다. 현재 홈 이미지 컴포넌트는 승인된 `/brand/osey-white-shirt-front.webp`와 기존 브랜드 이미지 대체 경로를 계속 사용한다. 최종 시각 비교는 아래 검증 항목에 남겼다.

거래·계정 연동 상태도 기존 안내 범위를 유지한다. 통합 검색 결과는 내부 읽기 페이지로 이동하고, 기간 선택은 자료상 조건을 보여주는 기능이다. 지갑 연결·예치·출금·구매 실행이나 예상 수익 계산을 추가하지 않았다. DEMO 대시보드는 실제 계정·자산 미연결 상태와 잔액·보상 `--` 표기를 유지한다. V5 원문 출처, 현재 운영 조건의 별도 확인 안내, 상담 접수와 공개 영상 연결의 준비 중 상태도 유지한다.

## 최종 검증 결과

| 항목 | 결과 |
|---|---|
| `npm test` — 검색 별칭·제목 우선순위·FAQ 링크·저장 키 및 읽음 정규화 포함 | **PASS — 11개** |
| `npm run typecheck` | **PASS** |
| `npm run build` | **PASS — 39개 정적 페이지 생성** |
| `npm run test:enhancements` | **PASS — 7개 검증 그룹**, 런타임 오류 0건 |
| `npm run test:e2e` | **PASS — 기존 기능 10개 검증 그룹**, 런타임 오류 0건 |
| 단축키·↑↓·Enter·Esc·Tab/Shift+Tab·검색 초기화 | **PASS** — 포커스 순환·복원과 실제 결과 이동. 한국어 조합 상태의 합성 키 이벤트가 이동을 실행하지 않음도 확인 |
| FAQ 직접 이동·같은 지원 페이지의 필터 적용 상태에서 이동 | **PASS** — 답변 열기·검색 초기화·summary 포커스와 다음 Tab으로 관련 글 이동 |
| 기존 읽음 복원·토글 취소·목록/상세·다른 탭 동기화·저장 실패 | **PASS** — 실제 storage 이벤트, 손상된 JSON, QuotaExceededError와 SecurityError 검증 |
| Academy·스테이킹 배경, 좁은 화면·리사이즈·키보드·뒤로 이동 | **PASS** — 320·390·768·1190·1440px, 실제 선택 요소와 배경 위치·크기 오차 1px 미만 |
| 모션 감소 설정 | **PASS** — 선택 배경·진행 바 전환 0s, 읽음 배지 애니메이션 제거 |
| WCAG A/AA 자동 검사 | **위반 0건** — 검색·Academy·스테이킹을 데스크톱·모바일 및 라이트·다크에서 검사. 주요 4페이지 회귀 검사 포함 총 16개 결과 파일 |
| 승인 메인 UI·인물 이미지·기존 기능 | **PASS** — 실제 캡처 시각 확인, OSEY 한 번·contain 유지, 모바일 시작·검색이 사진보다 먼저 표시됨 |

검증은 Google Chrome의 모바일 화면 크기 에뮬레이션을 사용했다. 실제 휴대폰과 Safari 검사는 아직 수행하지 않았다. 자동 접근성 검사는 스크린리더 실기 검사를 대체하지 않는다.

증빙은 `screenshots/community-enhancements/verification-results.json`과 `regression/verification-results.json`, 같은 폴더의 접근성 JSON 16개 및 PNG 23개다. Academy 캡처의 3/8편은 독립된 검증 브라우저에 넣은 읽음 기록이며 이용자의 미리보기 탭 저장값을 바꾸지 않았다.

대표 캡처: `search-desktop.png`, `search-mobile.png`, `academy-desktop-preview.png`, `academy-mobile-preview.png`, `staking-selection-desktop.png`, `staking-selection-mobile.png`, `home-desktop-preview.png`, `home-mobile-preview.png`.

실행 중인 미리보기는 `http://127.0.0.1:3000/`이다. 다시 실행하려면 `npm run build` 후 `npm start`를 사용한다. 검증 명령은 README에 정리했다.

## 변경 파일과 개발 브랜치

- 검색: `src/lib/global-search.ts`, `src/components/global-search.tsx`, `global-search.css`, `header.tsx`, `faq-panel.tsx`.
- 읽음 진행: `src/lib/reading-progress.ts`, `src/components/use-reading-progress.ts`, `lesson-progress.tsx`, `academy-library.tsx`, `academy-progress.css`.
- 선택 배경: `src/components/selection-highlight.tsx`, `selection-highlight.css`, `staking-panel.tsx`, `academy-library.tsx`.
- 검증: `tests/global-search.test.ts`, `tests/reading-progress.test.ts`, `scripts/verify-enhancements.mjs`, `scripts/verify-browser.mjs`, `package.json`, `screenshots/community-enhancements/`.
- 문서: `README.md`, 이 보고서, `docs/08-refero-recommendations.md`. `AGENTS.md`는 Next.js가 생성한 로컬 개발 지침이며 앱 동작을 변경하지 않는다.

기존 개발 브랜치 `feat/odyssey-osey-community-mvp`에서 작업했다. 원본 콘텐츠·이미지 자산·의존성 버전은 변경하지 않았다. 커밋 메시지는 `feat: add global search, academy progress and selection motion`이며 정확한 ID는 이 문서를 포함한 개발 커밋에서 확인할 수 있다.

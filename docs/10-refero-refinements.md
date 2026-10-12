# 가이드·지원 화면 읽기와 피드백 개선 보고서

작성일: 2026.10.12 · 최종 빌드와 Chrome 통합 검증 기준

이번 개선은 [Refero 조사와 적용 제안](08-refero-recommendations.md)을 바탕으로 기존 ODYSSEY × OSEY의 가이드 읽기 구조, FAQ·복사 피드백, 제공 PDF의 미리보기를 보강했다. 기존 아이보리·블루·네이비, 한국어 폰트와 메인 화면, 승인된 OSEY 사진을 유지하는 범위다. Refero에서 관찰한 스타일과 Odyssey에 적용한 동작을 구분하며, 다른 브랜드의 원본 모션을 그대로 재현했다고 주장하지 않는다.

## 이번 목표 3개

| 목표 | 적용 위치 | 이용자가 할 수 있는 일 |
|---|---|---|
| 긴 가이드의 읽기 구조 정돈 | `/guides/[id]` | 확인할 항목을 먼저 읽고 본문·출처·관련 가이드로 바로 이동 |
| FAQ와 복사 동작의 피드백 보강 | `/support`, 가이드 공유 | 답변을 바로 펼치고 복사 중·완료·실패를 구분 |
| 승인된 자료의 원본 미리보기 | `/support` 자료 영역 | PDF 표지와 제목·종류·쪽수·출처를 보고 원문 열기 |

기존 19개 가이드의 본문·목록·표·출처·관련 링크, 20개 FAQ의 질문·답변·분류, 검색·필터·깊은 링크, 자료 원문 링크를 유지했다. 통합 검색, Academy 읽음 진행과 선택 배경, 노드 비교와 스테이킹 기간 선택, 모바일 메뉴·키보드 포커스·라이트/다크 테마도 보존 대상이다. 금융 조건의 문구와 수치를 새로 만들거나 실제 거래·문의 접수 기능을 추가하지 않았다.

## 가이드 읽기 구조

본문 앞의 **이 가이드에서 확인할 내용** 목차는 각 섹션 제목을 그대로 사용한다. 기존 `#section-1`, `#section-2` 등의 ID를 유지하고, `#guide-source`의 출처와 `#guide-related`의 이어서 읽기도 연결한다.

목차는 서버에서 렌더링하는 일반 앵커 링크다. 모바일에서는 한 열로 모두 펼쳐져 있으며, 스크립트가 없어도 hash로 이동할 수 있다. 이동 대상은 `tabIndex=-1`과 제목을 가리키는 접근성 이름을 갖는다. 고정 목차나 실시간 현재 섹션 추적 상태는 추가하지 않았다.

읽기 폭은 최대 `48rem`, 본문·목록 행간은 `1.95`로 정돈했다. 섹션 사이에는 여백과 가는 구분선을 두고, 출처 제목을 별도 `h2`로 명확히 했다. 표는 기존 캡션·행·열을 모두 표시하며 `.guide-table-scroll`의 키보드 접근과 내부 가로 스크롤을 유지한다. 본문은 처음부터 드러나 있으며 스크롤 등장 효과로 문단을 숨기지 않는다.

## FAQ와 복사 피드백

FAQ는 기존 네이티브 `details`/`summary` 동작을 유지한다. 열면 답변을 즉시 읽을 수 있고, Chevron 방향과 질문 색만 `180ms`로 전환한다. 긴 답변을 높이 애니메이션으로 천천히 드러내는 동작은 없다. 기존 질문 검색·분류·0결과 안내·관련 가이드·FAQ 직접 이동도 유지한다.

공유와 문의 준비 문구는 공용 복사 상태를 사용한다.

- 요청 중에는 복사 버튼을 비활성화하고 “복사 중…”을 표시한다.
- 실제 Clipboard Promise가 성공한 뒤에만 체크 아이콘과 “복사 완료”를 표시한다.
- 실패하면 공유 주소의 읽기 전용 입력 또는 문의 준비 문구의 읽기 전용 textarea로 수동 복사를 안내한다.
- 문의 주제 변경이나 페이지 이탈 뒤에 늦게 도착한 완료 상태는 새 화면의 성공 피드백으로 사용하지 않는다.
- 상태 문구는 `role=status`, `aria-live=polite`로 알린다. 문의 내용은 서버에 보내지 않는다.

색·테두리와 작은 아이콘 상태 피드백은 `180ms`, 목차 링크 색은 `160ms`다. 모션 감소 설정에서는 새 전환을 제거하고 상태와 내용은 그대로 제공한다.

## 제공된 PDF의 표지 미리보기

지원 화면에 기존 PDF 두 개의 첫 페이지를 그대로 축소한 WebP를 연결했다. 제목·PDF 쪽수·“제공된 원문” 상태·출처와 원문 열기를 함께 표시한다. 원문 PDF 링크는 새 탭에서 열리며 `noopener noreferrer`를 유지한다.

| 표지 자산 | 웹 경로 | 픽셀 크기 | 연결 원문 |
|---|---|---:|---|
| `public/previews/odyssey-v5-cover.webp` | `/previews/odyssey-v5-cover.webp` | 960 × 540 | `/sources/odyssey-v5.pdf` |
| `public/previews/account-guide-cover.webp` | `/previews/account-guide-cover.webp` | 680 × 880 | `/sources/account-guide.pdf` |

표지는 원본 첫 페이지 비율을 보존하고 `object-fit: contain`으로 표시한다. Next Image의 `unoptimized` 옵션으로 파생 자산을 그대로 연결하며 지연 로딩을 사용한다. 새 그림·인물·영상 썸네일을 생성하거나 PDF 내용을 합성·크롭하지 않는다. 표지 안의 목표와 수치는 원문 이미지의 일부이며 현재 성과나 지급 보장으로 다시 작성한 문구가 아니다. 현재 서비스의 적용 조건을 운영 안내와 함께 확인하라는 기존 설명을 유지한다.

이미지가 실패해도 원문 제목·출처·링크를 사용할 수 있다. 이미지와 fallback은 비율 프레임 안의 절대 위치 자식으로 배치해 실패 전후 크기를 유지한다. 좁은 가로형 프레임에서는 문서 아이콘을 표시하며 오류 설명은 접근성 이름으로 제공한다. 일반 프레임에는 짧은 오류 문구도 표시한다.

추가로 승인된 공개 영상이나 영상 썸네일이 제공되지 않았으므로 이번 개선에서 `/academy`는 변경하지 않았다. 기존 대표 OSEY 이미지, 8편 읽기 요약·진행, 영상 공개 준비 중 안내를 유지하며 새 영상이나 썸네일을 만들어 공개 콘텐츠처럼 표시하지 않는다.

## 원본 PDF와 사진의 해시 보존

원본 PDF·승인 사진은 편집하거나 교체하지 않는 보존 대상이다. 다음 고정 SHA-256 기준과 바이트 단위 일치를 최종 통합 검사에서 확인했다.

| 보존 대상 | 기준 SHA-256 |
|---|---|
| `public/sources/odyssey-v5.pdf` | `066279b84102c8a54f03a60a18e3de86bd64a2cb8725f65a6a7c205847c9a7a2` |
| `public/sources/account-guide.pdf` | `d3343e65d364aeecb6a040961d888dfcfa5f9cebca9131af3f46fdc3a1c5f5c3` |
| `public/brand/osey-white-shirt-front.webp` | `3345932b488326c7de1fff535da43aaeb9a20d2ece54bc4d077bb99afa41a0eb` |

PDF 전체 쪽수·첫 페이지 크기와 파생 WebP 해시는 [미리보기 출처 기록](resource-preview-provenance.md), `src/data/resource-previews.json`에 남겼다. `scripts/generate-resource-previews.py`는 승인된 PDF 입력 해시와 원본 비율을 검사하고 첫 페이지만 파생 자산으로 저장하며, 렌더 전후 PDF 해시가 달라지면 실패한다. 통합 검사는 가이드·FAQ·Academy 콘텐츠와 홈 소스의 기존 해시도 비교한다.

## 주요 변경 파일

| 영역 | 파일 |
|---|---|
| 가이드 읽기 | `src/app/guides/[id]/page.tsx`, `src/components/guide-reading.css` |
| FAQ·복사 상태 | `src/lib/copy-feedback.ts`, `src/components/use-copy-feedback.ts`, `src/components/faq-panel.tsx`, `src/components/share-button.tsx`, `src/components/action-feedback.css` |
| 자료 미리보기 | `src/app/support/page.tsx`, `src/components/resource-previews.tsx`, `src/components/resource-preview-image.tsx`, `src/components/resource-previews.css`, `src/data/resources.ts`, `src/data/resource-previews.json` |
| 자산·생성 | WebP 표지 2개, `scripts/generate-resource-previews.py`, `docs/resource-preview-provenance.md` |
| 검증·기록 | `tests/copy-feedback.test.ts`, `scripts/verify-refero.mjs`, `package.json`의 `test:refero`, 이 보고서 |

## 최종 검증 결과

로컬 프로덕션 빌드에서 검사했다. 마지막 실패 프레임 보완 이후 신규 통합 검사 전체가 통과했다.

| 확인 항목 | 최종 결과 | 기록할 근거 |
|---|---|---|
| `npm test` | **PASS — 17개** | 기존 11개 + 복사 비동기 상태 6개 |
| `npm run typecheck` | **PASS** | 종료 코드 0 |
| `npm run build` | **PASS — 39개 정적 페이지** | 타입 검사·정적 생성 완료 |
| `npm run test:refero` | **PASS — 8개 검증 그룹** | 런타임 오류 0건 |
| 기존 기능 회귀 검사 | **PASS — `test:e2e` 10개 그룹** | 검색·필터·메뉴·Academy·비교·스테이킹·자료·테마·404 유지 |
| 원본 PDF·승인 사진·기존 콘텐츠 해시 | **PASS — 7개 원본 일치** | PDF 2개·사진·가이드/FAQ/Academy 데이터·홈 소스 |
| 19개 가이드 전문·표·목차 | **PASS** | 모든 본문·목록·표 셀·출처·관련 링크 확인 |
| 앵커 접근성 | **PASS** | 데스크톱/모바일 mouse·Enter·focus·뒤로 이동, JavaScript 비활성 모바일에서도 이동 |
| FAQ·복사 상태 | **PASS** | 즉시 답변·pending·성공·거절·재시도·주제 변경·이탈 후 늦은 완료, 통합 검색 FAQ 이동 유지 |
| 표지 로딩·오류 fallback | **PASS** | lazy·contain·자산 크기/비율·PDF 응답과 원문 연결, 이미지 요청 실패 전후 프레임 동일(1440·390·320px) |
| 화면 크기·모션 감소 | **PASS** | 320·390·768·1440px 가로 넘침 0, 표 내부 키보드 스크롤, 전환 0s |
| 라이트/다크 WCAG 자동 검사 | **위반 0건** | 신규 가이드·지원 8개 결과 + 기존 주요 페이지 4개 결과 파일 |
| 승인 사진과 실제 캡처 | **PASS** | 홈 인물 1회 표시, 원본 바이트 보존, 가이드·FAQ·복사·자료 화면 직접 확인 |

Clipboard 브라우저 검사는 독립된 검증 브라우저에서 `navigator.clipboard.writeText`를 Deferred Promise 모의로 대체한다. pending·resolve·reject와 늦은 완료를 제어하는 방식이며 **시스템 클립보드를 변경하지 않는다**. 이는 화면 상태와 비동기 처리 검증이고 실제 운영 브라우저의 Clipboard 권한 허용을 검사한 결과는 아니다.

증빙은 `screenshots/refero-refinements/verification-results.json`과 `regression/verification-results.json`이다. 같은 폴더에 접근성 JSON 12개와 PNG 21개를 저장했다. 실제 검사·캡처 시각은 각 결과 JSON의 `capturedAt`에 기록한다. 주요 캡처는 `guide-desktop-preview.png`, `guide-mobile-preview.png`, `faq-mobile.png`, `copy-mobile.png`, `resources-desktop.png`, `resources-mobile.png`이다.

모바일 검증은 Chrome 화면 크기 에뮬레이션 기준이다. 실제 휴대폰·Safari·스크린리더 실기 검사는 수행하지 않았다. 자동 접근성 결과는 실기 접근성 검사를 대체하지 않는다.

## 로컬 미리보기와 실행

[로컬 미리보기](http://127.0.0.1:3000/)에서 가이드와 지원 화면을 확인한다. Node.js 22.18 이상과 설치된 의존성을 사용한다.

```sh
cd "/Users/jktiger/Desktop/오디세이/웹사이트 프로젝트"
npm run dev
```

프로덕션 빌드 미리보기:

```sh
npm run build
npm start
```

단위·타입·빌드 검사:

```sh
npm test
npm run typecheck
npm run build
```

별도 터미널에서 프로덕션 서버가 실행 중이고 Google Chrome이 설치된 상태에서 브라우저 검사를 실행한다.

```sh
npm run test:refero
npm run test:e2e
npm run test:enhancements
```

기본 검사 주소는 `http://127.0.0.1:3000`이며 `TEST_BASE_URL`로 바꿀 수 있다. `TEST_SCREENSHOT_DIR`로 캡처 경로를 바꿀 수 있다. 기존 개발 브랜치 `feat/odyssey-osey-community-mvp`에서 작업했고 커밋 메시지는 `feat: refine guide reading, copy feedback and source previews`이다. 정확한 ID는 이 보고서를 포함한 커밋에서 확인할 수 있다.

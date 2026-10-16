# WebKit·모바일 터치 호환성 검증

후속 기록: [모션·WebKit 검사 안정화](27-motion-webkit-stability.md). 아래 결과와 실패 원문은 당시 기록으로 보존한다.

2026-10-15, 기준 `6384172`, 개발 브랜치 `feat/odyssey-osey-community-mvp`.

## 범위와 실제 수정

이전 Chrome 리뷰의 후속으로 Playwright WebKit 27.2와 모바일 터치 에뮬레이션을 추가했다. 실제 iPhone·출시된 Safari 앱·소프트웨어 키보드·VoiceOver를 실행한 결과는 아니다. 승인된 디자인·콘텐츠·사진·금융 기능 비활성화 상태는 유지했다.

제품 수정은 두 곳이다.

| 재현한 문제 | 원인과 수정 |
|---|---|
| WebKit에서 헤더 검색 버튼으로 연 검색창을 닫으면 포커스가 BODY로 빠짐 | 이 환경의 포인터 클릭은 버튼을 자동 포커스하지 않는다. 헤더 버튼 활성화 시 해당 버튼을 명시적으로 포커스한 뒤 dialog를 열어, 네이티브 복귀 대상을 확보했다. 홈 입력·단축키 진입·목적지 본문 포커스는 기존대로 유지 |
| 모션 감소 상태에서 테마 변경 직후 일부 글자색이 이전 테마로 남음 | 전역 `.01ms` transition이 원래 전환이 없던 자손에도 적용돼 WebKit에서 상속색이 6~9프레임에 걸쳐 전파됐다. 모션 감소 조건의 transition만 `0s`로 바꿨다. 기본 모션·색상 토큰·애니메이션 설정은 그대로다. 기존 대비 검사 기준과 대기 조건을 완화하지 않았다 |

첫 번째는 실제 활성 요소 추적으로, 두 번째는 프레임별 computed color와 페이지 내 `0s` 단일 변수 대조 실험으로 원인을 확인했다. 기존 실패 검사와 수정 후 검사는 별도 폴더에 보관한다.

## 반복 가능한 검사

```sh
# 최초 한 번, 프로젝트에 고정된 Playwright용 WebKit 설치
npx playwright install webkit
# npm start가 별도 터미널에서 실행 중인 상태
npm run test:webkit
npm run test:browser-all
npm run test:mobile-touch
```

이번 제한된 작업 환경에서는 브라우저 바이너리를 임시 경로에 설치했다.

```sh
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers npx playwright install webkit
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers npm run test:webkit
```

`TEST_BASE_URL`로 주소를, `TEST_SCREENSHOT_DIR`로 로그·화면 위치를 지정한다. `TEST_BROWSER_ENGINE=webkit|chromium`을 개별 검사에도 적용할 수 있다. 기본은 설치된 Chrome이며 `TEST_BROWSER_CHANNEL`은 Chromium에만 적용된다. 지원하지 않는 엔진은 시작 전에 실패한다. 의존성 버전과 lockfile을 바꾸지 않았다.

기존 검사 22개의 브라우저 실행 부분을 공통화했다. 실제 엔진·버전을 로그에 남기고 전체 집계에 엔진을 기록한다. HTTP 전용 검사와 새 터치 검사를 포함해 전체 검사는 24개 스크립트다.

### 브라우저별 검사 조건

- WebKit의 정상 재방문은 조건부 요청에 대한 HTTP304로 보고된다. 두 fresh context에서 첫200→재방문304, 동일 ETag·If-None-Match, 완성된 title·h1·8편/20FAQ와 런타임 오류 없음으로 확인했다. 문서 이동은200 또는 조건부 요청이 확인되는304만 허용한다. 원문 PDF·HTTP 검사와404 검사는 기존 엄격한 조건을 유지한다.
- 이 macOS WebKit에서 Tab은 링크를 건너뛰고 Option+Tab은 링크·버튼을 순서대로 탐색했다. 앱이 없는 최소 HTML에서도 재현했다. 실제 엔진이 WebKit이고 macOS일 때만 정확한 Tab/Shift+Tab 입력에 Option을 더한다. 나머지 단축키와 포커스·순서·dialog 격리 단언은 그대로다.
- 동일 포트의 ArrowRight는 최소 overflow div에서도 가로 스크롤을 발생시키지 않았다. 표의 실제 휠 스크롤은 정상이며 고정 행/열의 위치도 맞았다. 이 환경에서는 실제 가로 휠 입력으로 스크롤하고, Chrome은 기존 ArrowRight를 유지한다. 두 경로 모두 컨테이너 포커스와 스크롤·정렬 검사를 유지한다. 출시 Safari의 방향키 스크롤은 실기기 확인 항목이다.
- 화면 크기 변경 직후 전체 문서를 교체하면 이전 문서의 새 링크 prefetch가 취소되면서 WebKit pageerror가 발생했다. 원래 문서의 두 렌더 프레임과 networkidle 이후 교체하도록 검사 절차를 정리했다. 오류를 필터링하거나 cache·prefetch를 비활성화하지 않았다.
- JavaScript 비활성 context에서는 렌더 프레임 콜백도 실행되지 않으므로, 클라이언트 런타임이 있는 문서에만 프레임 대기를 적용한다. 프레임 대기도5초 내 완료하도록 제한했다. 이 도구 보완 중 중단한 두 엔진의 부분 실행 로그는 `*-before-nojs-guard/`에 별도 보관하며, 최종 성공 실행으로 집계하지 않는다.
- `clipboard-write` 권한 강제 부여는 Chromium에서만 지원하는 검사 설정이었다. WebKit은 해당 강제 권한 없이 실제 사용자 클릭으로 복사 성공을 검증하고, 별도 거부 경로의 수동 복사 안내도 유지한다. 성공 API를 가짜로 대체하지 않았다.

## 터치 검사

`verify-mobile-touch.mjs`는 `isMobile`, `hasTouch`, DPR3, 390×844를 명시한 독립 context에서 실제 `locator.tap()`을 사용한다. 각 그룹은 별도 context를 사용하고 실패·스크린샷·런타임 및 콘솔 진단을 보관한다.

1. 승인 사진의 한 번 노출·contain, 홈 순서,320px 주요 경로의 넘침.
2. 모바일 메뉴→Academy8편과 본문 포커스.
3. 홈·통합 검색의 터치 이동, 빈 결과, 초기화·닫기 포커스.
4. 가이드 필터→상세→목록·뒤로 가기에서 검색 조건과 결과 유지.
5. 읽음 체크·취소·새로고침·Academy 이어 읽기, 영상 공개 준비 상태 유지.
6. 노드·스테이킹 선택과 URL, 실제 금융 동작 비활성화.
7. 원문 두 종류의 첫 페이지 확대·비율·닫기·포커스·스크롤 복구.
8. FAQ 검색·초기화와 가로/작은 화면 검색·PDF 제어.

입력의 computed font와 visualViewport scale은 진단값이다. 엔진은 hasTouch context에서 tap을 처리하지만 실제 iOS 키보드나 확대·주소창 크기를 재현하지 않는다.

## 최종 결과와 화면

| 검사 | 실제 결과 |
|---|---|
| 단위·타입·프로덕션 빌드 |70/70, 타입 통과, 정적 생성40/40|
| Chrome155.0.8059.40 전체 |24/24 스크립트·187개 그룹 통과|
| WebKit27.2 전체 |**22/24 스크립트 통과. 전체 성공 아님.** 기능·화면187개 그룹은 통과하나 아래 두 오류 가드는 실패 유지|
| 터치 에뮬레이션 |두 엔진 각각8/8 그룹, 런타임 오류0. Chrome favicon404 콘솔 진단 별도|
| WebKit 실제 복사·가독성 |지원하지 않는 권한 설정을 수정한 뒤 전체6/6 재실행 통과|
| 외부 공유 미리보기 |WebKit에서 HTTP200·사진·모션 감소0s·터치 검색 닫기 포커스·가로 넘침 검사 통과|
| 승인 자산·콘텐츠 |public·src/data·Next 설정·lockfile 변경 없음|
| 독립 리뷰 |검사 단언 유지, 플랫폼 입력 조건, 두 제품 수정의 범위 확인. 추가 조치할 코드 결함 없음|

최초 실패 로그는 `test-results/webkit-review/initial-full/` 및 `test-results/webkit-preflight/`, 최종 로그는 `test-results/webkit-review/verified/`와 `test-results/webkit-review/chromium/`에 분리했다. WebKit 전체 원본 집계는21/24이며, 마지막 복사 검사 설정 수정 후 `terms-native-final/`에서6/6이 통과해 최종22/24가 됐다. 원본 실패 집계는 덮어쓰지 않았다. 실행별 출처와 남은 실패는 [검증 집계](../screenshots/webkit-mobile/verification-summary.json)에 있다.

화면: [WebKit 데스크톱](../screenshots/webkit-mobile/home-webkit-desktop.png), [외부 주소 모바일](../screenshots/webkit-mobile/public-home-webkit-mobile.png), [터치 검색](../screenshots/webkit-mobile/search-webkit-touch-390.png), [작은 확대 화면](../screenshots/webkit-mobile/search-webkit-320x256.png), [터치 PDF](../screenshots/webkit-mobile/resource-webkit-touch-390.png), [목록 복귀](../screenshots/webkit-mobile/guide-return-webkit-touch-390.png).

### 남겨 둔 WebKit 진단

`verify-academy-return.mjs`는11개 사용 흐름, `verify-participation-url.mjs`는4개 사용 흐름이 통과한 뒤, 문서 교체 중 발생한 `due to access control checks` pageerror의 부재 검사에서 실패했다. 각각2개의 미리 읽기 URL이 기록됐다. 이 두 스크립트의 성공으로 바꾸거나 메시지를 필터링하지 않았다.

같은 macOS WebKit27.2에서 앱·Next 없이 독립 HTTP 서버로 대조 실험했다. 정상 제어군은 API200·서버 도달·pageerror0이었다. 새 문서의 응답을 보류한 동안 이전 문서에서 보낸 새 XHR·Fetch는 API 서버에 도달하지 않았고 같은 access-control 메시지를 기록했다. Fetch 거부를 처리한 경우에도 Playwright pageerror가 있었지만 window.error와 unhandledrejection은0이었다. [원본 재현 결과](../screenshots/webkit-mobile/document-replacement-classification.json)를 보관한다.

공식 Playwright 저장소에도 문서 교체 중 요청 취소를 access-control 오류로 분류하는 [WebKit 엔진 보고](https://github.com/microsoft/playwright/issues/43120)가 있다. 이 앱의 간헐적 prefetch 진단도 같은 원인이라는 연결은 **추론**이다. 엔진 원인을 입증한 최소 실험이 앱의 모든 미처리 오류 가능성을 배제하지는 않는다. 따라서 WebKit 전체 검사 결과는 실패 상태로 남기고 실제 Safari에서 해당 이동을 확인할 항목으로 구분했다. CORS 허용 확대·prefetch 일괄 비활성화·의존성 내부 패치로 우회하지 않았다.

## 실기기에서 남은 확인

- [ ] iPhone Safari에서 홈·Academy 입력을 눌렀을 때 과도한 자동 확대 없이 한국어 조합·지우기·검색이 되는지. 현재 모바일 홈/Academy 검색 computed font는14px, 문의 준비 readonly textarea는12.32px다. 에뮬레이션 scale1을 실기기 확대 통과로 해석하지 않는다.
- [ ] 소프트웨어 키보드를 열고 검색 결과 끝을 스크롤할 때 배경이 움직이지 않는지, 닫은 뒤 이전 위치가 복원되는지.
- [ ] 주소창 확장/축소와 가로 전환 뒤 검색·자료 미리보기의 닫기 버튼이 계속 보이는지.
- [ ] 실제 Safari의 표 가로 스크롤·외부 키보드 방향키와 새 탭 PDF를 확인할 수 있는지.
- [ ] VoiceOver의 제목 로터·버튼/링크 이름·검색 결과·읽음 상태 안내·dialog 격리 및 닫은 뒤 포커스 복귀가 자연스러운지.

검사 중 Chrome이 자동 요청한 `/favicon.ico`의404를 확인했다. 기능·런타임 오류와 구분한 미완성 브라우저 아이콘 항목이며, 승인된 정사각 아이콘 자산으로 정리하는 작업은 남아 있다. 임의의 새 로고를 만들지 않았다.

도메인 구매·DNS·상시 호스팅·공식 영상 및 API 연결은 수행하지 않았다. 기존 Mac 임시 미리보기를 유지한다.

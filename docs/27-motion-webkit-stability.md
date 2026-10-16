# 모션·WebKit 검사 안정화

2026-10-16. 기존 `feat/odyssey-osey-community-mvp`, 기준 `83d6e09`.

이번 수정은 검사 코드와 문서에 한정한다. 제품 소스·CSS·콘텐츠·사진·저장 키·의존성·Cloudflare 설정을 변경하지 않았다. 공개 사이트는 기존 무료 정적 배포 `071bc92c`를 계속 사용하며, 검사 도구만 수정했으므로 재배포하지 않는다.

## 확인한 원인과 수정

### 현재 요청과 문서 교체

Playwright의 `waitForLoadState('networkidle')`은 해당 문서에서 이미 발생한 상태를 다시 기다릴 때 즉시 끝날 수 있다. 화면 크기 변경으로 새 미리 요청이 시작된 뒤에도 이전 상태가 반환되어, 검사 도구의 문서 교체가 진행 중인 요청을 취소했다. 실제 앱 관측과 실제 승인 JPEG 응답을 보류하는 대조 검사에서 이 차이를 확인했다.

`browser-engine.mjs`가 요청 시작·완료·실패를 관측하고, 진행 중 요청 0개와 마지막 활동 후 새 500ms 정숙 구간을 기다리도록 수정했다. 5초 안에 준비되지 않으면 요청 URL을 포함한 오류로 실패한다. 페이지를 닫으면 대기를 거부하고 리스너를 정리한다. JavaScript 없는 문서에는 실행되지 않을 렌더 콜백을 요구하지 않는다.

Academy의 Back/Forward 뒤 새로고침에서도 같은 경계가 확인됐다. 실제 `page.reload()`는 그대로 두고, 학습 기록 유지·새로고침 검사에 필요한 준비 단계를 명시했다. Chrome에서는 준비 없이 reload한 이전 문서의 미리 요청 두 개에 종료 이벤트가 남지 않아 다음 검사까지 대기를 막았고, 동일 흐름에서 준비 단계만 추가한 대조 검사가 통과했다. 모바일 검사의 중복된 문서 이동도 공통 도구를 사용한다.

새 `npm run test:browser-navigation`은 실제 응답 완료와 500ms 간격, 5초 실패 진단, 실제 native reload, 페이지 닫힘 정리를 검사한다. 오류를 걸러내거나 CORS·미리 요청·브라우저 의존성을 바꾸지 않는다. 빠르게 문서를 취소할 때 나타나는 WebKit 엔진 자체의 진단이 전부 해결됐다고 주장하지 않는다. 기존 독립 최소 재현과 실패 기록도 유지한다.

### 모션과 목적지 준비

설치된 Next16.4 문서는 목적지가 같은 React commit에서 준비되는 경우에 공유 전환이 성립한다고 설명한다. 기존 검사의 hover·networkidle만으로 전체 라우터 캐시가 준비됐다고 가정하지 않는다. 실제 UI 왕복으로 목적지를 준비한 뒤 390·1440px의 01·02·08편 양방향 12개 표본을 측정한다. 각 표본은 **한 native 전환 안에 선택한 번호·제목 정확히 두 그룹**이 함께 있고 180–240ms인지 검사한다. 다른 항목·사진·전체 화면을 움직이는 양의 길이 애니메이션도 허용하지 않는다.

별도 context에서는 실제 클릭 순간 응답이 미완료였다는 시각을 기록하고, 클릭 이후 600ms 더 보류해도 본문·수동 읽음·다음 편·8편 목록으로 이동하는지 검사한다. 냉간 진입에 캐시된 공유 전환과 동일한 결과를 강요하지 않는다.

Back 시 URL 07편과 DOM 08편이 약 27ms 동안 함께 관측됐다. URL만 기다린 직후 일반 복귀 링크를 누르지 않고, 실제 편 제목과 검증된 복귀 링크까지 기다린다. 기존 8초 제한·필터 2개 결과·원래 행 위치 12px 조건은 유지한다. 스크롤 위치만을 원인으로 본 초기 가설은 대조 실험에서 기각되어 제품의 스크롤 훅을 추가하지 않았다.

### 정적 호스팅과 검사 기대값

이전 무료 호스팅 작업에서 승인한 JavaScript 미사용 검색은 검색 사용 조건과 시작 링크 6개를 제공한다. 오래된 홈 검사만 서버 검색 결과를 기대해 실패하여, 실제 native GET의 검색어 URL 보존·정직한 안내·정확한 6개 링크·8편 Academy 이동을 검사하도록 맞췄다. JavaScript가 켜진 검색 검사는 유지한다.

모바일 사진 검사의 오래된 파일명 단언도 수정했다. 원본 또는 승인 원본에서 만든 정적 640·1086px 경로만 허용하며, 1회 노출·실제 디코딩·contain·모바일 순서·320px 넘침 검사는 그대로다.

WebKit 전체 실행에서 검색 두 항목도 주소 변경 직후 판정해 실패했다. 실제 기록에서 `/search?q=…` 도착 직후에는 시작 링크 6개가 보였고 이후 정확한 검색어·01편 결과로 바뀌었다. 초기화 역시 URL이 먼저 바뀐 뒤 입력과 결과가 반영됐다. 기존 5초 제한 안에서 실제 입력·결과 준비를 기다리며 원래 결과 단언은 유지했다.

가독성 검사의 모바일 상태 문구 위치 한 줄도 [승인된 읽기 배치](23-mobile-reading-sharing.md)와 기존 모바일 레이아웃 검사에 맞췄다. 현재 모바일은 제목·설명·학습 상태 뒤에 사진을 배치한다. 예전의 반대 위치 기대값만 바로잡았고 글자 크기·대비·넘침·터치 영역·사업 수치·금융 제한·복사 성공/실패 검사는 유지했다.

## 검증

아래 결과는 실제 실행 기록이다. 실제 iPhone·출시 Safari·VoiceOver 실기기 결과로 표현하지 않는다.

| 검사 | 결과 |
|---|---|
| 단위 테스트 | 82/82, exit0 |
| 타입 검사 | 통과, exit0 |
| 기존 정적 산출물 검사 | 246개 파일 통과, exit0 |
| Chrome 새 요청 회귀 | 4/4, exit0 |
| WebKit 새 요청 회귀 | 4/4, exit0 |
| WebKit 검색·Academy 복귀·참여 URL | 각각 7/7·11/11·4/4, 오류 0, exit0 |
| Chrome 모션 | 10/10, 오류 0, 12개 방향 각각 200ms, exit0 |
| Chrome 홈 검색 | 10/10, 오류 0, exit0 |
| 공개 도메인 HTTP·이미지 | 7/7, exit0 |
| 공개 모바일 터치 | 8/8, exit0 |
| 공개 PC·320/390/768px 화면·기능·접근성 | 10/10, 오류 0, exit0 |
| WebKit 모션 | 10/10, 오류 0, 양방향 12개 표본 |
| WebKit 32개 스크립트 최종 집계 | **32/32·236개 그룹** — 최초 전체 실행과 수정 후 해당 검사 재실행을 합산 |

최초 전체 실행은 **29/32, exit1**이다. Academy 이어 읽기는 기능 12개 뒤 오류 가드에서, 홈 검색은 두 화면 준비 단언에서, 가독성은 예전 모바일 순서 기대값에서 실패했다. 이후 해당 소비자만 수정해 각각 **12/12·10/10·6/6, exit0·오류0**으로 재검증했다. Chrome에서도 새 검색 대기 두 항목과 바뀐 가독성 항목을 추가 확인했다. 공통 도구·제품 코드는 이 과정에서 더 변경하지 않았다. 최초 전체 실행 한 번이 모두 성공한 것으로 표현하지 않는다.

[최종 검증 집계](../screenshots/motion-webkit-stability/verification-summary.json)는 최초 29/32와 후속 결과의 출처를 함께 기록한다. [최초 전체 실행](../screenshots/motion-webkit-stability/webkit-first-run.json), [이어 읽기 최종](../screenshots/motion-webkit-stability/resume-webkit-final.json), [홈 검색 최종](../screenshots/motion-webkit-stability/home-search-webkit-final.json), [가독성 최종](../screenshots/motion-webkit-stability/terms-webkit-final.json)을 따로 보존한다.

실행 예:

```sh
npm test
npm run typecheck
npm run test:static-export
npm run preview:static
# 별도 터미널
TEST_BASE_URL=http://127.0.0.1:3001 npm run test:browser-navigation
TEST_BASE_URL=http://127.0.0.1:3001 npm run test:academy-motion
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers \
  TEST_BASE_URL=http://127.0.0.1:3001 TEST_STATIC_EXPORT=1 \
  TEST_SITE_URL=https://osey.app npm run test:webkit
```

`test:webkit`은 현재 `verify-*.mjs` 32개를 찾는다. 이전 보고서의 24개 구성과 구분한다. 위 예시의 임시 WebKit 경로는 이번 검사 환경이며 새 환경에서는 프로젝트 Playwright에 맞는 WebKit 설치 경로를 사용한다.

화면: [공개 PC 홈](../screenshots/motion-webkit-stability/home-desktop.png), [공개 모바일 홈](../screenshots/motion-webkit-stability/home-mobile.png), [모바일 Academy](../screenshots/motion-webkit-stability/academy-mobile.png), [WebKit 모바일 카드](../screenshots/motion-webkit-stability/home-card-mobile-webkit.png), [모바일 다음 편 안내](../screenshots/motion-webkit-stability/academy-next-mobile.png). [Chrome 모션 기록](../screenshots/motion-webkit-stability/motion-chromium.json)과 [WebKit 모션 기록](../screenshots/motion-webkit-stability/motion-webkit.json)에 12개 방향과 실제 native 프레임을 보존한다. [새 요청 회귀의 수정 전 실패](../screenshots/motion-webkit-stability/request-contract-before.json)와 [수정 후 WebKit 결과](../screenshots/motion-webkit-stability/request-contract-webkit.json)를 함께 볼 수 있다.

## 보존과 제한

홈 승인 사진 SHA256는 `3345932b488326c7de1fff535da43aaeb9a20d2ece54bc4d077bb99afa41a0eb`, Academy·공유 승인 JPEG는 `4e7a7ae908aab62bf16abd74f406bf332483ca693f377abca9de14d9cb6e6d5a`로 동일하다. 공개 HTTP 검사도 기존 public 자산의 바이트 일치를 확인한다.

새 회원·금융·영상 API나 유료 서비스를 추가하지 않았다. 이전 실패 원문을 성공 결과로 덮어쓰지 않는다. [무료 호스팅 기록](26-free-static-hosting.md)과 [기존 모션 기록](24-academy-motion.md)은 당시 결과이며 이번 검사의 대체 증거로 사용하지 않는다.

Mac의 기존 웹·터널 서비스 3개는 계속 로드되지 않았고 3000번 포트도 닫혀 있다. 별도 검사 전용 3001 미리보기는 공개 사이트의 원본 서버가 아니다. 실제 Mac 전원을 끈 시험을 했다는 뜻은 아니다.

검사 전용 3001도 종료한 뒤, 기존 배포 검사와 같은 Node GET으로 공개 홈·Academy의 200을 다시 확인했다. [종료 후 응답 기록](../screenshots/motion-webkit-stability/after-preview-stop.json)은 두 로컬 포트가 닫혔다는 결과와 별도 Python HEAD 요청의 403도 함께 남긴다. 후자는 다른 클라이언트·메서드 결과이며 일반 브라우저 접속 실패나 모든 요청 방식의 성공으로 해석하지 않는다.

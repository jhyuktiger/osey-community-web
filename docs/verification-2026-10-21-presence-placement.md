# 홈 접속 표시 배치 정정 — 2026-10-21

## 수정 범위

- CTA와 검색 사이에 추가했던 접속 표시를 제거하고 기존 간격을 복구했다. PC는 35px, 모바일은 26px다.
- PC 2열에서는 Academy 카드 밖 오른쪽 위, 모바일에서는 카드 바로 위 한 줄에 표시한다. 링크 내부에 넣지 않아 카드의 클릭 영역과 읽기 이름을 바꾸지 않는다.
- 번역된 화면의 761–1000px 구간은 기존 1열 구성에 맞춰 카드 폭을 620px로 유지하고 상태 표시를 흐름 안에 둔다. ES 900px에서 발견한 앞선 링크 터치 영역과의 2px 겹침을 해소했다.
- 홈의 “최근 5분 활동 기준”은 제거했다. 집계 방식 설명은 기존 접힌 사이트 이용 안내에 남아 있다.
- 초록 점을 밝게 바꿨다. 라이트 #22c55e, 다크 #4ade80. 기존 절제된 맥박 효과와 모션 감소 설정은 유지한다.
- 10 미만은 “온라인”, 실제 집계 10–99는 “10명 이상 둘러보는 중”, 100 이상은 실제 수치로 표시한다. 6개 언어에 같은 기준을 적용했다.
- 일본어·중국어 공통 상태 문구 스타일의 25.2px 행간이 이 표시의 22px 예약 공간보다 커지는 문제를 발견했다. 이 표시만 22px 행간으로 맞추고 CJK 글자 크기 14px는 유지했다.

사진·카드 내용·사업 안내·검색·학습 저장 키·접속 집계 API·무료 플랜 설정은 변경하지 않았다. 승인 사진 SHA256은 `832ed1c94d732c0c8cf9841f78dea2cf852ef15b7462a6dfef26bee246452cae`로 동일하다.

## 검증 방법과 발견 과정

수정 전 배포본 ab1699e에서 새 배치 검사가 실패하는 것을 확인했다. 당시 원본 687126a를 실행했다고 주장하지 않는다. 별도 브라우저에서 이전에 추가된 두 가지 DOM/CSS 효과만 되돌린 소스 기반 참조를 만들어 CTA 좌표를 비교한다.

최초 수정의 한국어 PC·모바일 2건은 통과했다. 추가 중간 폭 검사에서 EN·ES 900px 겹침을 발견했고, 이를 고친 38건 검사에서는 엔진별 34건 통과·4건 실패했다. 실패는 JA·ZH 390/1440px의 행간 불일치였으며 가로 줄바꿈은 아니었다. 예약 공간의 실제 높이 문제를 수정하고 CJK 로딩·오류 상태 회귀를 추가했다. 실패 결과를 삭제하거나 허용 오차를 넓히지 않았다.

0·9·10·99·100명 분기 검사용 응답은 로컬 미리보기에서만 주입한다. 스크립트는 이 모드에서 공개 호스트 실행을 거부한다. 공개 검사는 `TEST_LIVE_SMOKE=1`로 실행하며 실제 페이지의 정상 API 응답만 확인한다. 운영 환경에 테스트 방문자 수를 만들지 않는다.

## 실행 명령

```sh
npm run build:release
npm run deploy:static -- --dry-run
TEST_BASE_URL=http://127.0.0.1:3003 TEST_REPORT_DIR=test-results/presence-placement-final-chromium TEST_BASELINE_REPORT=test-results/presence-placement-red/report.json node scripts/verify-presence-placement.mjs
TEST_BROWSER_ENGINE=webkit TEST_BASE_URL=http://127.0.0.1:3003 TEST_REPORT_DIR=test-results/presence-placement-final-webkit TEST_BASELINE_REPORT=test-results/presence-placement-red/report.json node scripts/verify-presence-placement.mjs
TEST_LIVE_SMOKE=1 TEST_BASE_URL=https://osey.app TEST_REPORT_DIR=test-results/presence-placement-live-chromium node scripts/verify-presence-placement.mjs
TEST_LIVE_SMOKE=1 TEST_BROWSER_ENGINE=webkit TEST_BASE_URL=https://osey.app TEST_REPORT_DIR=test-results/presence-placement-live-webkit node scripts/verify-presence-placement.mjs
```

## 결과

- 릴리스 검사: 단위 209/209, 타입 검사, 5개 번역판 검사, 정적 공개 파일 1565개 검사 통과.
- Cloudflare 배포 dry-run 통과. 계정 플랜·토큰·요금 설정을 변경하지 않았다.
- 최종 Chromium 42/42, WebKit 42/42 통과. 두 엔진 모두 페이지·공개 자산 오류 0건.
- 6개 언어와 320/390/760/761/900/1440px의 관련 구간을 검사했다. CTA 원래 좌표·간격, 카드 우측 정렬, 중간 폭 겹침 방지, 사진 해시·비율, 검색과 저장 상태, 라이트·다크 점 색상, 모션 감소를 확인했다.
- 한국어·일본어·중국어의 응답 대기→정상→503 상태에서도 CTA·검색·카드·사진 좌표가 유지됐다.
- 독립 소스·배치 리뷰 통과. `git diff --check` 통과.

최종 로컬 기록은 `test-results/presence-placement-final-chromium/report.json`과 `test-results/presence-placement-final-webkit/report.json`이다. 해당 화면의 10명 표시는 분기 검사용 로컬 응답이다. 공개 검증 명령은 실제 응답만 사용하며 결과·사용자용 화면을 `test-results/presence-placement-live-{chromium,webkit}/`에 저장한다.

브라우저 검사는 Chrome·WebKit 엔진의 PC/모바일 크기 검사이며 실제 iPhone Safari·VoiceOver 수동 검사와 구분한다. 스크린샷과 원시 JSON은 무시된 `test-results/` 아래에 보관한다.

## 후속 문구 정정

사용자 피드백: “온라인”만으로는 무엇의 상태인지, 왜 표시되는지 알 수 없다. 사이트를 함께 둘러보는 방문자가 있다는 목적이 바로 드러나도록 2–9명 문구를 “지금 다른 방문자도 둘러보고 있어요”로 교체했다. 6개 언어에 같은 의미로 적용한다.

자신의 접속도 집계에 포함되므로, 검증된 응답이 0–1이면 문구와 초록 점을 모두 숨긴다. 기존 22px 예약 공간과 PC·모바일 위치, 사진, CTA·검색 간격, 10명·100명 기준, API·무료 호스팅 설정은 유지한다. 단위 검사에서 이전 “온라인” 응답으로 실패함을 확인한 뒤 새 문구와 숨김 처리를 구현했다.

후속 로컬 화면과 검사 결과는 `test-results/presence-copy-{chromium,webkit}/`, 실제 공개 응답과 화면은 `test-results/presence-copy-live-{chromium,webkit}/`에 구분해 저장한다. 공개 검사에 테스트 인원이나 가짜 응답을 보내지 않는다.

후속 릴리스 검사 209/209·타입·번역·정적 공개 파일 1565개 통과. Chrome 49/49, WebKit 49/49 통과, 두 엔진 모두 오류 0건. 6개 언어의 320px 화면에서 새 문구가 한 줄에 들어가며, 응답 대기→2명→1명 숨김→2명 표시→503 숨김에도 기존 배치가 움직이지 않는 것을 확인했다. 독립 소스 리뷰와 diff 검사도 통과했다.

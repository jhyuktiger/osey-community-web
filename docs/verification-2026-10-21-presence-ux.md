# 익명 활동 집계와 문의·자료실·Academy 정리

기준 `687126a`, 기존 `feat/odyssey-osey-community-mvp` 브랜치. 기존 감사 폴더는 제외한다.

## 구현

- 홈 시작 버튼과 검색 사이에 초록 상태 점을 둔다. 100미만은 `함께 둘러보고 있어요`, 100부터 실제 숫자를 표시한다. 낮은 집계에 ‘많은 분’이라고 하거나 수치를 만들지 않는다.
- 점은 보일 때만 은은하게 움직이며 움직임 줄이기에서는 정지한다. 오류·오프라인·백그라운드에서는 숨긴다. 표시 공간을 미리 확보한다.
- 모바일 문의 절차를 줄이고 참고 상세는 접는다. 제목과44px 제외 버튼은 유지하며 이메일·복사에 전체 참고 정보를 담는다. 허용된 노드 조합·스테이킹 기간만 문의에 연결한다. 자동 전송하지 않는다.
- 모바일 자료실 상단을 줄이고 기존 위치로 이어 읽기와 목록 표시를 제공한다. 저장 형식·자료 개정 검증·검색/필터/정렬·목록 복귀·처음부터·북마크를 유지한다.
- Academy의 별도 EP.02 링크를 기존 공개 영상 행의 `최근 공개`로 합친다. 실제 영상2편과 학습 요약8편을 구분한다.

## 집계·개인정보

`POST /api/presence`는 최근5분 내 활동한 **브라우저**를 익명으로 집계한다. 사람의 신원이나 로그인 사용자를 인증하지 않는다. 기기 중복·쿠키 차단·자동화·통신 지연 등으로 실제 인원과 다를 수 있다. UI와 접힌 사이트 이용 안내에 방법을 표시한다.

보이는 탭에서3분마다 빈 POST를 보낸다. 5분간 입력·스크롤 등의 활동이 없거나 탭이 숨겨지거나 오프라인이면 멈춘다. DNT/GPC 설정에서는 요청하지 않는다. 실패 뒤10분간 쉬고 오래된 숫자를 표시하지 않는다. 잠깐 다른 탭으로 갔다 돌아오면 유효한 최근 응답만 복구하며 중복 요청을 하지 않는다.

랜덤 UUID 쿠키는 HttpOnly·Secure·SameSite=Strict, `/api/presence` 경로 한정,5분 만료다. 같은 쿠키의 새로고침·다른 탭은 같은 항목을 갱신한다. DB에는 `token`·서버 `lastSeen`만 저장한다. IP·이름·이메일·문의·페이지 경로·검색어는 저장하지 않으며 Referer도 보내지 않는다. 만료 항목은 다음 집계와5분 주기 알람에서 지운다. 알람 지연 시 정리 시각은 달라질 수 있다. 방문 이력·누적 방문자 수는 만들지 않고 관측 로그는 비활성화한다. Cloudflare의 일반 네트워크·보안 처리는 별도다.

## 무료 운영·장애 격리

2026-10-21 로그인된 계정의 **Workers plans → Free → Current plan → $0**를 확인했다. 유료 플랜·결제 수단을 추가하지 않았다.

- 공식 요금: https://developers.cloudflare.com/durable-objects/platform/pricing/
- 자산 라우팅: https://developers.cloudflare.com/workers/static-assets/routing/worker-script/

SQLite-backed Durable Object 하나를 사용한다. Legacy KV-backed DO·Workers KV·유료 외부 집계는 사용하지 않는다. Free의 일일 한도는 Workers100,000요청, DO100,000요청/13,000GB-s, SQLite읽기5백만행/쓰기100,000행이다. 계정 전체 한도이며 초과 시 해당 작업이 실패한다. Paid로 자동 전환하지 않는다. 도메인 갱신료는 별개다.

정적 페이지·검색 데이터·이미지·학습은 `out/`에서 직접 제공한다. `/api/presence`만 Worker 우선이며 나머지는 자산 우선이다. 없는 경로의 Worker fallback도 정적404를 유지한다. 한도·저장 오류·1,000활성 항목 상한에서는 집계만 이용 불가로 반환한다. same-origin 빈 POST만 허용하고 외부 Origin·본문·쿼리·GET을 거부한다. no-store이며 CORS를 열지 않았다. 런타임은 공개 폴더 밖 `worker/`에 있다.

장시간 활동하는 브라우저100개의3분 갱신은 하루 약48,000회다. 최초 방문·새로고침·새 세션·정리 쓰기·계정의 다른 서비스는 별도여서 무제한 운영을 보장하지 않는다. 한도 도달 시 집계 중단을 허용하며 정적 기능은 유지한다.

배포 검사는 기존 서비스/도메인·API 경로·SQLite 클래스·로그 비활성화만 허용한다. CPU는 Free의 기본10ms를 사용한다. `limits.cpu_ms`를 명시하면 같은10ms라도 Free API가 거부하므로 사용자 정의 제한은 넣지 않는다. 무관한 바인딩·런타임을 자동 허용하지 않는다. 기존 Git 연결로 배포한다.

## 검증

- 단위/실제 SQLite: 쿠키 중복·시각·만료·재시작·용량 상한·저장 실패·정적 페이지 독립성·입력 거부.
- 실제 API: `scripts/verify-presence-api.mjs`. 식별값은 보고서에 기록하지 않는다.
- PC/모바일6개 언어: `scripts/verify-presence-ux-refinements.mjs`. 0/99/100 경계는 **로컬 브라우저 API fixture**만 사용하며 운영에 가짜 세션을 넣지 않는다.
- 언어 선택 스크롤바 회귀: `scripts/verify-language-layout-stability.mjs`.
- 승인 사진 SHA-256: `832ed1c94d732c0c8cf9841f78dea2cf852ef15b7462a6dfef26bee246452cae`.

## 최종 로컬 검증 결과

- `npm run build:release`: 단위208/208, 타입 검사,6개 언어1564개 공개 파일 검사 통과.
- 무료 CPU 설정 회귀 검사 추가 후 `npm test`209/209·타입 검사·dry-run 재통과. 화면 자산은 동일하다.
- Cloudflare 배포 dry-run: Worker5.14KiB(압축1.96KiB), SQLite/ASSETS 바인딩만 확인.
- Chrome6개 언어390/1440px:73/73. 마지막 탭 복귀 회귀1/1.
- WebKit6개 언어390/1440px:74/74. 런타임·리소스 오류0.
- 언어 선택창:10/10, 실제15px 스크롤바 제거·다시 표시와 스크롤/리사이즈에서 이동0px.
- EP.02 검색·이어보기·사진 보존:11/11.
- 실제 Wrangler API 검사 통과: 쿠키 재사용·5분 만료 속성·본문/쿼리/Origin 거부·정적 경로200/없는 경로404.
- 문의 본문 위치: 한국어812→644px, 스페인어920→673px. 자료실 첫 제목:803→687px/771→657px.
- 독립 리뷰에서 찾은 용량 상한 오류와 재시작 시 최근 활동 누락을 수정했고, 네트워크 오류 뒤 과거 표시가 복구되는 문제도 재현 테스트로 수정했다.

검사 보고서·화면: `test-results/presence-ux-refinements-chromium/`, `presence-ux-final-webkit-a/`, `presence-ux-final-webkit-b/`, `presence-api/`, `presence-language-regression/`, `presence-episode-regression/`, `presence-final-visual/`. 보고서에는 임시 식별값·문의 원문을 기록하지 않는다. 사진/이메일 전송과 실제 금융 기능은 추가하지 않았다.

첫 자동 배포는 CPU 제한 명시 때문에 API100328로 거부됐다. 유료 플랜으로 전환하지 않고 해당 설정만 제거했다. 공개 API·실제 PC/모바일 결과는 `test-results/presence-live/`에 저장하며 최종 회신에서 Git 배포 결과와 함께 확인한다. 브라우저 엔진의 모바일 화면 검증이며 물리적 휴대전화 실기 검사는 아니다.

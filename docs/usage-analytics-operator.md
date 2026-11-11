# 익명 이용 집계 확인

2026-10-22 구현, 2026-10-23 실제 영상 재생 집계 추가. 배포 이후 서버가 정상적으로 받은 행동 횟수만 집계하며 과거 성과를 만들어 채우지 않는다.

## 운영자 전용 확인 경로

Cloudflare에 사이트 소유자 계정으로 로그인한 후 **Durable Objects → 기존 PresenceCounter namespace → Data Studio**를 연다. 객체 이름에는 `osey-active-browsers-v1`을 입력한다. Worker에 Editor 이상 권한이 필요하다. Data Studio는 운영 SQLite에 직접 접근하는 도구이므로 아래 SELECT만 실행한다. `/api/usage`에는 공개 조회 기능이 없고 GET은 405를 반환한다.

[이 사이트의 운영자 Data Studio 바로 열기](https://dash.cloudflare.com/600e738ccdf4010c62d24a331e36c2e0/workers/durable-objects/view/732f29d4080f48f782ecfdfa3be1266f/studio?objectId=0d678616599af5588950ef68a316069ca676bfeb604bc981ca80e29c101eb37d). Cloudflare 로그인과 기존 권한이 필요하며 공개 방문자에게는 열리지 않는다.

기존 Web Analytics 속성이 설정되어 있는 경우 방문 추이는 Cloudflare의 **Web Analytics → osey.app**에서 별도로 확인한다. Web Analytics는 사용자 정의 이벤트를 지원하지 않으므로 아래 행동 집계를 대신하지 않는다. 이 작업에서는 해당 속성의 과거 방문 이력을 검증하지 않았으며 기존 자동 삽입 RUM 설정을 추가하거나 바꾸지 않았다.

## 복사해서 실행할 조회

일별 수집 상태. `capped = 1`은 해당 UTC 날짜에 10,000건 상한에 도달했다는 뜻이다. 누락 요청 수를 뜻하지 않으며 그 날의 전체 행동 수는 알 수 없다.

```sql
SELECT day AS utc_day, accepted AS accepted_events, capped AS daily_limit_reached
FROM usage_daily ORDER BY day DESC LIMIT 90;
```

최근 7일 행동별·콘텐츠별·언어별 횟수:

```sql
SELECT event, target, locale, SUM(count) AS accepted_actions
FROM usage_counts
WHERE day >= date('now', '-6 days')
GROUP BY event, target, locale
ORDER BY accepted_actions DESC, event, target;
```

날짜별 행동 추이:

```sql
SELECT day AS utc_day, event, SUM(count) AS accepted_actions
FROM usage_counts
WHERE day >= date('now', '-29 days')
GROUP BY day, event ORDER BY day DESC, event;
```

## 숫자의 의미

| event | target | 관측하는 행동 |
| --- | --- | --- |
| `page_view` | `/nodes` 등 고정 경로 | 보이는 문서에서 해당 경로에 처음 진입. 같은 문서 안의 같은 경로 재진입은 중복 제외 |
| `learning_topic` | `overview`, `nodes`, `ods`, `staking`, `rewards`, `oneai` | 사용자가 다른 학습 주제를 직접 선택. 기본 표시 상태는 제외 |
| `learning_link` | `ods:lesson:03` 등 고정 조합 | 추천 학습 링크 클릭 |
| `youtube_open` | [현재 발행 목록](../README.md#academy-발행-목록)의 공개 영상 ID | YouTube에서 열기 링크 클릭. 실제 iframe 재생 이벤트와 구분 |
| `video_start` | 같은 공개 영상 ID | 공식 YouTube IFrame API가 실제 PLAYING 상태를 처음 알림. iframe 로드·재개·단순 링크 클릭은 제외 |
| `video_complete` | 같은 공개 영상 ID | 같은 player에서 PLAYING 이후 첫 ENDED 상태. 전체 구간을 시청했다는 증명이나 시청 시간은 아님 |
| `next_lesson` | `01`–`08` | 가이드 순서 또는 공개 영상 순서에서 다음 항목 링크 클릭 |
| `read_mark` | `01`–`08` | 학습 가이드의 읽음 표시가 미체크에서 체크로 바뀐 직접 동작. 취소는 제외 |
| `inquiry_open` | `form`, `email` | 문의 안내 또는 이메일 앱 열기 링크 클릭. 문의 전송·수신 성공은 측정하지 않음 |
| `source_compare_open` | `node-benefits-2026-11` | 정책 비교에 표시된 원문 자료 열기 링크 클릭 |

동영상 상태는 [공식 YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference)의 `onStateChange`로 관측한다. 시작·완료는 player별 한 번만 알리고 같은 문서·경로·영상은 기존 메모리 중복 방지를 추가로 적용한다. 실제 origin과 API 설정은 iframe을 처음 생성하기 전에 정하고, SDK가 늦게 준비되어도 재생 중인 iframe 주소를 바꾸거나 다시 로드하지 않는다. JavaScript가 꺼져 있으면 기본 iframe을 표시한다. 영상 재생은 자동 실행하지 않는다. DNT/GPC에서는 선택적 API 관측을 연결하지 않고 기본 iframe과 YouTube 링크를 유지한다. API가 차단·실패하거나 10초 안에 준비되지 않으면 실제 재생 집계가 누락될 수 있으며, 링크 클릭을 재생으로 대체하지 않는다. 숨긴 문서·오프라인·전송 실패에서도 기존 수집 제외가 적용된다. 시작과 완료는 서로 다른 시점의 집계이므로 두 신호의 수집 상태가 다를 수 있다.

방문자 ID나 연결 가능한 개별 이벤트 로그가 없으므로 고유 인원, 개인별 학습 여정, 전환율, 실제 시청 시간은 계산할 수 없다. 클릭은 목적지의 정상 열림이나 결과 달성을 증명하지 않는다. 같은 문서·경로·행동·대상은 한 번만 전송하며, 문서를 새로 열면 다시 집계될 수 있다. 자동화나 위조 요청을 완전히 구별하지 않으므로 인증된 사람의 행동 수로 표현하지 않는다.

영상별 최근 7일 재생 신호와 외부 열기 클릭(고유 시청자나 완주율로 해석하지 않음):

```sql
SELECT target AS public_video_id, locale, event, SUM(count) AS accepted_actions
FROM usage_counts
WHERE day >= date('now', '-6 days')
  AND event IN ('youtube_open', 'video_start', 'video_complete')
GROUP BY target, locale, event
ORDER BY public_video_id, locale, event;
```

## 개인정보와 실패 처리

이용 집계 DB가 보관하는 항목은 **UTC 날짜, 허용된 이벤트명, 고정 콘텐츠 ID, 페이지 언어, 횟수, 일별 상한 도달 여부**뿐이다. IP, 쿠키, 방문자 ID, 이메일 주소, 검색어, 문의 내용, URL 쿼리, 리퍼러를 집계에 저장하지 않는다. 기존 5분 활동 표시용 임시 쿠키와 토큰은 익명 이용 집계에 전달하거나 연결하지 않는다. Workers observability는 꺼져 있다. 아래 반복 요청 제한은 집계와 분리된 짧은 메모리 상태를 사용한다.

클라이언트 DNT·GPC 및 서버 `DNT: 1`/`yes`·`Sec-GPC: 1`을 확인한다. Presence 클라이언트도 `navigator.doNotTrack`과 `window.doNotTrack`의 `1`/`yes`를 인정한다. 해당 신호가 켜진 유효한 POST는 두 API 모두 클라이언트 키를 만들거나 Durable Object를 호출하기 전에 빈 204로 끝낸다. 기존 Cloudflare RUM의 별도 동작 전체를 보장하는 설명은 아니다. 이용 집계 요청은 쿠키 없이, 리퍼러 없이 전송한다. 문서의 중복 방지는 메모리의 최대 256개 키로만 처리하며 클라이언트 저장소를 읽거나 쓰지 않는다. 문서당 전송 오류가 한 번 발생하면 그 문서의 추가 수집을 멈춘다. 재전송 큐나 자동 재시도가 없다.

최근 접속 집계는 브라우저의 분석 설정에서 켠 뒤에 시작한다. 끄면 클라이언트가 새 요청을 멈추며, 이전에 발급한 임시 쿠키와 집계 기록은 마지막 갱신을 기준으로 각각 5분 뒤 만료되거나 집계에서 빠진다. 사이트의 일별 익명 이용 집계에는 브라우저 DNT·GPC가 적용된다.

최근 90개 UTC 날짜만 남기고 매일 기존 Durable Object alarm으로 오래된 집계를 삭제한다. 기존 활동 표시의 5분 만료 알람이 더 빠르면 그 알람을 유지한다. 보관 기간은 실패 없는 정상 운영 기준이며 무료 한도나 장애로 삭제 작업이 실패하면 Cloudflare 재시도·한도 초기화 후 정리된다.

집계 상한은 하루 10,000건이고 이벤트당 집계/메타데이터 최대 두 행을 쓴다. 기존 SQLite DO 하나를 재사용한다. Workers Free의 요청·실행시간·읽기·쓰기 한도를 다른 기존 기능과 공유한다. 상한과 Origin 검사는 완전한 공격 방지 장치가 아니다. 무료 한도를 소진하면 수집이 실패하고 횟수가 누락될 수 있다. 유료 서비스나 자동 업그레이드는 추가하지 않았다. HTML·이미지 등 정적 경로는 Worker 우선 실행 대상에 포함하지 않아 사이트 탐색은 집계 API 성공에 의존하지 않는다.

## 반복 요청 제한 — 2026-11-09

유효한 수집 요청의 남용을 줄이기 위해 기존 Worker와 같은 Durable Object의 메모리만 사용한다. SQLite 스키마·일별 10,000건·활성 토큰 1,000개·90일 집계 보관 정책은 유지한다. 유료 서비스, 추가 바인딩, CAPTCHA, 로그를 추가하지 않는다.

Worker는 Cloudflare가 요청에 제공하는 `CF-Connecting-IP`를 잠시 읽어 정규화한 뒤, 5분 창 번호와 함께 SHA-256으로 가명화한다. `X-Forwarded-For`, `X-Real-IP`, 외부 요청의 내부 키 헤더로 대체하지 않는다. 원본 IP를 DO로 전달하거나 앱 로그·DB에 기록하지 않는다. DO에는 창 번호와 해시만 전달하며 집계 행·활동 토큰과 함께 저장하지 않는다. 해시는 비밀 salt를 사용하는 익명화가 아니므로 식별 불가능성을 보증하지 않는다. 네트워크 주소가 같은 요청을 짧게 묶는 남용 방지 키일 뿐이다.

하나의 네트워크 키에 다음 고정 5분 창 한도를 적용한다. 창은 Unix 시각 기준으로 정렬되며, 기존 쿠키도 Presence 전체 요청 한도에는 포함된다.

| 대상 | 5분당 허용량 |
| --- | ---: |
| 유효한 이용 집계 | 600건 |
| 신규 Presence 토큰 발급 | 120개 |
| 기존 쿠키 갱신을 포함한 Presence 전체 요청 | 1,200건 |

초과 요청은 DB 쓰기 전에 빈 429와 창이 끝날 때까지의 `Retry-After`(초)를 반환한다. 신규 토큰 한도에 도달해도 같은 키의 기존 쿠키는 전체 요청 한도 안에서 갱신할 수 있다. 해시 계산 중 창 경계를 지난 내부 요청은 직전 창 키도 받아 일시적인 통신 실패를 줄인다. 창 경계에서는 앞뒤 창의 허용량이 짧은 시간에 모두 사용될 수 있다.

메모리 맵은 최대 4,096개 키만 유지한다. 가득 차면 새로운 키는 429이고 이미 등록된 키는 남은 허용량을 쓸 수 있다. 다음 5분 창의 요청 또는 기존 DO alarm에서 키를 지운다. alarm은 집계 정리와 활동 만료를 함께 처리하며, 장애로 늦어지면 실제 메모리 정리 시각도 늦을 수 있다. DO 퇴거나 재시작은 이 짧은 제한 상태를 초기화하지만 기존 SQL 전역 상한을 초기화하지 않는다.

운영 Cloudflare 요청에는 edge 힌트가 제공된다. 힌트가 없거나 잘못된 비-Cloudflare·로컬 요청은 이용 집계와 신규 Presence 발급을 503으로 끝낸다. 이미 ledger에 존재하는 유효한 쿠키만 쿠키별 메모리 허용량 1,200건/5분 안에서 갱신할 수 있다. 이 예외도 새 토큰을 만들지 않으며, 알 수 없거나 만료된 쿠키로 우회할 수 없다. 로컬 Node fixture는 문서용 IP 대역의 합성 edge 힌트를 사용하며 운영에 합성 요청을 보내지 않는다.

같은 회사·가정·통신사 등 공유 NAT 이용자는 네트워크 허용량을 나눠 쓴다. 주소 변경, 분산 요청, 창 경계, DO 재시작으로 제한 효과가 줄어들 수 있다. 거절 요청도 Worker와 DO 호출 한도를 소비하므로 무료 요청 quota 고갈이나 DDoS 자체를 막는 장치는 아니다. 사람·기기·고유 방문자를 인증하거나, 모든 자동화를 구별한다고 표현하지 않는다. 정적 페이지·검색·학습 자료는 이 API 제한에 의존하지 않는다.

공개 사이트 검증에는 브라우저 DNT를 켜서 집계를 끈다. 합성 집계는 로컬 SQLite 테스트 및 모든 요청을 loopback으로 가로채는 `node --experimental-strip-types --test scripts/verify-usage-client.ts`에서만 만든다. 운영 `/api/usage`로 테스트 이벤트를 보내지 않는다.

## 공식 근거

- [Durable Objects Data Studio](https://developers.cloudflare.com/durable-objects/observability/data-studio/): SQLite 데이터 조회와 기존 Worker 권한.
- [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/): Free 한도와 초과 시 실패 처리.
- [Web Analytics FAQ](https://developers.cloudflare.com/web-analytics/faq/): 사용자 정의 이벤트 미지원, 수집 누락과 표본화 가능성.

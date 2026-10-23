# Academy 유기적 유입·실제 재생 확대

작성 기준: 2026-10-24. 이 문서는 콘텐츠 초안과 측정 계획입니다. 외부 채널 발행·연락·광고·예약 자동화는 실행하지 않습니다. D0는 이번 변경의 운영 배포 확인일이며, 아직 날짜를 고정하지 않습니다.

## 목표와 현재 근거

검색·소개 페이지에서 프로젝트를 이해하려는 방문자를 공개 교육 영상으로 연결하고, 링크 클릭과 실제 재생을 구분합니다. 주된 확인 지표는 GA4 `video_start`이며 `video_complete`는 보조 지표입니다. 순위·조회수·전환 증가를 보장하지 않습니다.

- 공개 영상은 7편, 읽기 가이드는 8개입니다. EP.01–06과 보충편 EP.05-1이 공개되어 있습니다. 읽기 가이드 번호와 영상 회차는 서로 다릅니다.
- EP.01은 BOT Chain·CaryPact·ODYSSEY와 OneAI의 관계를 소개합니다. 공식 YouTube watch-page 원문에서 검증한 길이는 101초입니다. 근거: `assets/content/academy-video-duration-sources.json`.
- 교육 요약은 제공 자료를 정리한 내용이며 영상 대본이 아닙니다. 현재 제공 기능, 정확한 DApp 선후 관계, 이용자·매출·수익 성과를 추정하지 않습니다.
- 검색 허용 목록은 기존 10개 경로를 유지합니다. Academy에서 색인 허용 대상은 `/academy`, `/academy/01`입니다. 나머지 수업·금융 조건·미공개·운영 화면의 `noindex`를 유지합니다.
- 실제 플레이어 시작·종료는 기존 GA4 `G-J2MFSGQ10E` 및 익명 집계에 연결되어 있습니다. 현재 최근 28일 유입·재생 기준값은 이 작업에서 조회하지 못했으므로 **미확인**입니다. 미확인을 0으로 기록하지 않습니다.

## 이번 적용 범위와 후속 조건

기존 페이지와 디자인을 활용해 Academy 제목·설명을 정확한 콘텐츠 수와 주제로 다듬고, EP.01 고유 설명과 세 가지 질문별 안내를 제공합니다. About에서 EP.01로 직접 이동하는 영상 링크를 연결합니다. 공개 프로젝트·BOT Chain 가이드에는 이미 EP.01 링크가 있으므로 중복 진입 블록을 늘리지 않습니다.

질문별 안내는 “BOT Chain은 무엇인가요?”, “CaryPact와 ODYSSEY의 역할은 무엇인가요?”, “OneAI는 어떤 구상인가요?”처럼 기존 공개 자료에 답이 있는 내용으로 제한합니다. 근거는 `src/data/guides.json`의 `botchain-carypact`, `project-overview`, 공식 링크 및 V5 16·33–35쪽입니다. 자료상 계획과 현재 제공 범위를 구분하는 설명을 유지합니다.

공식 YouTube watch-page 원문에서 EP.01의 첫 게시 시각 `2026-10-18T16:00:13-07:00`, 영상 고유 썸네일, 제목·채널·101초 길이를 추가 검증했습니다. 원문 SHA-256과 추출 값을 `assets/content/academy-ep01-search-metadata-source.json`에 보관합니다. EP.01의 6개 언어 페이지에만 `VideoObject`를 넣으며, 이름은 표시된 영상 제목, 설명은 화면에 보이는 번역 요약, 영상 원어는 한국어입니다. 검증하지 않은 영상 파일 주소·조회수·발행자 주장은 넣지 않습니다. 구조화 데이터가 검색 특수 노출을 보장하지 않으며 FAQPage는 추가하지 않습니다.

## 4주 콘텐츠 캘린더 초안

운영자가 직접 관리하고 발행 권한을 가진 기존 채널에서 사용할 초안입니다. 발행 전 원영상·공식 안내와 문구를 대조합니다. 영상 제작·추가 업로드를 전제하지 않습니다.

| 주차 | 기존 채널용 콘텐츠 초안 | 사이트에서 이어볼 내용 | 외부 링크의 campaign |
| --- | --- | --- | --- |
| 1주 | “BOT Chain·CaryPact·ODYSSEY, 각각 어떤 역할일까요?” 세 이름의 역할을 짧게 설명하고 “한국어 EP.01 1분 41초와 출처 함께 보기”로 연결 | EP.01 영상·세 질문·원자료 | `project_ep01_w1` |
| 2주 | “OneAI가 제시하는 다섯 기능은?” 질의응답·협업·창작·파일 처리·에이전트를 소개하되 발표 기준 계획과 실제 제공 기능의 확인 필요를 함께 표기 | 기존 EP.06 영상·자료상 계획 구분 | `oneai_ep06_w2` |
| 3주 | “영상 회차와 읽기 가이드 번호가 다른 이유” 공개 영상 7편과 읽기 가이드 8개를 구분하고, 처음이면 EP.01부터 또는 관심 주제로 선택하도록 안내 | Academy 공개 영상 목록·기존 순서 이동 | `academy_route_w3` |
| 4주 | “처음 들어온 분이 자주 확인하는 세 가지” 1주차 질문을 활용한 짧은 복습. 새로운 사실·성과를 덧붙이지 않고 EP.01로 연결 | EP.01 영상·질문별 안내 | `project_recap_w4` |

주 1회 발행을 가정한 검토안입니다. 4주차 내부 작업은 성과 확인과 다음 콘텐츠 결정이며, 결과 수치를 확인하기 전 홍보 문구로 사용하지 않습니다. 기존 공식 YouTube 설명란·관리 중인 커뮤니티의 활용 가능 여부와 편집 권한은 별도 확인이 필요합니다.

## 외부 유입 UTM 링크

기존 수집기는 `utm_source`, `utm_medium`, `utm_campaign`만 받습니다. 각 값은 영문자로 시작하는 1–64자의 영문·숫자·밑줄·마침표·하이픈 토큰입니다. 개인 이름·연락처·사용자 ID를 넣지 않습니다. 사이트 내부 About·가이드·Academy 이동에는 UTM을 붙이지 않습니다.

YouTube 설명란용 한국어 링크 초안:

| 콘텐츠 | 정확한 링크 |
| --- | --- |
| 1주 EP.01 | `https://osey.app/academy/01?utm_source=youtube&utm_medium=organic_video&utm_campaign=project_ep01_w1#video-01` |
| 2주 EP.06 | `https://osey.app/academy/02?utm_source=youtube&utm_medium=organic_video&utm_campaign=oneai_ep06_w2#video-06` |
| 3주 영상 목록 | `https://osey.app/academy?utm_source=youtube&utm_medium=organic_video&utm_campaign=academy_route_w3#academy-published-videos` |
| 4주 EP.01 복습 | `https://osey.app/academy/01?utm_source=youtube&utm_medium=organic_video&utm_campaign=project_recap_w4#video-01` |

운영 중인 커뮤니티 게시물용 예시: `https://osey.app/academy/01?utm_source=community&utm_medium=organic_social&utm_campaign=project_ep01_w1#video-01`. 발행할 매체가 확인되면 `community`를 실제 매체를 뜻하는 일정한 영문 토큰으로 바꾸고 기록합니다. YouTube용 링크를 다른 채널에 그대로 복사하지 않습니다.

외국어 콘텐츠에는 해당 언어 페이지 경로를 사용합니다. 예: `https://osey.app/en/academy/01?utm_source=youtube&utm_medium=organic_video&utm_campaign=project_ep01_w1_en#video-01`. 지원 경로는 한국어 기본 경로와 `/en`, `/zh-CN`, `/ja`, `/es`, `/id`입니다. 원영상이 한국어라는 안내를 유지하며 번역 자막이 있다고 추정하지 않습니다.

## 기준선과 확인 일정

현재 28일 기준선은 미확인입니다. GA4 접근이 가능한 운영자가 D0 직전 28일의 세션 수, 유입 소스/매체, Academy 도착 페이지, `video_start` 원본 이벤트 수·발생 세션 수, `video_complete` 수를 기록합니다. GA4 연결 이전이나 처리 중인 기간은 수집 불가로 표시합니다. 최소한 아래 값을 남기고 보고서 기간·시간대를 함께 기록합니다.

| 항목 | 현재 값 | 확인 방법 |
| --- | --- | --- |
| 최근 28일 Organic Search 세션과 Academy 유입 | 미확인 | GA4 획득 보고서, 세션 소스/매체·도착 페이지 |
| 최근 28일 `video_start` 및 시작 세션 수 | 미확인 | 이벤트 보고서·탐색, `video_id`·`lesson_id`·`locale` |
| 최근 28일 `video_complete` | 미확인 | 이벤트 보고서, 영상별 분리 |
| 검색 노출·클릭·색인 상태 | 미확인 | Search Console 접근·설정 확인 후 조회 |

첫 확인은 **D+14**입니다. 배포 뒤 14일과 직전 14일처럼 길이가 같은 구간을 비교하고, 수집 가능한 기간이 짧다면 관측 기간을 명시합니다. 28일 전체 평가는 D+28에 합니다. 이 일정은 제안이며 자동 확인·알림을 생성한 것은 아닙니다.

- 핵심 비교: Organic Search 및 `youtube / organic_video`별 `video_start`가 발생한 세션 수와 시작 세션 비율. 첫 평가의 가설은 “설명이 명확한 검색 진입과 직접 링크가 실제 재생까지 이어진다”입니다. 기준값 확인 전 수치 목표를 정하지 않습니다.
- 보조 비교: 영상별 `video_start`·`video_complete` 원본 이벤트와 종료/시작 비율. 서로 다른 시기·영상을 합친 비율은 의미가 약하므로 같은 영상·기간끼리 비교합니다.
- 처리 지연·소량 표본·시즌 차이·동시 변경을 함께 기록합니다. 증가를 이번 변경의 인과 효과로 단정하지 않습니다.

`video_start` 주요 이벤트는 세션당 한 번으로 집계되어 여러 영상의 원본 시작 수와 다릅니다. `video_complete`는 시작 뒤 플레이어 종료 신호로, 끝으로 건너뛰어도 발생할 수 있어 전체 시청률·학습 완료율이 아닙니다. 외부 YouTube 시청은 사이트 GA4로 관찰하지 못합니다. DNT/GPC·분석 거부·차단 브라우저는 빠질 수 있습니다. 운영 통계 검증을 위해 가짜 재생이나 전환을 전송하지 않습니다.

## 참고

- 저장된 카탈로그와 출처: `src/data/academy.ts`, `assets/content/academy-video-duration-sources.json`, `assets/content/academy-ep01-search-metadata-source.json`, `src/data/guides.json`.
- 수집 범위·한계와 UTM 규칙: [GA4 운영 문서](ga4-academy.md).
- 공개 색인 범위: `src/lib/indexing-policy.ts`, [기존 승인 요구사항](superpowers/specs/2026-10-23-academy-viewing-growth.md).
- Google은 영상 중심 페이지의 고유 제목·설명을 권장합니다. [영상 SEO 공식 문서](https://developers.google.com/search/docs/appearance/video).
- `VideoObject` 필수 항목은 고유 제목·영상 썸네일·첫 게시일입니다. [Google 공식 속성 안내](https://developers.google.com/search/docs/appearance/structured-data/video).

## 구현·검증 기록

2026-10-24, 기존 운영 코드 `74c4381`을 기준으로 Academy·EP.01의 고유 제목·설명과 Open Graph, EP.01의 세 질문, About의 직접 영상 링크를 반영했습니다. 다섯 번역 사전은 신규 14개 문구씩 보강했습니다. 소유자가 제공한 Search Console 공개 확인 토큰을 루트 메타데이터에 넣었으며, 실제 소유권 확인·사이트맵 제출 상태는 배포 후 별도로 확인합니다. 새 색인 경로나 영상은 추가하지 않았습니다.

- `npm run build:release` 통과: 콘텐츠 발행 검사, 단위 테스트 300개, TypeScript, 다섯 언어별 1,227개 문구, 6개 언어 정적 출력 1,620개 파일. 기존 60개 사이트맵 URL·색인 헤더·승인 이미지 원본 검증을 포함합니다.
- `node scripts/verify-academy-content-seo.mjs` 통과: Chrome 6개 언어 × 320px/1440px 12개 사례. 홈페이지 `head`의 Search Console 토큰, 고유 메타데이터, 101초 길이 안내, EP.01의 서버 렌더링 영상 구조화 데이터와 다른 수업에서의 제외, 세 질문·출처 링크, About의 키보드 영상 진입, 좁은 화면 줄바꿈을 확인했습니다. 1440px 사례는 JavaScript 없이 확인했습니다.
- 로컬 QA는 모든 외부 요청을 차단하고 DNT/GPC를 적용했습니다. 실제 YouTube 재생이나 운영 통계 이벤트를 만들지 않았습니다. 한국어·스페인어 320px 질문 화면을 시각 확인했습니다.
- WebKit 검사는 로컬 실행 파일 `webkit-2370/pw_run.sh`가 없어 시작하지 못했습니다. Chrome 결과를 WebKit 통과로 대신 표기하지 않습니다.

이 기록은 코드·출력·동선 검증이며 검색 순위, 실제 시청 증가, Search Console 소유권 확인 완료의 증거는 아닙니다.

## 네이버 소유권 확인 태그 추가

2026-10-24, 사용자의 네이버 약관 승인 후 제공된 공개 확인 토큰을 루트 `metadata.verification.other`에 추가했습니다. 기존 Google 확인 토큰을 보존하며 색인 허용 목록·영상·화면·통계 수집은 바꾸지 않습니다.

`npm run typecheck`, 운영 색인 설정의 `npm run build:static`, `node scripts/verify-academy-content-seo.mjs --head-only`가 통과했습니다. 정적 출력 1,620개 파일과 기존 색인 정책을 검증하고, 6개 언어 홈페이지의 서버 출력 `head`에서 Google·네이버 확인 태그가 각각 한 번씩 존재함을 확인했습니다. 이번 태그 추가에는 전체 브라우저 검사를 반복하지 않았습니다. 실제 네이버 소유권 확인과 사이트맵 제출은 운영 배포 후 별도로 확인해야 합니다.

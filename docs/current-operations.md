# 현재 운영 가이드

2026-10-22 소스·기존 운영 기록 기준. 이 문서를 작성하며 계정 권한·도메인·배포·데이터·토큰을 변경하거나 복구를 실행하지 않았다. 최신 운영 버전 ID와 Cloudflare 화면 상태는 실제 작업 직전에 확인한다.

## 서비스와 릴리스

| 항목 | 현재 구성과 근거 |
| --- | --- |
| 공개 주소 | `https://osey.app`, `https://www.osey.app`; 대표 origin은 `https://osey.app` |
| Cloudflare Worker | `osey-community-web`, `worker/index.ts` ([설정](../wrangler.jsonc)) |
| 정적 자산 | `out/`, `ASSETS` binding; `/api/presence`·`/api/usage`만 Worker 우선 실행 |
| 저장소 | SQLite-backed `PresenceCounter`, binding `PRESENCE`, migration `presence-sqlite-v1`; 객체 이름 `osey-active-browsers-v1` |
| Git 자동 배포 | 비공개 `jhyuktiger/osey-community-web`, `feat/odyssey-osey-community-mvp` |
| 빌드 | Node24.14.0, `npm ci --include=dev && npm run build:release` |
| 배포 | `npm run deploy:static`; 공개 주소·검색 정책·기존 서비스 구성을 고정해 검사 |

Git 연결과 토큰의 기존 설정 근거는 [최초 공개 배포 기록](30-public-release-preparation.md), 현재 동작은 [릴리스 스크립트](../scripts/build-release.mjs), [배포 스크립트](../scripts/deploy-static.mjs), [구성 검사](../scripts/check-presence-config.mjs)에 있다. Free 플랜 확인은 2026-10-21 기록이며 이후 요금·한도는 작업 시 계정에서 확인한다. 도메인 갱신료는 별도다.

영상 게시 전에는 `npm run test:content`로 카탈로그·번역·문의·집계 참조·원문 근거와 README 발행 목록의 일치를 확인한다. 이 명령은 기본 읽기 전용이며, 검증을 통과한 목록 갱신만 명시적인 `npm run test:content -- --write`로 수행한다.

7개 언어의 배치·문단은 [2026-10-26 정리 기록](2026-10-26-multilingual-layout.md)을 참고한다. 루프백 미리보기에서 `TEST_ALL_CONTENT=1` 가독성 검사와 `npm run test:multilingual-layout`을 사용하면 전체 상세 글과 펼친 학습·문의 상태, 좁은 태블릿 경계를 확인할 수 있다. 두 배치 검사는 공개 주소에서 적극적 fixture를 실행하지 못하도록 제한한다.

FAQ 정렬·접힌 주제 도구와 마지막 영상의 참여 전 확인 연결,07/08 쉬운 요약은 [2026-10-29 정리 기록](2026-10-29-support-learning-refinement.md)을 참고한다. 루프백7603에서 `npm run test:support-learning`을 실행하고,기존 `verify-headquarters-qa.mjs`로 질문 필터·별칭·복귀를 함께 확인한다. 새 검사는 공개주소의 적극적 fixture를 실행 전에 거부하며,실제 공개배포 검증은 별도의 보호된읽기전용 절차로 한다.

가이드의 원문 쪽수는 [명시적 출처 메타데이터](../src/data/guide-source-pages.ts)와 [PDF 대조 근거](../assets/content/guide-source-page-provenance.json)를 함께 관리한다. V5 자료는 별도 인쇄 쪽번호가 없는55페이지 PDF이며, 인용 쪽수는1부터 시작하는 PDF 위치다. 여러 범위는 첫 위치로 열고 전체 인용 범위를 링크 문구에 남긴다. 뷰어가 페이지 fragment를 무시해도 표시된 쪽수로 찾을 수 있다. 문서 전체를 인용한 두 안내에는 임의의 쪽수를 붙이지 않는다.

관련 글의 복귀는 원래 검색·필터·보기와 행 위치를 같은 탭에서 이어간다. 새 목록 선택은 이전 연속 이동 상태를 초기화한다. 새 탭·재로드는 필터 URL을 유지하지만 같은 탭의 추가 행 복귀 권한을 새로 만들지 않는다. 로컬 미리보기를7575포트에서 실행한 뒤 `npm run test:guide-source-footer`로 관련 글·PDF·하단 안내의 회귀를 확인한다. 운영 URL은 `TEST_PASSIVE=1` 읽기 전용 모드만 허용한다.

명시적인 목록 복귀는 원래 결과 링크에 초점도 돌려준다. 복귀가 끝나기 전에 사용자가 입력·클릭·초점 이동을 하면 해당 조작을 우선한다. PDF 용량은 원본 파일의 `source.bytes`를 사용하며, `preview.bytes`와 구분한다. 원본을 바꿀 때는 승인된 해시와 생성 메타데이터도 함께 검증한다. 메뉴·보조 카탈로그는 마우스 접근·키보드 초점이 있을 때 미리 불러오며, 주요 시작·다음 학습의 기존 미리 불러오기는 유지한다.

7580포트의 로컬 미리보기에서 `npm run test:focus-pdf-prefetch`로 결과 초점·PDF 안내·보조 링크 동작을 확인한다. 다른 로컬 포트는 `TEST_BASE_URL`을 지정한다. 이 적극적 검사는 운영 주소를 거부한다. 공개 검증은 앞의 passive 절차로 진행하고, 미리 불러오기 변경의 전송량 비교는 같은 브라우저·화면·관찰 시간·캐시 조건을 사용한다.

기존 익명 집계는 [비공개 이용 보고서 절차](private-usage-report.md)에 따라 SELECT로 내보내고 `npm run report:usage`로 로컬 HTML을 만든다. 실제 내보내기·보고서는 `private-reports/`에만 보관하며 Git과 배포에 포함하지 않는다. 자동 예약·공개 조회 API·GA4/YouTube 지표 합산은 추가하지 않는다.

로컬에서 `npm run build:release`로 검증된 정적 결과를 만들고 `npm run preview:static`으로 확인한다. `npm run deploy:static -- --dry-run`은 업로드하지 않는다. 실제 배포는 검토한 변경을 연결 브랜치에 push하거나, 기존 인증 환경에서 `npm run deploy:static`을 실행한다. 자동 배포의 성공 상태와 적용된 버전은 Cloudflare **Workers & Pages → osey-community-web → Deployments**에서 확인한다. 빌드 성공과 실제 운영 배포 성공을 따로 기록한다.

## 도메인·배포 뒤 확인

작업 전후 같은 Cloudflare Worker의 **Settings → Domains & Routes**에서 `osey.app`·`www.osey.app` 두 Custom Domain이 연결되어 있는지 확인한다. [wrangler.jsonc](../wrangler.jsonc)의 두 routes와 비교하고 TLS 오류 없이 두 호스트의 홈·깊은 경로가 열리는지 확인한다. 대표 canonical은 `https://osey.app`이며 `www` 리디렉션 여부를 추측하지 말고 응답으로 확인한다.

최소 확인 항목은 홈·Academy·`/academy/06#video-05-1`·자료실·문의, 언어 전환, [자동 생성 발행 목록](../README.md#academy-발행-목록)의 공개 영상·학습 가이드, 공유 이미지·현재 Academy 사진, 없는 경로의 404다. 검색 노출은 원본 10경로의 7개 언어 대응 URL만 허용하므로 `/sitemap.xml`의 70개 URL을 확인한다. Academy 허브 `/academy`와 공개 프로젝트 소개 `/academy/01`은 선별 공개하며, 나머지 Academy 수업·금융 조건·DEMO의 noindex/nofollow와 헤더 제외 정책은 유지한다. 전체 noindex 모드에서는 Academy를 포함한 모든 경로가 제외된다. 관련 자동 HTTP 검사는 다음과 같다.

```sh
TEST_BASE_URL=https://osey.app TEST_STATIC_EXPORT=1 TEST_SITE_INDEXING=public-guides npm run test:deployment
```

이 HTTP 검사는 운영 집계 POST를 생성하지 않는다. 공개 브라우저 QA는 DNT/GPC 적용 및 이용/접속/RUM 전송 차단 fixture를 사용한다. `scripts/verify-academy-mobile-video.mjs`의 공개 fixture가 그 예다. 일반 로컬 브라우저 검사를 주소만 바꿔 운영에 실행하지 않는다. 사용량은 [운영자 SELECT 조회](usage-analytics-operator.md)로 확인하며 진단용 가짜 이벤트를 보내지 않는다.

## Worker 버전 롤백

정상 버전으로 되돌려야 할 때 사용하는 절차다. 이 문서는 실제 롤백 훈련 완료나 특정 과거 버전의 현재 복원 가능성을 주장하지 않는다.

1. **Deployments**에서 현재 적용 버전·대상 정상 버전의 전체 ID, 생성 시각, 대응 Git 커밋과 장애 범위를 기록한다. 진행 중인 자동 빌드·배포가 있는지 확인하고, 복구 중 새 push나 별도 배포를 겹치지 않는다.
2. 대상 버전의 `PresenceCounter` binding·migration과 현재 SQLite 테이블을 비교한다. 현재 객체 생성 전 버전이나 클래스 변경을 가로지르는 버전을 임의 선택하지 않는다. Cloudflare가 호환성 문제로 롤백을 거부하면 binding·migration을 지워 강제하지 말고 현재 저장소와 호환되는 수정 버전을 배포한다.
3. 기존 권한으로 **Workers & Pages → osey-community-web → Deployments**에서 대상 버전의 `… → Rollback`을 선택한다. 이 작업은 운영 트래픽을 바꾸므로 기록된 대상 버전을 재확인한다. 완료 뒤 새 deployment의 대상 버전과 트래픽 100%를 확인한다.
4. 두 Custom Domain 연결을 유지한 채 위 도메인·정적 화면·언어·영상·사진·404·색인 정책을 다시 확인한다. 롤백한 버전이 지원하는 두 API 경계와 집계 조회도 확인하고 기존 데이터가 그대로 남는지 대조한다. 과거 버전에 없던 기능까지 성공했다고 기록하지 않는다.
5. 복구 시각·원래 버전·대상 버전·확인 결과를 남긴다. Git 연결 브랜치에는 문제 수정 또는 검토한 되돌림을 반영하고, 다음 자동 배포가 장애 버전을 재적용하지 않도록 한다.

Cloudflare는 최근 공개 버전 100개 범위에서 롤백을 제공하고 연결 리소스의 데이터를 되돌리지 않는다. DO 클래스 생성·삭제 등 migration 경계를 가로지르는 롤백은 제한된다. 절차 근거: [Cloudflare Rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/). 오래된 운영 기록에 나온 짧은 버전 ID를 현재의 정상 복구 대상으로 고정하지 않는다.

## SQLite 데이터·백업의 경계

현재 객체에는 `active_browsers`(임시 활동 token·시각), `usage_daily`, `usage_counts`(날짜·고정 행동/콘텐츠/언어별 횟수)가 있다. [Worker](../worker/index.ts)와 [집계 스키마](../worker/usage-core.ts)가 실제 테이블을 정의한다. 앱의 보존 정책은 활동 5분·이용 집계 최근 90개 UTC 날짜이며, 정상 정리·한도·장애의 영향은 [집계 문서](usage-analytics-operator.md)에 구분되어 있다.

Worker 코드를 롤백해도 SQLite 행이나 테이블 구조가 이전 시점으로 복원되지 않는다. `CREATE TABLE IF NOT EXISTS` 역시 과거 schema로 되돌리는 도구가 아니다. 데이터 복원이 필요하면 대상 시점과 그 이후 유실 범위, 현재/복구 후 코드의 schema 호환성을 별도로 검토한다. Data Studio의 SELECT 조회를 데이터 복구로 표현하지 않는다.

현재 저장소에는 운영 SQLite의 외부 백업 생성·정기 내보내기·복구 완료 기록이나 PITR 실행용 관리 기능이 없다. `backups/2026-10-11/`와 Git 이력은 원본 자료·소스 보존이며 운영 집계 백업이 아니다. Cloudflare의 SQLite DO는 최근 30일 PITR API를 제공하지만, 이 앱에서 대상 bookmark 확보·복원 실행·복원 후 검증을 수행했다는 근거는 없다. 플랫폼의 기능 지원과 이 사이트의 실제 백업·복원 검증을 구분한다. [Cloudflare SQLite/PITR 문서](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/#pitr-point-in-time-recovery-api).

새 namespace 생성·객체 삭제·migration 수정·PITR 호출은 일반 화면 장애의 Worker 롤백 절차에 포함하지 않는다. 현행 구조의 데이터를 바꾸는 복구는 별도 검토한 작업으로 진행한다.

## 배포 토큰 갱신

[2026-10-17 등록 기록](30-public-release-preparation.md)에 따르면 사용자 토큰 이름은 `OSEY community Git deploy`, Builds 등록 이름은 `osey-community-web-production-build`, 만료는 **2027-10-17 00:00 KST**다. 당시 권한은 기존 계정의 `Workers Scripts: Edit`, `Workers Builds Configuration: Edit`이며 서비스 하나로 제한된 토큰은 아니다. 이 값은 당시 기록이므로 갱신 전 현재 토큰의 상태·만료·Builds 선택을 계정에서 재확인한다.

만료 전 운영 권한자가 기존 계정·필요 범위와 유효기간을 검토해 인증을 갱신하고, 해당 Worker의 Builds가 갱신한 인증을 사용하도록 설정한다. 이후 승인된 배포의 성공 상태를 확인한 뒤 기존 인증의 폐기 여부를 판단한다. 토큰 값을 Git·문서·명령 인자·스크린샷에 기록하지 않는다. 토큰 만료는 다음 배포 인증에 영향을 주며, 이미 배포한 정적 사이트가 만료 시 자동 종료된다는 뜻은 아니다.

## 이전 운영 문서

[Mac·Named Tunnel 복구](26-free-static-hosting.md#mac-독립-확인과-롤백)는 Cloudflare 정적 전환 당시 보존한 역사 기록이다. 현재 Worker 장애 복구를 위해 Custom Domain을 제거하거나 이전 CNAME/Mac 서버를 재활성화하는 것이 기본 절차는 아니다. 도메인·호스팅 전환이 별도 결정된 경우에만 당시 기록과 현재 상태를 다시 대조한다. 사이트 또는 YouTube 채널의 계정 이전·소유권·권한 변경은 이 가이드에서 실행하거나 완료했다고 간주하지 않는다.

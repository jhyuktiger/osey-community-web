# ODYSSEY × OSEY 교육·안내 플랫폼

2026-10-26 소스 기준. ODYSSEY는 플랫폼, OSEY는 교육·미디어 브랜드입니다. [홈](https://osey.app), [OSEY Academy](https://osey.app/academy), [공유 진입](https://osey.app/share/osey)을 Cloudflare에서 제공합니다. 페이지·검색·학습 자료는 정적 자산이며 익명 활동 표시와 이용 행동 집계만 별도 Worker·SQLite-backed Durable Object를 사용합니다.

서비스·배포·도메인·복구·토큰 관리는 [현재 운영 가이드](docs/current-operations.md), 익명 집계 조회와 수치의 의미는 [이용 집계 운영 문서](docs/usage-analytics-operator.md)를 참조하세요. 이전 Mac 서버·터널 문서는 도입 당시의 역사 기록입니다.

권한자가 내보낸 집계를 로컬에서 검토하는 [비공개 이용 현황 보고서](docs/private-usage-report.md)도 제공합니다. 실제 집계 파일과 생성 보고서는 Git·공개 사이트·배포 자산에 포함하지 않습니다.

## 현재 제공 범위

| 영역 | 제공 기능 | 경계 |
| --- | --- | --- |
| 홈·소개·시작 | 프로젝트 관계·로드맵 설명, 최근 학습, 6개 관심 주제별 학습 요약·가이드와 순서별 이동 | 공개 자료 기반 안내 |
| OSEY Academy | 아래 자동 생성 발행 목록의 공개 영상·학습 가이드, 영상/요약 바로가기, 공개 회차 이동, 검색·주제·목록 복귀 | 공개 회차와 읽음 기록은 별도 구성 |
| 자료실 | 가이드 19개, 본문·표·출처·개정일, 검색·단계·주제·정렬, 북마크·읽던 위치·목록 복귀 | 읽기 기록은 이 브라우저에 저장 |
| 노드·스테이킹 | 노드 4종 비교, 기간·M 배수 안내, 2026-10-16 공고의 2026-11-01 신규 노드 혜택 변경과 원문 비교 | 구매·예치·출금 실행 없음 |
| 도움말·문의·자료 | 본사 98문답을 정리한 질문 80개와 사이트 도움말 10개, 핵심 질문 8개·분야·검색·원문 근거, 관련 가이드, 내용·영상·선택 조건을 담은 문의 문구, 복사·이메일 앱 연결, PDF 3종 첫 페이지 확대·원문 | 사이트가 문의를 접수하거나 이메일을 전송하지 않음 |
| 7개 언어 | 한국어·영어·중국어 간체·일본어·스페인어·인도네시아어·베트남어, 언어별 검색·안내·메타데이터 | 영상·PDF·이미지 속 문구는 원문 언어 유지 |
| 공통 | 통합 검색(⌘/Ctrl+K), 모바일 메뉴, 공유, 라이트/다크, 키보드 포커스·움직임 줄이기 대응 | 자동 브라우저 검증과 실기기 검증은 구분 |
| 익명 집계 | 최근 5분 활동 브라우저 표시, 날짜·행동·고정 콘텐츠 ID·언어별 이용 횟수 | 고유 인원·개인 여정·영상 시청 완료·문의 전송 성공을 측정하지 않음 |
| 대시보드 | 계정·노드·ODS·추천·팀·활동 화면 구조 | DEMO, 실제 계정·자산 미연결 |

<!-- academy-inventory:start -->
### Academy 발행 목록

학습 가이드 8개 · 공개 영상 9개 · 최근 공개 EP.08

| 회차 | 제목 | 학습 가이드 | 영상 길이 |
| --- | --- | --- | --- |
| EP.01 | [오디세이, 어떤 프로젝트인가요?](https://www.youtube.com/shorts/lgdE_U85d4I) | [01](https://osey.app/academy/01#video-01) | 1:41 |
| EP.02 | [노드, 도대체 뭘 사는 걸까요?](https://www.youtube.com/shorts/ZnJChR1Oc10) | [05](https://osey.app/academy/05#video-02) | 1:02 |
| EP.03 | [ODS는 어떻게 만들어지고 배분될까?](https://www.youtube.com/shorts/mBJbeowHO_I) | [03](https://osey.app/academy/03#video-03) | 2:58 |
| EP.04 | [ODS 스테이킹, 어떻게 작동할까요?](https://www.youtube.com/shorts/6fuUSlkWnpc) | [04](https://osey.app/academy/04#video-04) | 2:58 |
| EP.05 | [추천 보상과 VIP 보상은 어떻게 이루어질까요?](https://www.youtube.com/shorts/lq0XpqfWpg4) | [06](https://osey.app/academy/06#video-05) | 2:37 |
| EP.05-1 | [VIP 등급은 어떻게 달성할까요?](https://www.youtube.com/shorts/DM4ZV21jXyM) | [06](https://osey.app/academy/06#video-05-1) | 2:50 |
| EP.06 | [OneAI, 어떤 서비스를 이용할 수 있을까요?](https://www.youtube.com/shorts/W0BkfjaXuj8) | [02](https://osey.app/academy/02#video-06) | 2:21 |
| EP.07 | [오디세이의 AI 사업은 어디까지 확장될까요?](https://www.youtube.com/shorts/j_dO-7a8OSY) | [07](https://osey.app/academy/07#video-07) | 2:48 |
| EP.08 | [오디세이가 바라보는 글로벌 비전](https://www.youtube.com/shorts/XwOawZVuo9o) | [08](https://osey.app/academy/08#video-08) | 2:48 |

이 목록은 `src/data/academy.ts`에서 생성합니다. 변경 후 `npm run test:content -- --write`로 갱신하고 기본 검사로 재확인하세요.
<!-- academy-inventory:end -->

읽음 기록의 ID는 `01`–`08`을 유지합니다. EP.02는 학습 가이드 `05`, EP.05와 보충편 EP.05-1은 같은 학습 가이드 `06`에 연결됩니다. 공개 영상은 추가 불러오기 클릭 없이 플레이어를 표시하며 자동 재생하지 않습니다. 읽음 체크는 수동 표시이며 영상 시청·수료 인증이 아닙니다. 북마크·읽음·테마는 계정과 동기화하지 않으며 저장소가 제한되면 가능한 현재 탭 상태와 안내를 제공합니다.

승인된 [OSEY YouTube 채널](https://www.youtube.com/@Osey-j7t), [ODYSSEY 공식 홈페이지](https://www.odyssey.site/), 문의 이메일 `0sey7ya@gmail.com`(맨 앞은 숫자 0)을 연결합니다. 공식 홈페이지를 직접 가입·구매 주소로 표시하지 않습니다. 구매·가입·지갑 연결·결제·서명·예치·출금·회원 인증·관리자 권한은 구현하지 않았습니다. DEMO의 `--`는 미조회 상태입니다.

홈과 Academy의 현재 대표 사진은 손 위 Academy 로고를 합성한 승인 자산 `public/brand/osey-academy-guide-seal-v2.webp`와 반응형 640/1086px WebP입니다. 승인된 로고 합성 이미지의 [사진 출처·편집·검증 기록](docs/verification-2026-10-22-learning-path-continuity.md)을 보존하며, 공유 미리보기는 기존 `osey-academy-ivory-v2.jpg`를 유지합니다.

## 실행과 정적 릴리스

Node.js의 프로젝트 기준은 [`.node-version`](.node-version)의 **24.14.0**이며 `package.json`의 지원 하한은 22.18.0입니다. 의존성은 lockfile로 고정합니다.

```sh
npm ci
npm run dev
```

[로컬 개발 화면](http://127.0.0.1:3000)은 한국어 소스용입니다. 7개 언어의 실제 배포 결과를 확인하려면 정적 릴리스를 사용합니다.

```sh
npm run build:release
npm run preview:static
```

`build:release`는 발행 정합성 검사→단위 검사→타입 검사→번역 누락·수치·승인 이미지 검사→격리된 7개 언어 정적 빌드·출력 검증을 수행합니다. 실패하면 중단하고 배포는 실행하지 않습니다. [정적 미리보기](http://127.0.0.1:3001)와 `/en`, `/zh-CN`, `/ja`, `/es`, `/id`, `/vi`에서 결과를 확인합니다. JavaScript가 없을 때도 기본 자료·원문·언어 링크를 제공하고 검색에는 사용 조건을 안내합니다.

### 새 영상 게시 순서

1. 실제 공개된 YouTube 제목·채널·영상 길이를 확인한 뒤 `src/data/academy.ts`의 기존 학습 ID에 영상 정보를 추가합니다. 보충편은 `supplementaryVideos`를 사용하고 읽음 ID를 새로 만들지 않습니다.
2. 공식 watch 페이지의 `videoDetails`에서 확인한 원문 제목·초 단위 길이·채널·확인일·원문 해시를 `assets/content/academy-video-duration-sources.json`에 보존합니다. 원문 제목의 단순 공백 차이는 무시하지만 내용·회차·길이 차이는 검사 실패입니다. 이 기록은 확인 당시의 근거이며 오프라인 검사가 현재 YouTube 공개 상태를 보증하지는 않습니다.
3. 새 콘텐츠 문구의 여섯 언어 사전과 `src/i18n/usage-events.ts`의 영상 ID, `src/i18n/ga4-config.ts`의 고정 영상 메타데이터를 함께 갱신합니다. 계정·태그 ID·동의·수집 권한 설정은 영상 게시 작업에서 바꾸지 않습니다.
4. `npm run test:content`의 오류를 먼저 해결하고, `npm run test:content -- --write`로 위 README 발행 목록만 갱신합니다. 기본 명령은 읽기 전용이며 네트워크 요청·소스 자동 수정·배포를 실행하지 않습니다.
5. `npm run build:release`와 로컬 PC·모바일 확인을 마친 뒤 기존 배포 절차를 따릅니다. 실제 영상 재생 확인은 카탈로그 정합성·iframe 주소 검사와 구분합니다.

현재 Git 배포는 비공개 저장소 [jhyuktiger/osey-community-web](https://github.com/jhyuktiger/osey-community-web)의 `feat/odyssey-osey-community-mvp` 브랜치에 연결되어 있습니다. 검토한 변경을 push하면 Cloudflare Builds가 릴리스 검사와 기존 서비스 배포를 실행합니다. 수동 업로드 없는 검사는 다음과 같습니다.

```sh
npm run deploy:static -- --dry-run
```

인증된 환경의 `npm run deploy:static`은 실제 배포입니다. 명령은 서비스명·두 도메인·Worker/자산·SQLite 구성을 확인하고 공개용 `out/`을 검증합니다. 미리보기용 noindex 빌드나 임의 서비스 인자는 거부합니다. 소스 패키지를 정적 자산으로 업로드하지 않습니다. 전체 절차와 롤백은 [현재 운영 가이드](docs/current-operations.md)를 따릅니다.

일반 Next 서버 확인은 `npm run build` 후 `npm start`이며 한국어 개발 경로입니다. 공유 이미지용 공개 주소는 빌드 전에 `SITE_URL`로 지정합니다. `.env.example`은 로컬 설정 예시입니다. 공개 배포에는 위의 정적 릴리스를 사용합니다.

## 검증

UI 변경은 [OSEY 디자인 품질 기준](docs/osey-design-quality.md)을 함께 확인합니다. 기존 브랜드·사진·다국어·검색·학습 흐름을 유지하며, 확인된 문제부터 작은 범위로 수정합니다.

정적 미리보기 서버가 실행 중인 별도 터미널에서 필요한 검사를 선택합니다. Chrome은 설치된 Google Chrome, WebKit은 설치된 Playwright 브라우저를 사용합니다.

```sh
# 단위·타입 검사
npm test
npm run typecheck
# 격리된 loopback에서 이용 집계 DOM 검사
npm run test:usage-client
# 정적 출력·HTTP·검색
TEST_BASE_URL=http://127.0.0.1:3001 TEST_STATIC_EXPORT=1 TEST_SITE_INDEXING=public-guides npm run test:deployment
TEST_BASE_URL=http://127.0.0.1:3001 npm run test:static-search
# 전체 검사와 결과 로그
TEST_BASE_URL=http://127.0.0.1:3001 TEST_STATIC_EXPORT=1 TEST_SITE_INDEXING=public-guides npm run test:browser-all
TEST_BASE_URL=http://127.0.0.1:3001 TEST_STATIC_EXPORT=1 TEST_SITE_INDEXING=public-guides npm run test:webkit
```

`test:browser-all`과 `test:webkit`은 이용 집계 DOM 검사를 포함하고, 실패한 검사가 있어도 나머지 결과를 모은 뒤 실패 종료 코드를 반환합니다. 결과는 기본 `test-results/full-review/`, `test-results/webkit-review/`에 저장합니다. `TEST_BASE_URL`, `TEST_REPORT_DIR` 또는 `TEST_SCREENSHOT_DIR`, `TEST_BROWSER_ENGINE` 설정은 개별 검사 지원 범위를 확인하세요. 공유 검사는 `TEST_SITE_URL`을 빌드의 `SITE_URL`과 맞춥니다.

최신 기능별 근거는 다음 기록에 있습니다. 각 문서는 해당 변경 시점의 결과이며, 과거 전체 검사 통과를 이번 변경의 전체 통과로 대체하지 않습니다.

- [사이트·채널 연결과 디자인·검증·현재 운영 문서 정리](docs/verification-2026-10-22-acquisition-quality.md)
- [Academy 모바일 영상·앵커·검색 복귀, 248개 단위 검사와 집중 Chrome/WebKit 결과](docs/verification-2026-10-22-academy-mobile-video.md)
- [학습 주제 복귀·이어 읽기·현재 Academy 사진](docs/verification-2026-10-22-learning-path-continuity.md)
- [보충편 EP.05-1의 출처·연결 검증](docs/verification-2026-10-22-ep05-1.md)
- [학습 길잡이·공고 비교·익명 이용 집계](docs/verification-learning-content-usage-2026-10-22.md)
- [기존 다국어 구조와 번역 검증 범위](docs/55-six-language-localization.md)
- [베트남어 확장과 검증](docs/2026-10-26-vietnamese.md)

영상 전송을 fixture로 대체한 배치·이동 검사는 실제 YouTube 재생 완료·시청 시간 검증을 의미하지 않습니다. Chrome/WebKit 모바일 viewport·tap 검사는 물리적 iPhone/Android·출시 Safari·VoiceOver 검사와 구분합니다. 공개 QA는 DNT/GPC를 먼저 적용하고 이용/접속 집계와 RUM 전송을 차단하며 테스트 문의·읽음 기록을 운영에 넣지 않습니다.

## 저장·집계·검색 노출

문의 초안과 준비 체크는 화면에서 처리하고 서버로 제출하지 않습니다. 읽음·북마크·테마 등 독자 상태는 브라우저에 보관합니다. 선택적 `/api/presence`는 5분 만료 임시 쿠키와 최근 활동 시각으로 활동 브라우저를 표시하며 사람 수를 인증하지 않습니다. `/api/usage`는 쿠키·방문자 ID 없이 허용된 행동/콘텐츠/언어의 날짜별 횟수만 최대 90일 집계합니다. IP·이메일·검색어·문의 본문·URL 쿼리·리퍼러를 앱 집계에 저장하지 않습니다.

두 앱 집계는 DNT/GPC를 존중하고 실패 시 탐색을 유지합니다. Cloudflare의 일반 네트워크 처리와 기존 Web Analytics/RUM은 별도이며, 해당 서비스 전체가 앱의 제외 규칙을 따름을 보장하지 않습니다. 집계 한도와 누락·보관·운영자 조회는 [이용 집계 문서](docs/usage-analytics-operator.md)를 확인하세요.

검색 노출은 `SITE_INDEXING=public-guides`와 `SITE_URL=https://osey.app`(끝 슬래시도 허용)이 함께 맞을 때만 활성화합니다. 허용된 원본 경로는 `/`, `/about`, `/start`, `/guides`, `/guides/project-overview`, `/guides/botchain-carypact`, `/guides/wallet-check`, `/guides/reading-sources`, `/academy`, `/academy/01`입니다. 기존 허용 목록을 유지하며 7개 언어 대응 경로 **70개**를 사이트맵·canonical·hreflang으로 연결합니다. 노드·스테이킹·그 밖의 Academy 상세·도움말·DEMO·검색 등 나머지는 `noindex, nofollow`입니다. 개발·설정 누락 빌드는 전부 noindex이며 검색엔진의 실제 등록·색인·순위를 보장하지 않습니다.

## 본사 백문백답 반영

본사 제공 시장 백문백답은 2026년 10월 기준 20쪽·98문답입니다. 원본 PDF의 SHA-256은 `f9dd88a4a356dd38359b38412d8ae7d7b66691a45167c22f9eac0071627b3df2`이며, 추출·문항 대응·교정 기록은 `assets/content/headquarters-qa-provenance.json`에 보관합니다. 이 기록은 번역 대상이나 공개 정적 자산이 아닙니다.

`src/data/headquarters-faqs.json`은 원문 98개를 누락 없이 연결한 80개 해설입니다. `src/data/faq-catalog.ts`가 기존 FAQ와 합쳐 90개 질문을 제공하며, 기존 `faq-1`부터 `faq-20`까지의 주소·문의 맥락을 유지합니다. 첫 진입의 핵심 질문 8개, 전체·분야·검색, JavaScript 없이 전체 질문 읽기, 가이드·Academy의 관련 질문 링크가 같은 데이터를 사용합니다. 동일 질문은 통합 검색에 한 번만 등록하며 원문 질문 표현도 검색에 활용합니다.

본사 문서가 설명하는 구조·조건과 실제 운영 확인은 구분합니다. 10월25%와 11월1일 이후 신규 노드20% 정책을 함께 보존하며, 서킷브레이커 발동 기준·Token 허브의 의미 범위·회원 집계 등의 불일치는 확인 상태를 표시합니다. 원문·발표자료의 기준 시점과 이후 공고를 함께 읽어야 합니다.

`npm test`, `npm run typecheck`, `npm run build:release`로 자료·번역·출처를 검사합니다. 정적 미리보기에서 `node scripts/verify-headquarters-qa.mjs`와 `--webkit` 옵션으로 질문 탐색·원문 링크·기존 주소·뒤로가기·다국어·모바일·무자바스크립트를 확인합니다. 활성 검사는 루프백 전용이며 개인 집계·미디어·외부 요청을 차단합니다.

## 소스와 이력

`src/app/`은 한국어 페이지, `src/components/`는 공통 UI, `src/data/`는 가이드·FAQ·노드·영상 자료, `src/i18n/`은 6개 번역 사전과 언어 기능, `worker/`는 두 집계 API입니다. 언어별 페이지는 `scripts/localize-source.mjs`가 격리된 빌드 복사본에서 생성합니다. 원문 수정 시 번역 사전도 함께 갱신하며 별도의 현지인 인증·검수 완료를 주장하지 않습니다.

원본 HTML·기획서·V5 PDF와 `backups/2026-10-11/SHA256SUMS`를 보존했습니다. 이는 원본 자료 백업이며 운영 SQLite 백업과 다릅니다. [원본 감사](docs/01-source-audit.md), [최초 공개 배포](docs/30-public-release-preparation.md), [이전 Mac·터널과 정적 호스팅 전환](docs/26-free-static-hosting.md)은 당시 상태의 역사 기록으로 유지합니다. 현재 운영 판단은 소스와 [현재 운영 가이드](docs/current-operations.md)를 우선합니다.

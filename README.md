# ODYSSEY × OSEY 커뮤니티 MVP

현재 익명 접속 집계와 무료 Cloudflare 런타임 구성은 [2026-10-21 검증 기록](docs/verification-2026-10-21-presence-ux.md)을 참조합니다. 페이지·검색·학습은 정적 자산으로 유지하며, 선택적 접속 표시만 별도 SQLite-backed Durable Object를 사용합니다.

기존 2026.10.08 HTML 시안을 기반으로 만든 로컬 안내 플랫폼입니다. ODYSSEY는 플랫폼, OSEY는 교육·미디어 브랜드입니다. 원본 HTML·기획서·V5 PDF는 수정하지 않고 보존했습니다.

현재 공개 주소(2026-10-17 확인): [홈](https://osey.app), [공유 진입](https://osey.app/share/osey), [OSEY Academy](https://osey.app/academy). Cloudflare 무료 정적 호스팅에서 제공하며 Mac 웹·터널 서비스 3개를 중지한 상태에서도 검증했습니다. 이전 임시 터널 주소는 종료했습니다. [jhyuktiger/osey-community-web 비공개 저장소](https://github.com/jhyuktiger/osey-community-web)의 기존 개발 브랜치를 Cloudflare Builds에 연결했으며 `git push`로 자동 검사·빌드·배포합니다. [최신 공개 검증·배포 기록](docs/30-public-release-preparation.md)과 [이전 수동 호스팅 기록](docs/26-free-static-hosting.md)을 참고하세요.

## 실행

Node.js 22.18 이상, npm이 필요합니다. 로컬·Cloudflare 빌드의 기준 버전은 `.node-version`의 Node24.14.0입니다.

```sh
cd "/Users/jktiger/Desktop/오디세이/웹사이트 프로젝트"
npm ci
npm run dev
```

[로컬 미리보기](http://127.0.0.1:3000)에서 확인합니다. 개발 서버는 이 컴퓨터에서만 접근 가능합니다. 포트 3000을 사용 중이면 실행 중인 이 프로젝트 서버를 종료한 뒤 시작하세요.

프로덕션 빌드 미리보기:

```sh
npm run build
npm start
```

외부에 공유할 빌드는 `SITE_URL=https://실제-공개-호스트 npm run build`로 공개 주소를 지정하세요. 공유용 OSEY 이미지의 절대 주소가 정적 HTML에 반영되므로 미리보기 호스트나 도메인을 바꾸면 다시 빌드해야 합니다. 미지정 시 로컬 주소를 사용합니다. 설정 예시는 `.env.example`에 있습니다.

현재 무료 호스팅용 빌드와 로컬 확인:

```sh
npm run build:release
npm run preview:static
# 별도 터미널에서 정적 서버(3001) 검사
TEST_BASE_URL=http://127.0.0.1:3001 TEST_STATIC_EXPORT=1 TEST_SITE_INDEXING=public-guides npm run test:deployment
TEST_BASE_URL=http://127.0.0.1:3001 npm run test:static-search
```

Cloudflare에는 검증된 `out/`의 내용만 업로드합니다. 기존 디자인·학습 저장 키를 유지하며 통합 검색은 브라우저에서 처리합니다. JavaScript를 끄면 검색 대신 주요 페이지 6개와 사용 조건 안내를 제공합니다. 아래 일반 Node 서버 검사 중 서버 검색 전용 검사는 정적 배포의 검증과 구분합니다. 정적 배포 절차와 남은 자동화 진단은 [무료 호스팅 문서](docs/26-free-static-hosting.md)에 기록했습니다.

`build:release`는 단위 검사→타입 검사→정적 빌드를 순서대로 실행하고 실패 시 중단합니다. 공개 주소와 승인된 부분 검색 노출 설정을 함께 고정하며 배포는 실행하지 않습니다. 검증된 `out/`은 `npm run deploy:static -- --dry-run`으로 업로드 없이 검사하고, 인증된 환경에서 `npm run deploy:static`으로 기존 `osey-community-web` 서비스에 배포할 수 있습니다. 서비스명·도메인·정적 자산 설정 변경이나 미리보기용 noindex 빌드는 배포 검증에서 거부합니다. Git 자동 배포는 연결·첫 공개 검증을 마쳤으며, 설정·토큰 범위와 갱신 시점은 [공개 콘텐츠·배포 기록](docs/30-public-release-preparation.md)에 구분했습니다.

검증:

```sh
npm test
npm run typecheck
npm run build
# npm start가 실행 중인 상태, 설치된 Google Chrome 필요
npm run test:e2e
npm run test:enhancements
npm run test:refero
npm run test:lucian
npm run test:mobile-ux
npm run test:academy-flow
npm run test:clarity
npm run test:deployment
npm run test:browser-all
# 최초 npx playwright install webkit 후
npm run test:webkit
npm run test:mobile-touch
npm run test:share-preview
```

공유 검사에서 빌드의 `SITE_URL`이 로컬 주소와 다르면 `TEST_SITE_URL`로 같은 공개 주소를 지정하세요. 예: `TEST_SITE_URL=https://실제-공개-호스트 npm run test:share-preview`. 이 검사를 포함하는 `test:browser-all`·`test:webkit`에도 같은 설정을 사용합니다. `TEST_BASE_URL`은 검사할 페이지 주소이며, 대표 이미지의 공개 접근과 원본 일치 여부도 별도로 확인합니다.

브라우저 검사에는 Chrome을 사용합니다. 기본 검사는 `screenshots/`, 통합 검색·학습 진행 검사는 `screenshots/community-enhancements/`, 읽기·피드백·자료 미리보기 검사는 `screenshots/refero-refinements/`에 화면과 결과를 저장합니다. `TEST_BASE_URL`과 `TEST_SCREENSHOT_DIR`로 검증 주소와 저장 폴더를 바꿀 수 있습니다. 실제 휴대폰·Safari 검증은 다음 단계입니다.

`test:browser-all`은 전체 검증 스크립트를 순서대로 실행하고 기본적으로 `test-results/full-review/` 아래 검사별 로그·화면과 `summary.json`을 저장합니다. 실패한 검사가 있어도 나머지를 실행하며 최종 종료 코드는 실패로 반환합니다.

`test:webkit`은 같은 전체 검사를 WebKit으로 실행해 `test-results/webkit-review/`에 저장합니다. 개별 검사도 `TEST_BROWSER_ENGINE=webkit`을 지정할 수 있습니다. `test:mobile-touch`는 실제 tap을 쓰는 모바일 에뮬레이션 검사입니다. 실제 iPhone Safari·키보드·VoiceOver 검증과 구분합니다.

최신 WebKit 검증은32개 스크립트 중 최초29개 통과 후, 실패한3개를 수정·재검사해 각각 통과한 결과입니다. 전체 실행 한 번의 성공과 구분하며 [모션·WebKit 안정화 기록](docs/27-motion-webkit-stability.md)에 최초 실패·후속 결과를 보존했습니다. 실제 iPhone·출시 Safari·VoiceOver 검사와도 구분합니다.

## 구현 상태

| 영역 | 제공 기능 | 구분 |
|---|---|---|
| 홈·소개·시작 | 생태계 역할, 순서별 이동, 프로젝트·OneAI·로드맵 설명, 기록이 있을 때 최근 학습 열기 | 실행 가능 |
| 노드 | 4종 가격·권익, 선택 비교, 전체/해제, URL 복원, 모바일 차이/전체·항목 고정 비교 | 발표자료 기반 안내 |
| 스테이킹 | 선택 전 M 설명, 5개 기간·M 배수 선택, 출금·수수료 조건 가이드 | 발표자료 기반 안내 |
| OSEY Academy | 8편 학습 요약, 목록 바로가기, 검색·주제와 목록 복귀, 관련 글, 다음 편, 행 전체 링크, 기기 내 읽음 체크·취소·진행 바·배지 | 영상 공개 준비 중 |
| 자료실 | 기존 19개 가이드, 한국어·영어 검색, 단계·주제, 정렬, 최근 30일, 목록/카드, 전문·표·출처·본문 목차, 기기 내 북마크·저장 필터·실제 건수 기반 빈 결과 복구·모바일 필터 접기·읽던 목록 복귀 | 실행 가능 |
| 도움말·자료 | 기존 20개 FAQ, 검색·분류, 문의 문구 복사·승인 이메일 연결, PDF 표지 미리보기·첫 페이지 확대·원문 링크 | 이메일 앱에서 사용자가 직접 전송 |
| 대시보드 미리보기 | 계정·노드·ODS·추천·팀·활동·지원 화면 구조 | DEMO / 미조회 |
| 공통 | 53개 콘텐츠 통합 검색(⌘/Ctrl+K), 모바일 메뉴, 공유, 다크 테마, 키보드 포커스, 페이지 메타데이터 | 실행 가능 |

Academy 주제와 스테이킹 기간을 바꾸면 선택 배경만 180ms로 이동합니다. 모션 감소 설정에서는 즉시 전환합니다. 기존 읽음 저장 키를 유지하며, 진행 수는 전체 8편 기준입니다. 이 체크는 영상 시청·수료 인증이나 계정 기록이 아닙니다.

가이드 목차는 스크립트 없이 본문·출처·관련 글로 이동하는 기본 앵커입니다. 공유·문의 복사는 Clipboard가 성공한 뒤에만 완료를 표시하고 실패하면 수동 복사를 안내합니다. 자료 미리보기는 제공된 원문 PDF의 첫 페이지를 축소한 WebP이며 사진과 PDF 원본을 바꾸지 않았습니다.

‘나중에 읽기’는 공개된 가이드 ID만 `odyssey-osey-saved-guides-v1`에 저장합니다. 서버 계정과 동기화하지 않으며 저장이 제한되면 현재 탭에서 유지하고 안내합니다. `/guides?saved=1`로 저장한 가이드를 볼 수 있습니다. 빈 검색 결과에서는 다른 조건과 검색어를 유지한 채 조건 하나를 풀었을 때의 실제 건수를 제안합니다. 승인 자료 ‘크게 보기’는 첫 페이지를 온전히 표시하며 Escape·닫기 후 원래 버튼으로 돌아갑니다. 전체 PDF는 기존 원문 링크로 확인합니다.

구매·가입·지갑 연결·결제·서명·예치·출금·회원 인증·관리자 권한은 구현하지 않았습니다. 실제 데이터로 오인되는 금융 잔액이나 거래를 생성하지 않습니다. 데모 금융 항목의 `--`는 미조회 상태입니다.

사용자가 승인한 [OSEY YouTube 채널](https://www.youtube.com/@Osey-j7t), [ODYSSEY 공식 홈페이지](https://www.odyssey.site/), 문의 이메일 `0sey7ya@gmail.com`을 연결했습니다. 홈페이지 주소를 가입·구매 주소로 사용하지 않습니다. 개별8편 영상 주소는 아직 제공되지 않아 실제 영상 임베드는 없습니다. 최종8편 구성안에서 학습 요약을 작성했으며 공개된8편 영상이 있다는 뜻이 아닙니다. 영상 URL이 승인되면 `src/data/academy.ts`의 `youtubeUrl`을 갱신하고 검증한 뒤 배포합니다.

문의 체크는 현재 화면, 학습 읽음 체크와 테마는 이 기기에만 저장합니다. 서버 제출·분석 추적·개인정보 수집·팀 정보 수집은 없습니다. 개발·미리보기 빌드는 기본 `noindex`입니다. 공개 릴리스는 `SITE_URL=https://osey.app`과 `SITE_INDEXING=public-guides`가 모두 일치할 때만 승인된8개 일반 안내 경로의 검색 노출을 허용합니다. 금융 조건·DEMO·검색·Academy 영상 준비 페이지는 계속 `noindex`이며 실제 검색엔진 등록·순위를 보장하지 않습니다.

## 원본과 개발 이력

- 기준 커밋: `533bf5f` (원본과 백업)
- 개발 브랜치: `feat/odyssey-osey-community-mvp`
- 백업: `backups/2026-10-11/`와 `SHA256SUMS`
- 원본 유지 여부: `shasum -a 256 -c backups/2026-10-11/SHA256SUMS`
- 기존 앱 기술은 HTML/CSS/Vanilla JS, 외부 의존성 없는 시안입니다. 실제 가이드·FAQ·노드 데이터를 추출하고 검색 별칭·비교·테마·공유 등의 동작을 유지하면서 Next.js와 TypeScript로 구조화했습니다.

접근 가능한 GitHub 목록에서 ODYSSEY 전용 저장소는 찾지 못했습니다. `jhyuktiger/carypact-landing`은 별도 CaryPact 랜딩으로 조사했으며 이 앱의 원본이라고 주장하지 않습니다. 빈 과거 작업 저장소와 영상 제작 이력도 감사 보고서에 구분했습니다.

## 산출물

1. [기존 코드·자료 감사](docs/01-source-audit.md)
2. [브랜드·미디어 자산](docs/02-brand-assets.md)
3. [외부 자료 확인 상태](docs/03-external-sources.md)
4. [유지·변경·신규 기능 및 통합 사이트맵](docs/04-design-and-sitemap.md)
5. [개발 실행 기록](docs/05-implementation-plan.md)
6. [실제 연동 설계·우선순위](docs/06-integration-readiness.md)
7. [검증 결과·스크린샷](docs/07-validation.md)
8. [Refero 추가 디자인·모션 후보](docs/08-refero-recommendations.md)
9. [통합 검색·Academy 진행·선택 모션 구현 및 검증](docs/09-community-enhancements.md)
10. [가이드·FAQ·복사·자료 미리보기 구현 및 검증](docs/10-refero-refinements.md)
11. [PDF 표지 출처·원본 보존 및 재생성](docs/resource-preview-provenance.md)
12. [통합 검색·Academy 이어 읽기·출처 보완](docs/12-search-resume-and-source-corrections.md)
13. [Lucian 북마크·자료 확대·검색 복구 구현 및 화면](docs/13-lucian-reader-conveniences.md)
14. [모바일 필터·자료실 복귀·노드 비교 개선](docs/14-mobile-navigation-and-comparison.md)
15. [Academy 목록 접근·복귀·홈 최근 학습 개선](docs/15-academy-navigation-and-home-recent.md)
16. [메뉴·용어·모바일 가독성·Academy 조작 개선](docs/16-navigation-terms-and-mobile-clarity.md)
17. [상시 호스팅 준비·Cloudflare 호환성·배포 패키지](docs/17-hosting-readiness.md)
18. [전체 코드 리뷰·발견 오류·회귀 검증](docs/18-full-code-review.md)
19. [WebKit·모바일 터치 호환성 검증](docs/19-webkit-mobile-validation.md)
20. [OSEY 공유 이미지·Academy 이미지 로딩 보강](docs/20-osey-sharing-image.md)
21. [첨부 OSEY 이미지 정정·새 공유 주소](docs/21-approved-osey-image-correction.md)
22. [미리보기 접속 복구·백그라운드 실행·카카오 확인 범위](docs/22-preview-recovery.md)
23. [모바일 읽기·공유 편의](docs/23-mobile-reading-sharing.md)
24. [Academy 모션·목록 복귀](docs/24-academy-motion.md)
25. [도메인 연결·이전 Mac 운영 기록](docs/25-osey-domain.md)
26. [무료 Cloudflare 정적 호스팅·Mac 독립 검증](docs/26-free-static-hosting.md)
27. [모션·WebKit 검사 안정화](docs/27-motion-webkit-stability.md)
28. [라이트·다크 로고 안정화](docs/28-brand-theme-logo.md)
29. [상단 안내 띠 제거·사이트 아이콘](docs/29-header-and-site-icons.md)
30. [공개 콘텐츠·부분 검색 노출·Git 배포 준비](docs/30-public-release-preparation.md)

일반 Node 호스팅용 소스 패키지는 기존 `npm run package:deploy`로 만들 수 있습니다. 현재 운영 중인 Cloudflare 정적 호스팅 갱신은 기존 개발 브랜치를 push하면 `build:release`→`deploy:static`으로 자동 실행합니다. 수동 복구에는 검증된 `out/`만 사용하며 소스 패키지 전체를 정적 자산으로 업로드하지 않습니다.

## 파일 구조

`src/app/`: 페이지와 메타데이터. `src/components/`: 검색·노드·스테이킹·FAQ 등 UI. `src/data/`: 원본 JSON과 신규 Academy 콘텐츠. `src/lib/`: 검색·링크 검증. `public/brand/`: 제공 로고·브랜드 이미지. `public/sources/`: V5·계정 가이드 PDF.

로고 원본을 수정하거나 새 인물을 생성하지 않았습니다. 홈 Academy 대표 이미지는 사용자가 승인한 흰 셔츠 정면 사진이며, 외관을 보존한 WebP 자산을 사용합니다.

Next.js의 서버/클라이언트 페이지 구성과 응답 헤더는 [공식 설치 문서](https://nextjs.org/docs/app/getting-started/installation), [headers 설정 문서](https://nextjs.org/docs/app/api-reference/config/next-config-js/headers)를 참고했습니다. 패키지 버전은 `package-lock.json`으로 고정했습니다.

# 공개 콘텐츠·부분 검색 노출·배포 준비

개발 브랜치 `feat/odyssey-osey-community-mvp`, 기준 `8e5e461`. 기존 디자인·오세이 사진·공유 이미지·검색·학습 저장 키를 유지한다. 이 문서의 로컬 준비 완료와 실제 공개 배포·계정 연결 상태를 구분한다.

## 승인 콘텐츠

- OSEY 채널: `https://www.youtube.com/@Osey-j7t`
- 운영 문의: `0sey7ya@gmail.com` — 맨 앞은 숫자0이다.
- ODYSSEY 공식 홈: `https://www.odyssey.site/`

시작 페이지는 공식 홈페이지 이동을 제공하며 이를 직접 가입·구매 주소로 표시하지 않는다. Academy는 승인된 채널로 이동하지만 개별8편 영상은 계속 공개 준비 중이다. 문의 페이지는 문구 복사와 `mailto:` 연결을 제공하며 실제 전송은 사용자의 이메일 앱에서 수행한다. 사이트가 문의나 이메일 주소를 수집하지 않는다. 가이드와 통합 검색은 같은 원본 소개 문구를 사용한다. 외부 링크는 승인 도메인·경로만 허용하고 추천 파라미터·거래 경로·유사 도메인을 거부한다.

## 부분 검색 노출

사용자 승인 범위에 맞춰 다음8개 경로만 공개 릴리스에서 `index, follow`다.

`/`, `/about`, `/start`, `/guides`, `/guides/project-overview`, `/guides/botchain-carypact`, `/guides/wallet-check`, `/guides/reading-sources`.

나머지 금융 안내·대시보드·검색·도움말·Academy 및 준비 중인 영상 페이지는 `noindex, nofollow`다. 기본 레이아웃도 noindex를 유지한다. 개발·미리보기 또는 설정 누락 빌드는 전부 noindex다. 활성화 조건은 정확한 `SITE_URL=https://osey.app`과 `SITE_INDEXING=public-guides`이며 `www`, 다른 호스트·포트·쿼리·경로는 활성화하지 않는다.

공개8개 URL만 `sitemap.xml`에 포함한다. 확인하지 않은 수정 날짜를 생성하지 않는다. 공개 robots는 크롤러가 페이지의 noindex를 읽을 수 있도록 HTML 접근을 허용하고 사이트맵을 안내한다. 공유 미리보기 봇의 접근은 유지한다. HTML 메타데이터와 정적 `_headers`의 `X-Robots-Tag`를 동일한 정책에서 생성한다. PDF·브랜드 이미지·RSC 텍스트도 헤더에서 noindex다. favicon ICO와 사이트맵의 응답 Content-Type도 명시한다.

검색 허용은 실제 Google·네이버 등록이나 검색 결과 반영 완료와 다르다. 도구 등록·소유권 확인·색인 제출은 수행하지 않았다.

## 재현 가능한 릴리스

`.node-version`은24.14.0이며 의존성은 기존 lockfile을 유지한다.

```sh
npm ci --include=dev
npm run build:release
npm run deploy:static -- --dry-run
# 기존 서비스 배포 인증이 준비된 환경에서만 실행
npm run deploy:static
```

`build:release`는 단위·타입 검사 후 격리된 소스에서 정적 빌드를 생성한다. 실패 시 다음 단계를 실행하지 않는다. `deploy:static`은 기존 서비스명·두 도메인·정적 자산 설정을 검사하고, 공개 릴리스의 정적 파일 검증을 다시 실행한 뒤 설치된 Wrangler를 사용한다. 서비스·경로를 바꾸는 CLI 인자는 받지 않는다. `--dry-run`은 외부 배포를 실행하지 않는다. 토큰을 소스·명령 인자·문서에 저장하지 않는다.

## Git 자동 배포 연결안 — 아직 미연결

사용자가 정확한 저장소·약99MB 소스와 이력 업로드·기존 서비스 연결을 승인해 [jhyuktiger/osey-community-web](https://github.com/jhyuktiger/osey-community-web) **비공개** 저장소를 생성했다. 생성 결과의 Private 표시와 기존 Git 인증 접근을 확인했다. 기존 개발 브랜치를 배포 브랜치로 사용하고 기존 Cloudflare `osey-community-web`을 유지한다. 소스 push와 Cloudflare Builds 연결 결과는 아래 공개 배포 기록과 함께 갱신한다.

| Cloudflare Builds 항목 | 설정안 |
|---|---|
| Root directory | `./` |
| Production branch | `feat/odyssey-osey-community-mvp` |
| Build command | `npm ci --include=dev && npm run build:release` |
| Deploy command | `npm run deploy:static` |
| NODE_VERSION | `24.14.0` |
| SKIP_DEPENDENCY_INSTALL | `1` — 위 명령에서 직접 npm ci 실행 |
| SITE_URL / SITE_INDEXING | `https://osey.app` / `public-guides` |
| Preview builds | 최초 연결에서는 비활성화 |

이후 별도 미리보기 브랜치를 도입한다면 공개 릴리스 명령을 그대로 쓰지 않고 noindex 빌드로 분리한다. 승인하지 않은 다른 GitHub 저장소 권한이나 Cloudflare 유료 플랜을 변경하지 않는다. 기존 GitHub App이 있으면 해당 서비스에 필요한 범위만 사용한다. 배포 인증을 새로 만드는 단계는 실제 설정 화면에서 범위를 확인한다.

업로드 전 이력 감사: 추적810개 파일 약99.1MB, reachable29개 커밋, 최대 파일약11.2MB이며 확인된 비밀키·provider token·추적된 환경 비밀 파일은 없다(감사 기준 `7670aae`). 백업·기획서·QA 화면도 Git 이력에 포함되므로 공개 저장소를 기본값으로 삼지 않는다. 이미지 OCR이나 모든 사업 자료의 기밀성 검사를 완료했다는 뜻은 아니다. 원본·이력을 삭제하거나 재작성하지 않는다.

설정 근거: [Cloudflare Builds](https://developers.cloudflare.com/workers/ci-cd/builds/), [설정](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [빌드 이미지](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/), [GitHub 연결](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/). 무료 한도·현재 계정 상태는 연결 화면에서 확인한다.

## 검증 상태

콘텐츠 단계: 단위83/83, 타입·정적 빌드251파일 통과. 주요 화면10/10, 승인 링크 모바일·PC6/6. 채널·공식 홈페이지는 GET200을 확인했다. 실제 이메일을 보내지 않았다.

검색 단계: 정책 회귀9/9 및 전체92/92 통과. 공개 HTML40개·HTTP7/7에서 경로별 메타데이터·응답 헤더·사이트맵8개 URL을 확인했다. 공유·이미지 검사7/7 통과. Next가 루트 canonical의 끝 슬래시를 정규화하므로 검증기는 URL을 파싱해 같은 주소인지 비교한다. 최초 검사 실패와 수정 후 결과를 구분해 보존했다.

최종 `npm run build:release`는 단위92/92·타입 검사·정적 빌드252파일을 모두 통과했다. 업로드 없는 Wrangler `--dry-run`도 성공했고 bindings0이다. 잘못된 CLI 서비스명·CI 대상 서비스명은 실행 전에 거부했다. 별도 환경 변수가 있어도 검증된 절대 config와 최상위 환경을 명시해 기존 서비스 설정을 사용한다. 독립 리뷰가 발견한 설정 선택·환경 덮어쓰기 예외는 수정 후 재리뷰에서 해소됐다.

SITE_URL이 누락된 실제 정적 빌드에서 검색 허용 예외를 재현한 뒤 수정했다. 같은 명령을 다시 실행해 HTML40개·전역 헤더가 전부 noindex이고 robots에 사이트맵이 없는지 확인했으며, 이후 공개용 릴리스를 다시 생성했다. 공유 이미지용 기본 URL을 검색 허용 조건으로 재사용하지 않는다.

최종 로컬 HTTP7/7, Chrome 주요 기능·접근성·320/390/768px 검사10/10, WebKit27.2 주요 기능10/10·정적 검색7/7 통과. 두 엔진 런타임 오류0이다. 실제 휴대폰 Safari 검증과 구분한다. WebKit 최초 샌드박스 실행은 브라우저 시작 전 중단됐으며, 허용된 환경에서 재실행한 두 검사의 종료 코드는0이다.

[검증 집계](../screenshots/public-release/local-results.json), [PC 홈](../screenshots/public-release/home-desktop.png), [모바일 홈](../screenshots/public-release/home-mobile.png), [모바일 문의](../screenshots/public-release/support-mobile.png), [PC Academy](../screenshots/public-release/academy-desktop.png).

현재 공개 배포는 이전 `05efd062`이며 이번 콘텐츠·SEO 변경은 아직 공개 전이다. 실제 Git push·Cloudflare Builds 연결·첫 공개 배포 검증 결과는 수행 후 추가한다.

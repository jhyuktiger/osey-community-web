# 상시 호스팅 준비와 Cloudflare 호환성 검증

> 이후 상태: [무료 Cloudflare 정적 호스팅 이전](26-free-static-hosting.md)에서 서버 검색·이미지 변환을 정적 구성에 맞춰 조정하고 별도 검증했다. 아래 내용은 당시 Node 서버 준비 및 어댑터 실험 기록이다.

2026-10-15, 기준 `4f1b332`, 브랜치 `feat/odyssey-osey-community-mvp`.

## 결과와 현재 상태

현재 Next.js 16.4.0·React 19.3.0을 유지하는 **Node.js 서버용 배포 소스 패키지**를 만들었다. 원본 프로젝트와 별도로 설치·빌드·실행하고 서버 응답 및 모바일·데스크톱을 검사했다. 기존 화면·검색·학습 기록·노드/스테이킹 안내·승인된 OSEY 사진을 수정하지 않았다.

**상시 호스팅에 업로드하거나 도메인을 연결한 상태는 아니다.** Cloudflare 브라우저는 로그인 화면이며 CLI용 Cloudflare 인증도 확인되지 않았다. Vercel CLI에도 활성 인증이 없었다. 도메인 구매 완료 여부는 미확인이다. 계정 생성·유료 플랜 선택·도메인 구매·DNS 변경은 수행하지 않았다. 기존 Mac의 임시 공유 주소는 유지한다.

## 추가된 실행 기능

```sh
# 원본 프로젝트에서 배포용 소스 폴더 생성
npm run package:deploy

# 위 명령이 출력한 deploy-artifacts/odyssey-preview-* 폴더에서
npm ci
npm run build
PORT=3001 npm start
```

Node.js 22.18 이상과 npm이 필요하다. 검증 환경은 Node.js 24.14.0이다. 생성된 패키지의 `start`는 `0.0.0.0`에 바인딩하고 호스트가 지정한 `PORT`를 사용한다. 호스팅 서비스의 Node.js 빌드 환경에서 새로 `npm ci`하므로 Mac용 네이티브 모듈을 Linux 서버로 복사하는 방식이 아니다. 빌드에는 TypeScript 등 개발 의존성도 필요하다.

원본 프로젝트에는 `npm run start:hosted`도 추가했다. 기존 `npm start`와 `npm run dev`의 로컬 주소·포트는 그대로다. 이번 패키지 생성에는 업로드·외부 배포·API 호출이 없다.

`tsconfig.json`에서 생성물 `deploy-artifacts/`를 제외했다. 최종 검사에서 원본 타입 검사에 섞이던 생성 파일142개가0개로 줄었음을 확인했다. 앱의 Next 설정·타입 검사 강도는 유지한다.

### 포함과 제외

- 포함: `src/`, `public/`, Next/TypeScript 설정, `package.json`, 고정된 `package-lock.json`, `THIRD_PARTY_NOTICES.md`, `licenses/`.
- 생성 패키지의 실행 스크립트: `build`와 호스팅용 `start`만 제공. 원본의 개발·검증 스크립트는 보존한다.
- 제외: 원본 기획 자료·백업·감사 문서·테스트·스크린샷·Git 이력·로컬 환경 파일·설치된 의존성·빌드 산출물.
- 복사 대상 트리 안에서 심볼릭 링크, `.env*`, `.dev.vars*`, `.pem`, `.key`, 일반 파일이 아닌 항목을 발견하면 생성을 중단한다.
- 출력 폴더를 복사 대상 트리 안에 둘 수 없으며 기존 패키지를 덮어쓰지 않는다. 각 파일의 SHA-256을 `DEPLOYMENT_MANIFEST.json`에 기록한다.
- 배포 패키지는 `deploy-artifacts/`에 보관하며 Git에서 제외한다. 공개하도록 승인된 두 PDF와 브랜드 자산은 기존 `public/` 기준으로 포함한다.

새 패키지를 만들 때마다 생성 시각과 폴더 이름은 달라진다. 전달·업로드 대상은 출력된 새 폴더다. 설치·빌드 전 깨끗한 소스를 전달하고, 호스트에서 설치·빌드한다.

## Cloudflare에서 확인된 문제

Cloudflare는 현재 [vinext를 기본 Next.js 경로로 권장](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)하며 문서상 beta다. vinext는 Next.js API를 Vite 위에 구현하므로 기존 도구 체인과의 별도 회귀 검증이 필요하다. 이번에는 도입하지 않았다.

기존 Next.js 빌드 결과를 쓰는 OpenNext도 [수동 설정 경로](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/)로 조사했다. 원본을 바꾸지 않고 `/private/tmp/`의 복사본에서 다음을 실행했다.

| 항목 | 실제 결과 |
|---|---|
| OpenNext 1.20.11 + Wrangler 4.148.0 + Next16.4.0 | 선언된 peer 범위 충족 |
| OpenNext 기본 빌드 | 통과, 정적 생성40개·동적 `/search` 유지 |
| 로컬 업로드 dry-run | 통과, gzip 약1,193 KiB. 실제 업로드 없음 |
| 이미지 변환·공개 원본 | HTTP200, 640px 이미지 변환 확인 |
| 페이지 요청 | **실패: 홈·검색·상세 모두 HTTP500** |
| 원인 | `Unexpected loadManifest(/.next/server/preview-props.json) call!` |

Next16.4는 서버 생성 시 별도 `preview-props.json`을 읽지만 어댑터의 manifest 인라인 대상에서 빠져 있었다. 공식 저장소의 [동일 버그 #1355](https://github.com/opennextjs/opennextjs-cloudflare/issues/1355) 및 [수정 PR #1356](https://github.com/opennextjs/opennextjs-cloudflare/pull/1356)과 일치하며 확인 시점에 수정 PR은 열려 있었다. 빌드 성공만으로 배포 가능하다고 판단하지 않았다.

고정 Wrangler의 workerd는 2026-10-13까지의 호환성 날짜를 지원했다. 최초 날짜 설정 오류를 그 날짜로 맞춘 뒤 실제500 오류를 재현했다. 별도 `distDir` 시도 역시 어댑터가 `.next`를 직접 참조해 실패했으며 기본 폴더로 재확인했다. 이 실험 설정과 추가 의존성은 본 프로젝트에 반영하지 않았다. 현재 Next.js를 내리거나 의존성 내부를 임시 패치하지 않았다.

단순 Pages 정적 내보내기는 현재 서버 검색과 기본 이미지 최적화·응답 헤더를 그대로 보존하지 못한다. [Next.js 공식 배포 안내](https://nextjs.org/docs/app/getting-started/deploying)에 따라 모든 기능을 유지하는 표준 Node.js 호스팅을 준비했다.

## 배포 검증 방법

원본 프로젝트에서 실행 중인 배포 서버를 대상으로 검사한다.

```sh
npm run typecheck
npm test
TEST_BASE_URL=http://127.0.0.1:3001 npm run test:deployment
TEST_BASE_URL=http://127.0.0.1:3001 TEST_SCREENSHOT_DIR=test-results/hosting-readiness/browser npm run test:e2e
```

`test:deployment`는 실제 HTTP 응답으로 주요13경로, 검색어별 서버 검색 결과, 공개 자산 전체의 바이트 동일성, OSEY 이미지 최적화, 보안 헤더, 비공개 경로404, 미리보기 noindex/robots를 검사한다. `TEST_REPORT_DIR`로 JSON 보고서 위치를 바꿀 수 있다.

### 검증 결과와 화면

| 검사 | 결과 |
|---|---|
| 타입 검사 | 통과 |
| 단위 테스트 |62/62 통과, 배포 패키징6개 포함|
| 최종 패키지 독립 `npm ci`·프로덕션 빌드 |통과, 정적40개·서버 검색 유지|
| 배포 HTTP 검사 |6/6 그룹 통과|
| 기존 브라우저 회귀·자동 접근성 검사 |10/10 그룹 통과|
| 모바일 반응형 |320·390·768px의 주요10화면, 가로 넘침 없음|
| 승인 자산·코드 보존 |`src/`, `public/`, Next 설정·의존성/lockfile 변경 없음|
| 최종 배포 소스 체크섬 |106개 파일 전체 일치, 라이선스 포함|
| 독립 코드 리뷰 |MIT 고지 누락을 수정하고 회귀 검사 추가|

브라우저 검사는 Chrome 기반이며 실제 iPhone·Safari·VoiceOver 검사로 표현하지 않는다. 로컬에서의 독립 패키지 실행 성공이며 호스팅 사업자의 Linux 빌드·CDN·외부 TLS까지 확인했다는 뜻은 아니다. OpenNext 실험의 실패 기록은 성공 결과에 포함하지 않았다.

- [데스크톱 화면](../screenshots/hosting-readiness/home-desktop.png)
- [모바일 화면](../screenshots/hosting-readiness/home-mobile.png)
- [브라우저 결과](../screenshots/hosting-readiness/browser-results.json)
- [HTTP 배포 검사 결과](../screenshots/hosting-readiness/deployment-results.json)

## 다음 연결 순서

1. 도메인 구매 여부와 사용할 호스팅 계정·플랜을 확인한다. Cloudflare에서 도메인을 관리하면서 Next.js를 지원하는 별도 호스팅에 연결할 수 있다. 현 구성 보존에는 Vercel 등 기본 Next.js 지원 호스팅을 우선 검토한다. 실제 요금과 이 프로젝트 용도에 맞는 이용 조건을 계정에서 확인한 뒤 선택한다.
2. 검증한 배포 패키지를 호스팅에 올려 Mac 전원과 독립적인 미리보기 주소를 발급한다. 외부 주소에서도 이 문서의 HTTP·브라우저 검사를 다시 실행한다.
3. 계정에서 `osey.app` 소유를 확인한 뒤 호스팅이 제시한 실제 DNS 레코드로 연결한다. 기존 DNS·메일 설정을 먼저 확인하고 임의의 IP·추천인·공식 서비스 주소를 넣지 않는다.
4. TLS와 리디렉션을 확인한 뒤 도메인 기준 메타데이터·공유 카드·검색 노출 여부를 결정한다. 지금의 noindex는 유지한다.

공식 영상·채널·가입/구매/스테이킹 링크 승인, 문의 운영 경로, 실제 API·인증·권한·관리자 기능은 별도 미완성 항목이다. 상시 미리보기 배포와 실제 금융 서비스 개시는 구분한다.

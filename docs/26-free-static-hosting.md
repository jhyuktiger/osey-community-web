# 무료 Cloudflare 정적 호스팅 이전

후속 기록: [모션·WebKit 검사 안정화](27-motion-webkit-stability.md). 아래 이전 당시의 모션·WebKit 실패 기록은 그대로 보존한다.

2026-10-16. 브랜치 `feat/odyssey-osey-community-mvp`, 작업 시작 기준 `c12a5bc`.

사용자는 유료 호스팅 없이 정보 제공형 사이트를 운영하고, 기존 디자인·승인된 오세이 사진·검색·학습 기능을 유지하면서 `osey.app`이 Mac 전원과 독립적으로 열리도록 이전을 승인했다.

## 현재 상태

**Cloudflare 정적 배포와 `osey.app`·`www.osey.app` 연결을 완료했다. 이 사이트의 Mac 웹·터널 서비스 3개를 정지한 뒤 공개 도메인의 HTTP 7/7·주요 기능 10/10·검색 7/7·사진/공유 7/7이 통과했다.** 실제 Mac 전원을 끄는 검사는 하지 않았다. 공개 화면과 성공·실패 검증 기록을 아래에 함께 보존한다.

| 완료 조건 | 상태 |
|---|---|
| 정적 빌드·공개 파일 검사 | 통과: 246개 파일 |
| 로컬 주요 기능·HTTP·승인 이미지·공유 메타데이터 | 통과, 아래 검증 기록 참조 |
| 최종 Chrome 검색 검사 | 7/7 통과 |
| 최종 WebKit 전체 오류 가드 | **6/7, 미통과** — 진단 해결 PENDING |
| 정적 무료 배포 구성 확인 | 대시보드 Ready·트래픽 100%·바인딩 0, 정적 자산 요청 무료 안내 확인 |
| 공개 미리보기 URL·배포 ID | 아래 실제 배포 정보 참조 |
| `osey.app`·`www.osey.app` 새 호스팅 연결 | 완료, HTTPS 200·경로/쿼리 보존 HTTP 301 확인 |
| 해당 사이트의 Mac 웹·터널 정지 후 공개 접속 | HTTP **7/7 통과**, 포트 3000 닫힘 확인 |
| Mac 서비스 정지 후 공개 브라우저 최종 검사 | 주요 기능 **10/10**·검색 **7/7**·사진/공유 **7/7 통과** |
| 공개 도메인 모바일·PC 최종 화면 | 저장 완료, 아래 화면 링크 참조 |

[기존 도메인 연결 기록](25-osey-domain.md)은 Mac 터널을 사용하던 상태를 설명한다. [이전 호스팅 조사](17-hosting-readiness.md)의 서버 검색·OpenNext 실험 역시 당시 상태이며, 이번 정적 구성의 공개 배포 성공을 입증하는 자료로 사용하지 않는다.

## 무료 운영을 위한 구성

기존 Next.js 16.4·React 19.3을 유지하고 HTML·CSS·JavaScript·이미지·정적 React 이동 데이터를 `out/`에 내보낸다. Cloudflare Workers Static Assets에서 이 폴더만 제공하는 구성이다. Cloudflare 대시보드에 Workers 앱으로 나타나더라도 `wrangler.jsonc`에는 실행 스크립트 `main`, Worker 우선 실행, 데이터베이스·스토리지 서비스 바인딩이 없다. OpenNext·서버 검색·런타임 이미지 변환 서비스를 사용하지 않는다.

정적 자산 요청·저장은 [공식 정적 자산 요금](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) 기준 무료이며, 실제 배포 대시보드에서도 정적 자산 요청 무료 안내와 바인딩 0개를 확인했다. 무료 플랜의 배포당 20,000개 파일·파일당 25MiB 제한을 빌드 검사에 반영했다. 이번 산출물은 246개, 총 24,195,419바이트이며 가장 큰 파일은 기존 공개 PDF 11,233,667바이트다. 도메인 갱신 비용은 호스팅과 별개다. 유료 플랜·부가서비스를 활성화하지 않았다.

## 실제 공개 배포

| 항목 | 확인한 값 |
|---|---|
| Cloudflare 앱 | `osey-community-web` |
| 독립 공개 주소 | <https://osey-community-web.jhyuktiger.workers.dev> |
| 대표 주소·별칭 | <https://osey.app> · <https://www.osey.app> |
| 대시보드 표시 배포 버전 | `071bc92c` — 축약 ID |
| 게시 상태 | Ready, 프로덕션 트래픽 100% |
| 서비스 바인딩 | 0개 |
| 최초 공개 HTTP 검증 기록 시각 | 2026-10-16 20:09 KST (`11:09 UTC`) |

별도 앱 이름 `osey-community-static`으로 시작한 초기 업로드는 401 뒤 활성 버전·도메인 연결 없이 남았다. 이 빈 앱은 사용하지 않으며 삭제하지 않았다. 다시 인증한 새 업로드 세션에서 `osey-community-web` 게시가 성공했다. 최초 401의 정확한 원인은 확정하지 않는다.

서버 설정 대신 `public/_headers`로 다음 응답 정책을 유지한다.

- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`
- 기존 Referrer/Permissions 정책과 `X-Robots-Tag: noindex, nofollow`
- 해시가 붙은 `/_next/static/` 파일만 1년 immutable 캐시
- HTML과 이동용 `.txt` 응답은 재검증 캐시, 존재하지 않는 경로는 실제 404

원본 기획·백업·자격 증명·Git·소스·`node_modules`를 업로드하지 않는다. 빌드는 검사된 소스 복사본에서 수행하고, 기존 Mac 서버가 사용하는 프로젝트의 `.next`를 교체하지 않는다. 복사본의 `node_modules` 심볼릭 링크는 빌드용이며 공개 산출물에 포함되지 않는다. 업로드 대상은 항상 검사된 `out/`이다.

## 화면·검색·학습 보존

화면 CSS와 기존 인물·브랜드 이미지 컴포넌트는 유지한다. 홈의 흰 셔츠 정면 사진은 1회 노출·contain·기존 대체 이미지 처리를 유지하며, Academy와 공유 미리보기는 승인된 아이보리 OSEY JPEG를 사용한다. 승인 원본 두 파일은 바이트 그대로 보존했다.

| 승인 자산 | SHA-256 |
|---|---|
| `public/brand/osey-white-shirt-front.webp` | `3345932b488326c7de1fff535da43aaeb9a20d2ece54bc4d077bb99afa41a0eb` |
| `public/brand/osey-academy-ivory-v2.jpg` | `4e7a7ae908aab62bf16abd74f406bf332483ca693f377abca9de14d9cb6e6d5a` |

사진 크기 최적화는 빌드 시 기존 원본에서 640·1086px WebP를 만든다. `public/brand/static/`에 저장하며 정적 이미지 로더가 이 파일을 사용한다. 인물 생성·보정·문구 추가는 없다. 공개 `/_next/image` 서버가 필요하지 않다.

통합 검색은 기존 검색 데이터·한영 별칭·결과 순서·24개 제한·UI를 재사용해 브라우저에서 처리한다. `/search?q=…`, 새로고침, GET 제출, Back/Forward, 초기화, 중복 `q`의 빈 검색 처리, 160자 제한을 유지한다. 초기 HTML을 먼저 보고 입력한 사용자의 포커스·작성 중 내용도 지킨다. 실제 검색어를 읽기 전의 임시 시작 목록에는 미리 요청을 하지 않고, 검색어 동기화가 끝나면 Next의 기본 미리 요청을 복구한다.

**JavaScript가 꺼진 경우에는 기존 서버 검색과 차이가 있다.** 정적 호스팅은 URL 검색어별 HTML을 생성하지 않으므로, 검색 사용 조건을 명시하고 주요 페이지 6개의 시작 목록을 제공한다. 검색어를 처리한 것처럼 결과를 표시하지 않는다. 페이지·가이드·Academy 본문과 일반 링크는 계속 읽을 수 있다.

Academy 읽음 체크·다음 편 이동·목록 복귀·가이드 북마크·읽기 위치의 기존 저장 키를 변경하지 않는다. 최종 주소가 같은 `https://osey.app`이면 같은 브라우저의 저장 정보가 이어질 수 있다. 새 미리보기 호스트는 다른 origin이므로 기존 도메인의 저장 기록이 자동으로 복사되지 않는다. 읽음 표시는 기기에 저장한 학습 체크이며 영상 시청·수익·거래 인증이 아니다.

회원·결제·지갑·실제 스테이킹 API와 개인정보 수집은 추가하지 않는다. 기존 DEMO 구분과 미연동 상태, noindex·robots 정책도 유지한다.

## 빌드·로컬 확인·갱신 절차

Node.js 22.18 이상에서 프로젝트 디렉터리를 사용한다. 새 환경은 먼저 `npm ci`로 잠금 파일의 의존성을 설치한다.

```sh
npm test
npm run typecheck
SITE_URL=https://osey.app npm run build:static
npm run preview:static
```

`build:static`은 승인 원본에서 정적 사진 크기를 만들고, 검사된 별도 소스 폴더를 빌드한 뒤 완성된 공개 산출물을 `out/`으로 교체한다. 산출물 검사는 비공개 경로·심볼릭 링크·소스맵·서버 실행 파일·용량 제한·필수 경로·이미지 해시를 확인한다. `preview:static`은 Cloudflare 도구로 `http://127.0.0.1:3001`에서 정적 사이트를 제공한다.

별도 터미널에서 관련 검사를 수행한다.

```sh
TEST_BASE_URL=http://127.0.0.1:3001 npm run test:static-search
TEST_BASE_URL=http://127.0.0.1:3001 TEST_STATIC_EXPORT=1 npm run test:deployment
TEST_BASE_URL=http://127.0.0.1:3001 TEST_SITE_URL=https://osey.app npm run test:share-preview
```

이번 공개 배포는 Cloudflare 대시보드의 정적 파일 업로드로 수행했다. CLI용 인증이나 계정 API 키는 생성하지 않았다. 폴더 선택이 브라우저 업로드 도구에서 반영되지 않아 `out/` 안의 파일만 ZIP으로 묶었고, 대시보드에서 246개 파일로 해제되는 것을 확인했다. 처음에는 독립 공개 주소에서 검증하고 이후 두 도메인을 전환했다. `wrangler.jsonc`의 앱 이름은 실제 앱 `osey-community-web`과 같고, `osey.app`·`www.osey.app` Custom Domain 두 개만 명시한다. 토큰 값을 명령·문서·저장소에 넣지 않는다.

게시 후 갱신도 같은 빌드·검사·정적 업로드 순서다. 대시보드에서 `osey-community-web`의 **New deployment** 화면(`/workers/services/update/osey-community-web/production`)을 열어 검사한 새 `out/` 내용만 업로드한다. 원본 프로젝트·`deploy-artifacts/`·기존 Node 서버 패키지 전체를 정적 호스팅에 올리지 않는다. CLI 배포는 추후 별도 인증을 설정하면 선택할 수 있지만 현재 구성됐다고 가정하지 않는다. 게시 후에는 공개 주소를 대상으로 다시 HTTP·검색·사진·학습 검사를 실행한다.

## 검증 기록

아래는 이번 이전 작업에서 얻은 **로컬 정적 사이트** 결과다. 공개 호스팅·DNS·외부 TLS·Mac 중지 검사를 대신하지 않는다.

| 검사 | 확인된 결과 | 기록 |
|---|---|---|
| 최종 단위 테스트 | **82/82 통과**, 종료 0 | `npm test` |
| 최종 타입 검사 | 통과, 종료 0 | `npm run typecheck` |
| 정적 빌드·산출물 검사 | 통과, 246개 공개 파일 | [산출물 목록](../screenshots/free-static-hosting/local/export-manifest.json) |
| 로컬 HTTP 배포 검사 | **7/7 통과** | [HTTP 결과](../screenshots/free-static-hosting/local/deployment-results.json) |
| 주요 화면·기존 기능·접근성 | **10/10 통과**, 오류 0 | [주요 기능](../screenshots/free-static-hosting/local/core-results.json) |
| 사진·브랜드·공유 메타데이터 | **7/7 통과**, 오류 0 | [사진·공유](../screenshots/free-static-hosting/local/share-results.json) |
| 최종 Chrome 통합 검색 | **7/7 통과**, 오류 0 | [Chrome 검색](../screenshots/free-static-hosting/local/search-chromium-results.json) |
| Academy 체크·다음 편·모션·감소 설정 | **9/9 통과**, 오류 0 | [로컬 모션](../screenshots/free-static-hosting/local/academy-motion-results.json) |
| Academy 목록 복귀·필터·저장소 제한·JS 없음 | **11/11 통과**, 오류 0 | [Academy 복귀](../screenshots/free-static-hosting/local/academy-return-results.json) |
| 가이드 목록 복귀 최종 전체 재검사 | **12/12 통과**, 오류 0 | [가이드 복귀](../screenshots/free-static-hosting/local/guide-return-results.json) |
| 최종 WebKit 검색 전체 오류 가드 | **6/7, 미통과**, 해결 PENDING | [WebKit 결과](../screenshots/free-static-hosting/local/search-webkit-results.json) |

주요 화면 검사는 320·390·768px 반응형과 모바일 메뉴·다크 모드를, 검색 검사는 320·390·1440px의 두 테마·가로 넘침·자동 접근성을 포함한다. 자동화 Chrome·WebKit 결과이며 실제 iPhone·Safari·VoiceOver 실기기 검사로 표현하지 않는다. 공유 검사는 초기 HTML의 승인 JPEG 메타데이터와 이미지 응답을 확인하며 실제 카카오톡 메시지 전달·캐시 갱신 검사를 수행한 것은 아니다.

독립 리뷰에서 비어 있지 않은 검색 URL의 초기 hydration이 이미 입력 중인 필드를 교체하는 회귀를 발견했다. 입력 노드를 유지하는 수정 후 동일한 390px `/search?q=node` 지연 스크립트 재현에서 원본 노드·포커스·작성 내용과 URL 검색 결과가 모두 유지됐다.

가이드 복귀 최초 검사 중 한 클릭 시간 초과는 단독 재검사와 전체 12개 재검사에서 통과했다. 최초 실패 기록을 `learning/guide-return/results.json`, 재검사 기록을 같은 상위 폴더의 `guide-return-recheck/`와 `guide-return-full-recheck/`에 보존한다.

WebKit의 최종 검색 검사는 **6/7, 종료 1**이다. 기능·화면·접근성 검사를 수행했으나 마지막 전체 오류 수집에서 `/dashboard … due to access control checks` 2개가 남아 전체 성공으로 표시하지 않는다. 비교 검사에서도 기존 Mac Next 서버와 정적 서버 양쪽에 취소된 미리 요청과 같은 종류의 진단이 나왔다. [기존 서버·정적 서버 비교 원문](../screenshots/free-static-hosting/local/search-webkit-baseline-comparison.json)을 보존했다. 이 비교만으로 실제 iPhone 문제가 없다고 단정하지 않으며 WebKit 전체 오류 가드 해결은 **PENDING**으로 둔다.

## 공개 주소 검증과 제한

| 공개 검사 | 실제 결과 | 기록 |
|---|---|---|
| 독립 공개 미리보기 HTTP | **7/7 통과** | `test-results/free-static/deployment-preview/deployment-results.json` |
| 미리보기 사진·공유 메타데이터 | **7/7 통과** | `test-results/free-static/share-preview/results.json` |
| 미리보기 Chrome 통합 검색 | **7/7 통과** | `test-results/free-static/search-preview-chromium/verification-results.json` |
| 미리보기 Academy 목록 복귀 | **11/11 통과** | [공개 복귀 결과](../screenshots/free-static-hosting/public/academy-return-preview-results.json) |
| 미리보기 Academy 모션 전체 최초 | **8/9** — 1440px 08편 전환 표본 누락 | [최초 결과](../screenshots/free-static-hosting/public/motion-preview-first-results.json) |
| 미리보기 전환 표본 단독 재검사 | **1/1 통과**, 12개 표본 확인 | [표본 재검사](../screenshots/free-static-hosting/public/motion-preview-pilot-recheck-results.json) |
| 미리보기 모션 전체 재검사 | **8/9** — 전환 표본 통과, 필터 상태 Back 검사 8초 시간 초과 | [전체 재검사](../screenshots/free-static-hosting/public/motion-preview-second-results.json) |
| 필터·다음 편·Back/Forward 집중 재현 | 12단계 모두 통과, 기존 8초 기준과 행 위치 확인 | [집중 재현](../screenshots/free-static-hosting/public/filtered-return-diagnosis.json) |
| `osey.app` 전환 후 HTTP | **7/7 통과** | `test-results/free-static/deployment-domain/deployment-results.json` |
| Mac 서비스 정지 후 `osey.app` HTTP | **7/7 통과** | [공개 HTTP](../screenshots/free-static-hosting/public/deployment-results.json) |
| Mac 서비스 정지 후 주요 화면·기능·접근성 | **10/10 통과**, 오류 0 | [공개 주요 기능](../screenshots/free-static-hosting/public/core-results.json) |
| Mac 서비스 정지 후 Chrome 검색 | **7/7 통과**, 오류 0 | [공개 검색](../screenshots/free-static-hosting/public/search-results.json) |
| Mac 서비스 정지 후 사진·공유 메타데이터 | **7/7 통과**, 오류 0 | [공개 사진·공유](../screenshots/free-static-hosting/public/results.json) |

모션 전체 검사를 9/9 통과했다고 표시하지 않는다. 단독 전환·왕복 재현은 통과했지만 전체 연속 실행의 실패가 있었고 실제 제품 결함은 확인되지 않은 상태다. 집중 재현에는 취소된 미리 요청이 기록됐으며 HTTP 오류 응답·페이지 실행 오류는 없었다. 성공·실패 원문을 함께 보존한다.

[도메인 전환 기록](../screenshots/free-static-hosting/public/domain-cutover-check.json)에서 `https://www.osey.app/`와 `https://osey.app/academy`의 HTTPS 200, 정적 인물 이미지 주소, 보안 헤더를 확인했다. `http://osey.app/guides/node-basics?hosting-check=1`은 경로·쿼리를 유지한 HTTPS 주소로 301을 반환했다. 신규 호스팅에서도 메타데이터의 대표 origin은 `https://osey.app`이다.

공개 도메인 화면: [PC 홈 1440×1080](../screenshots/free-static-hosting/public/home-desktop-preview.png), [모바일 Academy 390×900](../screenshots/free-static-hosting/public/academy-mobile-viewport.png), [모바일 홈](../screenshots/free-static-hosting/public/home-mobile.png), [모바일 검색](../screenshots/free-static-hosting/public/search-mobile.png). 업로드 과정에서 임시 허용한 브라우저 확장의 파일 URL 접근은 사용자가 직접 해제했다고 확인했다. 최종 변경은 기존 개발 브랜치에서 관리한다.

## Mac 독립 확인과 롤백

이전 전용 터널의 apex·www 프록시 CNAME **2개만** 제거하고 새 앱의 Custom Domain으로 연결했다. 이전 두 CNAME은 모두 `16039cd0-92d1-483e-bfb4-22608c99bf0f.cfargotunnel.com`, 프록시 사용·TTL Auto였다. 다른 도메인과 서비스는 변경하지 않았다.

도메인 전환 뒤 이 사이트의 다음 사용자 서비스 3개를 disable·unload했다.

- `com.osey.community-domain.tunnel` — 영구 경로의 Named Tunnel
- `com.osey.community-preview.tunnel` — 기존 임시 Quick Tunnel
- `com.osey.community-preview.web` — 기존 Mac Next 서버

세 서비스가 로드되지 않았고 포트 3000이 닫힌 상태를 [서비스 중지 기록](../screenshots/free-static-hosting/public/mac-services-stopped.json)에 기록했다. 이 상태에서 위 공개 HTTP·주요 기능·검색·사진/공유 검사를 통과했다. Mac 전원 자체를 끄는 시험을 했다는 뜻은 아니다. 별도 로컬 개발용 3001 미리보기는 공개 도메인의 원본 서버가 아니다.

복구가 필요할 때는 다음 순서를 사용한다. 정상 정적 운영 중에 실행하는 절차가 아니다.

1. 새 앱에서 `osey.app`·`www.osey.app` Custom Domain 두 개를 먼저 제거한다.
2. 두 호스트만 앞서 기록한 기존 터널 대상의 프록시 CNAME·TTL Auto로 복원한다.
3. 보존한 영구 Library 설정으로 Mac 웹·Named Tunnel을 다시 활성화하고 시작한다.

```sh
launchctl enable gui/$(id -u)/com.osey.community-preview.web
launchctl enable gui/$(id -u)/com.osey.community-domain.tunnel
launchctl bootstrap gui/$(id -u) "$HOME/Library/LaunchAgents/com.osey.community-preview.web.plist"
launchctl bootstrap gui/$(id -u) "$HOME/Library/LaunchAgents/com.osey.community-domain.tunnel.plist"
```

기존 `.next`와 비공개 런타임·토큰은 삭제하지 않았다. 토큰 내용을 출력할 필요는 없다. Quick Tunnel 복구는 선택 사항이며 설정이 있던 `/private/tmp/odyssey-preview-runtime/`은 영구 보관 위치가 아니다. 대표 도메인 복구에는 영구 Named Tunnel을 사용한다. [기존 Mac 운영 문서](25-osey-domain.md)의 서비스·복구 정보는 역사 기록과 롤백 근거로 보존한다.

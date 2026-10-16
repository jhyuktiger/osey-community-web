# osey.app 도메인 연결

> 최신 운영 상태: [무료 Cloudflare 정적 호스팅 이전](26-free-static-hosting.md). `osey.app`과 `www.osey.app`은 이제 Cloudflare에서 직접 제공한다. 아래 Mac 웹·터널 구성은 이전 방식과 롤백 기록이며, 해당 세 서비스는 중지하고 자동 실행도 비활성화했다.

2026-10-16. 사용자가 구매한 `osey.app`을 로그인된 Cloudflare 계정에서 기존 ODYSSEY × OSEY 커뮤니티 MVP에 연결했다. 새 유료 서비스나 요금제를 구매하지 않았다.

## 주소와 연결 구조

- 대표 주소: <https://osey.app>
- 별칭: <https://www.osey.app> — 같은 사이트를 제공하며 대표 주소로 리다이렉트하지 않는다.
- 공유 진입 주소: <https://osey.app/share/osey>
- Cloudflare의 전용 원격 관리 터널 `osey-community`에서 위 두 호스트만 `http://127.0.0.1:3000`으로 전달한다.
- 해당 호스트에 프록시 CNAME을 생성했다. 기존 영역에는 DNS 레코드가 없었으며 다른 도메인은 변경하지 않았다.
- Universal SSL 인증서 활성 상태와 두 호스트의 정상 HTTPS 응답을 확인했다. `Always Use HTTPS`를 켜서 HTTP 요청을 경로·쿼리를 유지한 HTTPS 301로 전환한다.
- 기존 Quick Tunnel은 전환 중 기존 공유 링크를 유지하기 위해 실행 상태를 보존했다. 새로 공유하는 링크는 `osey.app`을 사용한다.

## 서버와 자격 증명

현재 웹 서버는 사용자의 Mac에서 실행된다. 고정 도메인을 연결한 것이며 독립 클라우드 호스팅으로 이전한 상태는 아니다. Mac의 전원·네트워크·로그인된 사용자 서비스가 유지되어야 접속할 수 있다. 로그인 시 LaunchAgent가 웹과 터널을 자동 실행하고 종료된 프로세스를 다시 실행하도록 구성했다. 실제 재부팅 검증은 수행하지 않았다.

실행 파일과 로그는 일시적인 `/tmp` 대신 다음 위치를 사용한다.

```text
~/Library/Application Support/OSEY/preview/
  cloudflared
  cloudflared.token
  tunnel.log
  web.log

~/Library/LaunchAgents/com.osey.community-domain.tunnel.plist
~/Library/LaunchAgents/com.osey.community-preview.web.plist
```

런타임 디렉터리·실행 파일은 소유자만 접근할 수 있다. 터널 토큰과 서비스 설정은 0600이며 저장소·명령 인수·이 문서에 토큰 값을 넣지 않는다. 터널은 `--token-file`로 해당 비공개 파일을 읽고 로컬 메트릭만 `127.0.0.1:20242`에 바인딩한다. 계정 API 키나 계정 전체 인증서를 생성하지 않았다. 웹 서버는 `127.0.0.1:3000` 바인딩을 유지한다.

## 빌드·서비스 관리

Next 메타데이터는 빌드 시점의 `SITE_URL`을 사용한다. 대표 도메인으로 빌드하고, 웹 LaunchAgent 환경에도 같은 값을 설정했다. 기존 승인된 공유 JPEG와 인물 사진은 그대로 사용한다. 검색엔진용 `noindex, nofollow`와 robots 정책, 실제 거래·지갑·회원 API의 비활성 상태도 유지한다.

프로젝트 디렉터리에서 다음 순서로 웹을 갱신한다. 터널 프로세스는 웹 빌드 때 중지할 필요가 없다. 빌드 성공을 확인한 뒤 웹을 시작한다.

```sh
launchctl bootout gui/$(id -u)/com.osey.community-preview.web
SITE_URL=https://osey.app npm run build
launchctl bootstrap gui/$(id -u) "$HOME/Library/LaunchAgents/com.osey.community-preview.web.plist"
```

서비스 상태 확인:

```sh
launchctl print gui/$(id -u)/com.osey.community-preview.web
launchctl print gui/$(id -u)/com.osey.community-domain.tunnel
curl --fail --head https://osey.app/
```

`docs/22-preview-recovery.md` 등의 이전 임시 터널·`/tmp` 웹 설정 대신 위 영구 경로를 사용한다. 토큰 파일 내용은 상태 확인을 위해 출력하지 않는다.

## 최종 검증

- `SITE_URL=https://osey.app npm run build`: 성공, 41개 페이지 생성. 이후 영구 경로의 웹 LaunchAgent를 bootstrap해 실행 상태·PID·로그 경로를 확인했다.
- `https://osey.app/`, `https://www.osey.app/`: HTTPS 200, 인증서 검증 오류 없음. `http://osey.app/guides/node-basics?domain-check=1`은 같은 경로·쿼리의 HTTPS 주소로 301을 반환했다.
- 공개 도메인 `test:deployment`: 6/6 통과. 주요 13개 경로·검색의 서버 렌더·모든 공개 자산의 해시·헤더·404·robots를 검사했다.
- 공개 도메인 `test:share-preview`: 7/7 통과. Kakao·Facebook·Twitter 크롤러 사용자 에이전트에서 홈·공유 진입·Academy·가이드의 초기 HTML에 새 도메인의 승인 JPEG 주소가 있는지 확인했다. 실제 카카오톡으로 메시지를 보내거나 새 도메인의 카카오 캐시 갱신까지 수행한 검사는 아니다.
- OG 이미지: `https://osey.app/brand/osey-academy-ivory-v2.jpg`. 원본과 동일한 1254×1254 JPEG이며 공개 응답·디코딩·해시가 통과했다. 홈 인물 사진도 원본 해시와 1회 노출·contain을 유지했다.
- 390px·1440px의 공개 사이트 화면과 실제 모바일 탐색 영상을 `screenshots/academy-motion-domain/public/`에 저장했다. 해당 촬영 흐름의 페이지 오류는 0개였다.
- 터널·토큰·웹 서비스 파일의 실제 0700/0600 권한을 확인했다. 독립 코드 리뷰에서 두 비공개 서비스 설정에 인라인 비밀 값이 없고 루프백 바인딩·자동 실행 구성이 맞는지 확인했다.

[검증 집계](../screenshots/academy-motion-domain/verification-summary.json)와 [Academy 기능 검증](24-academy-motion.md#최종-프로덕션공개-주소-검증)에 성공·실패를 구분했다. WebKit 자동화의 기존 문서 교체 진단은 남겨 두었으며 전체 브라우저 오류 가드 성공으로 주장하지 않는다.

## 다음 운영 단계

Mac 운영에 의존하지 않는 상시 호스팅 이전이 다음 우선순위다. 현재 앱은 일반 Next Node 서버로 실행 가능하며 정적 호스팅만으로 대체하지 않는다. 도메인 소유권·고정 주소와 콘텐츠는 유지하면서 별도 검증된 서버로 이전할 수 있다. 검색 공개·실제 인증·결제·API 연동은 각각 준비가 끝난 뒤 별도로 진행한다.

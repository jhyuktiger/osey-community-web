# 미리보기 접속 복구

2026-10-16, 코드 기준 `078b47d`, 브랜치 `feat/odyssey-osey-community-mvp`.

## 실제 장애와 복구

사용자가 공유 링크가 열리지 않는다고 알려 확인했다. 기존 공개 호스트 `worlds-whose-dash-amy.trycloudflare.com`는 DNS 조회에 실패했고, 로컬 `127.0.0.1:3000`도 연결이 거절됐다. 실행 중인 Next 서버·Cloudflare 터널 프로세스는 없었다. 이미지 파일이나 페이지 코드의 변경으로 생긴 장애는 아니며, 프로세스가 종료된 구체적인 시점·계기는 확인할 수 없었다.

새 터널을 연결하고 새 공개 원점을 `SITE_URL`로 지정해 다시 빌드했다. 정적 생성41/41을 유지했다. 기존 화면·콘텐츠·승인 자산과 애플리케이션 코드는 수정하지 않았다.

| 항목 | 현재 주소 |
|---|---|
| 공유·홈 진입 | https://designer-crown-experimental-which.trycloudflare.com/share/osey |
| Academy | https://designer-crown-experimental-which.trycloudflare.com/academy |
| 승인 JPG | https://designer-crown-experimental-which.trycloudflare.com/brand/osey-academy-ivory-v2.jpg |

이전 호스트의 공유 링크를 복원한 것은 아니며, 새 주소를 사용해야 한다.

## 실행 관리

두 프로세스를 macOS 사용자 `launchd` 서비스로 실행했다. 둘 모두 실행 상태이고 PPID1임을 확인하여 Codex 도구 실행 프로세스와 분리했다. `KeepAlive`와 `RunAtLoad`를 설정했다. 서비스 강제 종료 실험은 하지 않았으며 자동 재시작 설정과 정상 실행 상태를 구분한다.

- 웹: `com.osey.community-preview.web`
- 터널: `com.osey.community-preview.tunnel`
- 설정·로그·현재 주소 기록: `/private/tmp/odyssey-preview-runtime/`
- 웹 실행: `/usr/local/bin/node <프로젝트>/node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000`
- 터널 실행: 기존 도구 `/private/tmp/odyssey-preview-tools/cloudflared`, HTTP2

실행 상태 확인:

```sh
launchctl print gui/$(id -u)/com.osey.community-preview.web
launchctl print gui/$(id -u)/com.osey.community-preview.tunnel
```

웹 빌드 갱신 시에는 실행 중인 웹 서비스를 먼저 내려 불완전한 빌드 산출물을 제공하지 않게 한다. 현재 설정 파일을 다시 bootstrap하면 실행한다.

```sh
launchctl bootout gui/$(id -u)/com.osey.community-preview.web
SITE_URL=https://designer-crown-experimental-which.trycloudflare.com npm run build
launchctl bootstrap gui/$(id -u) /private/tmp/odyssey-preview-runtime/com.osey.community-preview.web.plist
```

터널은 계정에 등록한 고정 터널이 아닌 Quick Tunnel이다. 터널 프로세스가 새로 만들어지면 호스트가 바뀔 수 있으며, 이때 공개 원점에 맞춰 재빌드하고 새 링크를 확인해야 한다. 서비스 등록은 현재 사용자 로그인 세션에 적용했으며 재부팅·재로그인 자동 설치나 고정 도메인·상시 호스팅을 완료했다고 주장하지 않는다. 현재 임시 설정·실행 파일은 `/private/tmp`에 있으므로 영구 배포 설정과 구분한다.

## 검증과 카카오 확인 범위

- 로컬·공개 공유 페이지 HTTP200, 두 서비스 실행 상태 확인.
- `SITE_URL`을 새 원점으로 빌드,41개 정적 페이지 생성 통과.
- 새 공개 주소에서 Chrome과 WebKit의 공유·이미지 검사 각각7/7 통과. Kakao 공식 User-Agent 형식 및 다른 소셜 봇의 초기 HTML head·robots·메타데이터,320·390·1440px 이미지 디코딩, 동일 이미지 재시도·프레임 유지, 홈 사진 유지 검사 포함.
- 이미지 HTTP200, JPEG1254×1254,86,484바이트. 승인 첨부와 동일한 SHA256 `4e7a7ae908aab62bf16abd74f406bf332483ca693f377abca9de14d9cb6e6d5a`.
- 별도 에이전트의 공개 HTTP·메타정보·이미지 해시 재검증도 통과.

실제 [카카오 공유 디버거](https://developers.kakao.com/tool/debugger/sharing)를 도구 Chrome·사용자 Chrome·앱 브라우저에서 확인했지만 카카오 로그인 화면으로 이동했다. 사용 가능한 로그인 세션이 없어 실제 카카오 공유 카드·카카오 서버의 캐시 확인은 **로그인 대기 상태**다. 비밀번호 입력·로그인 우회·실제 메시지 발송·캐시 초기화는 수행하지 않았다. 로그인은 사용자에게 직접 요청했다.

[카카오 공식 문서](https://developers.kakao.com/docs/ko/tool/common)에 따르면 디버거에서 URL 메타정보 조회와 실제 공유 미리보기, 캐시 초기화를 제공한다. User-Agent를 맞춘 HTTP·브라우저 검사를 실제 카카오 서버가 만든 카드 확인으로 표현하지 않는다.

화면: [모바일](../screenshots/preview-recovery-20261016/academy-mobile-viewport.png), [데스크톱](../screenshots/preview-recovery-20261016/academy-1440.png).

결과: [Chrome](../screenshots/preview-recovery-20261016/chromium-results.json), [WebKit](../screenshots/preview-recovery-20261016/results.json).

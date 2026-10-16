# 라이트·다크 ODYSSEY 로고 정렬 수정

2026-10-16. 기존 개발 브랜치, 기준 `d1ee490`.

## 수정

다크 CSS가 `.brand`에도 생태계 로고용 밝은 배경과 `7px 12px` 패딩을 적용했다. 실제 버튼 재현에서 PC 링크는148×45→172×51px, 390px 화면은133×44→157×47.25px, 320px 화면은120→128px로 바뀌었다.

헤더·푸터의 브랜드만 이 배경·패딩 규칙과 작은 화면의 별도 패딩에서 제외했다. 라이트는 기존 검은 글자, 다크는 사용자가 제공한 흰 글자 PNG를 사용한다. 두 이미지의 캔버스는296×74이며, CSS로 한 이미지만 표시한다. 테마를 읽는 기존 초기 스크립트·저장 키·전환 버튼·접근성 이름은 유지한다. 생태계·About·OneAI 로고의 배경 스타일과 오세이 사진은 변경하지 않았다.

제공한 원본은 `assets/brand/odyssey-white-source.png`에 바이트 그대로 보관했다. 원본은1916×821 RGB로 검은 배경과 여백이 있어 `scripts/prepare-odyssey-white-logo.mjs`로 표시용 PNG를 준비했다. 검은 매트 제거·비율 유지 축소·투명 여백만 적용하며 글자나 심볼을 생성·재디자인하지 않는다. 검은 배경에 다시 합성한 전경 RGB의 오차는0이고, 재현 정보는 `assets/brand/odyssey-white-provenance.json`에 있다. 표시 파일은 `public/brand/odyssey-white.png`(7,496바이트)다. 원본·재현 정보는 정적 공개 산출물에 포함되지 않는다.

원본 SHA256: `27c062b9d4e154b0f4dfb2eb10ee68b9b267d062d25f17e18fe66ebb49054b88`.

## 검증

- 새 회귀의 수정 전 RED: 크기·모션6조합 모두 실패. 실제 패딩·배경판·기존 검은 이미지 사용을 기록했다.
- 수정 후 Chrome155·WebKit27.2 각각7/7 통과, 오류0. 320·390·1440px × 일반/모션 감소에서 전환·복귀·새로고침 후 헤더·버튼·푸터 내부 프레임 변화는0px였다.
- 각 위치에 접근 가능한 로고1개, 흰 PNG 실제 디코딩, 배경판 제거, 넘침 없음, 다크 테마 저장을 확인했다.
- 기존 주요 기능·모바일·자동 접근성10/10, HTTP·전체 공개 자산·보안 헤더7/7 통과.
- 단위82/82·타입 검사·정적 빌드 통과. 산출물247개, 실행 서버 스크립트·바인딩 추가 없음.
- 독립 리뷰에서 원본 해시·투명도·비율·CSS 변경 범위와 접근성 보존을 확인했다.

푸터 전체의 문서 y좌표는 기존 본문 생태계 카드가 테마별로 차지하는 공간에 따라 달라질 수 있다. 회귀는 이와 구분해 푸터 안의 로고 위치·크기를 비교한다. 실제 iPhone·출시 Safari·VoiceOver 검사는 수행하지 않았다.

```sh
node scripts/prepare-odyssey-white-logo.mjs
SITE_URL=https://osey.app npm run build:static
npm run preview:static
# 별도 터미널
TEST_BASE_URL=http://127.0.0.1:3001 npm run test:brand-theme
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers \
  TEST_BROWSER_ENGINE=webkit TEST_BASE_URL=http://127.0.0.1:3001 npm run test:brand-theme
```

## 화면과 공개 반영

[PC 다크](../screenshots/brand-theme-logo/desktop-dark.png), [모바일 다크](../screenshots/brand-theme-logo/mobile-dark.png), [모바일 라이트](../screenshots/brand-theme-logo/mobile-light.png). [수정 전](../screenshots/brand-theme-logo/red-results.json), [Chrome](../screenshots/brand-theme-logo/chromium-results.json), [WebKit](../screenshots/brand-theme-logo/webkit-results.json) 결과를 함께 보존한다.

**공개 배포 완료.** 수정 커밋 `f80063f`의 검증된247개 공개 파일을 기존 Cloudflare `osey-community-web`에 업로드했다. 버전 `2b339b31`의 Ready·트래픽100%를 확인했다. 도메인·요금제·바인딩은 변경하지 않았다. 파일 선택을 위해 사용자가 ChatGPT 확장의 파일 URL 접근을 임시로 켰으며, 업로드 후 다시 껐다고 확인했다.

`https://osey.app`에서 배포 후 HTTP·공개 자산·보안 헤더7/7, Chrome·WebKit 로고 회귀 각각7/7을 새로 실행해 통과했다. 두 엔진 모두 런타임 오류0, 320·390·1440px × 일반/모션 감소에서 로고와 관련 프레임의 최대 변화0px였다. 로컬3000·3001포트를 닫은 상태에서도 공개 홈이200으로 응답하고 새 흰 글자 로고를 포함했다.

공개 화면: [PC 다크](../screenshots/brand-theme-logo/public/desktop-dark.png), [모바일 다크](../screenshots/brand-theme-logo/public/mobile-dark.png), [모바일 라이트](../screenshots/brand-theme-logo/public/mobile-light.png), [모바일 WebKit 다크](../screenshots/brand-theme-logo/public/mobile-webkit-dark.png). [Chrome 결과](../screenshots/brand-theme-logo/public/chromium-results.json), [WebKit 결과](../screenshots/brand-theme-logo/public/webkit-results.json), [HTTP 결과](../screenshots/brand-theme-logo/public/http-results.json), [배포 기록](../screenshots/brand-theme-logo/public/deployment.json)을 보존했다.

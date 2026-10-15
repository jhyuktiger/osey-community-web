# OSEY 공유 이미지·Academy 이미지 로딩 보강

이 문서는 첫 적용 이력이다. 사용자가 정확한 이미지를 다시 지정하여 [첨부 이미지 정정 기록](21-approved-osey-image-correction.md)으로 대표 이미지와 공유 주소를 갱신했다. 현재 공유 확인에는 새 문서의 주소를 사용한다.

2026-10-15, 기준 커밋 `93719cd`, 브랜치 `feat/odyssey-osey-community-mvp`.

## 확인과 수정

- 기존 루트 메타데이터에 Open Graph·Twitter 대표 이미지가 없었다. 사이트 쪽에서 OSEY 이미지를 명시하지 않았던 것은 확인했지만, 첨부한 buly.kr 단축 링크의 별도 저장 정보·캐시에는 접근하지 않았다.
- 현재 공개 주소와 로컬에서 원본·최적화 이미지 32개 요청 및 Chrome/WebKit·모바일/데스크톱 8개 조합의 이미지 디코딩은 정상이었다. 첨부 화면의 과거 실패 원인을 파일 손상이나 WebP 비호환으로 단정하지 않는다. 최적화 요청을 강제로 실패시키면 기존 화면의 깨진 이미지 상태를 재현할 수 있었고 대체 처리가 없었다.
- Academy는 기존 15KB WebP를 직접 제공해 이미지 최적화 요청 의존성을 제거했다. 로딩 실패 시 승인된 같은 이미지의 PNG 원본으로 한 번 전환한다. 프레임 크기·레이블·스타일은 그대로이며 전환 시 위치·크기도 유지한다.
- 공유 대표 이미지는 기존 `public/brand/osey-brand.png`를 변경 없이 재사용한다. 1254×1254, PNG, 약 1.5MB. 같은 승인 이미지가 Academy와 공유 카드에 사용된다. 정사각 원본을 보존하도록 Twitter `summary`를 지정했다. 실제 메신저의 카드 크기·잘림은 메신저가 결정한다.
- 홈의 흰 셔츠 인물 사진·메뉴·검색·학습 흐름·기존 콘텐츠·금융 기능 비활성화 상태는 유지했다. 새 이미지 생성·원본 변환·추가 문구 삽입은 없다.

Next 16.4 설치 문서의 메타데이터 병합 규칙과 Image의 `unoptimized`·`onError` 규칙을 확인했다. 가이드 페이지가 자체 Open Graph 객체를 갖기 때문에 공통 이미지 설정을 가이드에도 합쳤다. 각 페이지 제목·설명과 가이드의 article 유형은 유지한다. `noindex, nofollow`도 유지한다.

## 공개 주소 설정

`SITE_URL`은 공개 원점 주소이며 **빌드 시** 지정한다. 요청 헤더를 읽는 동적 루트 레이아웃을 추가하지 않았다. 로컬 기본값은 `http://127.0.0.1:3000`이며, 구매하지 않은 도메인을 임의로 지정하지 않았다.

이번 실행:

```sh
SITE_URL=https://worlds-whose-dash-amy.trycloudflare.com npm run build
npm start
TEST_SITE_URL=https://worlds-whose-dash-amy.trycloudflare.com npm run test:share-preview
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers TEST_BROWSER_ENGINE=webkit TEST_BASE_URL=https://worlds-whose-dash-amy.trycloudflare.com TEST_SITE_URL=https://worlds-whose-dash-amy.trycloudflare.com npm run test:share-preview
```

호스트를 바꾸면 SITE_URL을 바꾸고 다시 빌드해야 한다. 공개 미리보기 터널과 Mac 서버는 계속 실행한다.

## 검증 결과

| 항목 | 결과 |
|---|---|
| 수정 전 회귀 검사 | OG 이미지 미지정·최적화 경유·PNG 대체 미구현을 실패로 확인 |
| 단위 검사 | 70/70 통과 |
| 타입·프로덕션 빌드 | 통과, 정적 생성40/40 유지 |
| Chrome 공유·이미지 검사 | 6/6 그룹 통과 |
| 공개 주소 WebKit 공유·이미지 검사 | 6/6 그룹 통과, 런타임 오류0 |
| 기존 Academy 진입 검사 | 5/5 그룹 통과, 키보드·반응형·다크 테마·접근성·스크립트 비활성 목록 이동 유지 |
| 독립 코드 리뷰 | URL 끝 슬래시의 동등성 검사 수정 후 추가 조치 사항 없음 |

공유 검사는 JavaScript 비활성 상태의 Kakao·Twitter·Facebook 크롤러 User-Agent로 홈·Academy·첫 학습·노드 가이드의 초기 HTML head를 확인한다. 이미지 절대 주소·MIME·크기·페이지별 제목/설명·robots·현재 페이지 URL을 검증한다. 공개 이미지 HTTP200과 SHA256 원본 일치도 확인한다. 320·390·1440px 이미지 디코딩과 가로 넘침, WebP 요청 강제 실패 후 PNG 전환 및 프레임 위치 보존, 홈 인물 사진의 단일 노출·contain을 검사한다.

첫 수정 후 검사에서는 Next의 루트 OG URL 끝 `/` 생략과 테스트의 문자열 비교가 충돌했다. 실제 URL을 표준화해 동등성을 비교하도록 검사만 수정하고 두 엔진에서 전체 공유 검사를 다시 실행했다. 관련 최종 결과는 [Chrome](../screenshots/share-preview/chromium-results.json), [공개 주소 WebKit](../screenshots/share-preview/results.json)에 보관한다.

화면: [데스크톱](../screenshots/share-preview/academy-1440.png), [모바일](../screenshots/share-preview/academy-390.png), [PNG 대체 이미지](../screenshots/share-preview/academy-png-fallback.png), [유지한 홈 사진](../screenshots/share-preview/home-390.png).

이 검사는 실제 카카오톡 발송이나 기존 메시지 갱신을 실행하지 않았다. 이미 발송한 메시지·단축 링크의 미리보기 캐시는 별도이며 즉시 교체를 보장하지 않는다. 새로 공유할 때는 아래 원본 주소를 사용해 확인한다.

[새 공유 확인 링크](https://worlds-whose-dash-amy.trycloudflare.com/?share=osey-20261015)

실제 iPhone 앱·Safari·카카오톡에서의 카드 표시 확인은 사용자가 확인할 수 있도록 링크를 제공한다. 이전 WebKit 전체 검사에서 남긴 두 문서 교체 진단의 상태는 이번 제한된 변경으로 해결됐다고 주장하지 않는다.

# 첨부 OSEY 이미지 정정·새 공유 주소

2026-10-15, 기준 커밋 `633e4a5`, 브랜치 `feat/odyssey-osey-community-mvp`.

## 정확한 자산

이전 작업에서 선택한 OSEY 이미지가 사용자가 의도한 이미지와 달랐다. 이번에 직접 첨부한 JPG를 변환·생성·보정 없이 복사했다. Academy와 공유 메타데이터가 같은 파일 경로를 참조한다.

- 저장: `public/brand/osey-academy-ivory-v2.jpg`
- 원본: 이번 사용자 첨부 `6D1188A7-0C45-4232-85BA-1CF0E52BE5F6/1-사진-1.jpg`
- JPEG, 1254×1254, 86,484 bytes
- SHA256: `4e7a7ae908aab62bf16abd74f406bf332483ca693f377abca9de14d9cb6e6d5a`
- 첨부 파일·프로젝트 파일·공개 서버 응답의 체크섬이 일치한다.

이미지 주소를 새 파일명으로 변경하여 기존 이미지 URL 캐시와 구분했다. 84KB JPG를 직접 제공하며 최적화 경로에 의존하지 않는다. Academy에서 일시적으로 요청이 실패하면 같은 JPG를 `?retry=1`로 한 번 다시 요청한다. 이전의 다른 OSEY 로고로 전환하지 않는다. 프레임·레이블·모바일 배치와 홈의 흰 셔츠 인물 사진은 유지했다.

## 공유 주소와 접근

현재 원본 사이트는 Kakao·Twitter·Facebook User-Agent에 HTML과 이미지 모두200으로 응답했다. 과거 사용자의 미노출을 서버404나 메타정보 누락으로 재현하지 못했으므로 정확한 외부 실패 원인으로 단정하지 않는다.

카카오 공식 문서에 따르면 `og:url`이 호출 URL과 다르면 그 주소를 스크랩한다. 이전에 제공한 `?share=...` 주소는 정적 `og:url`이 기존 홈 주소여서 새 스크랩을 보장할 수 없었다. 이를 보완해 기존 홈 컴포넌트를 그대로 보여주는 별도 정적 진입 주소 `/share/osey`를 추가했다. 이 페이지의 `og:url`은 해당 주소와 일치하고 리다이렉트가 없다. 메뉴에서도 홈을 현재 위치로 표시한다. 일반 홈과 다른 기존 링크는 그대로 사용한다.

공유 크롤러 `kakaotalk-scrap`, `facebookexternalhit`, `Twitterbot`에 명시적으로 robots 접근을 허용했다. 나머지 일반 검색 크롤러의 `Disallow: /`와 모든 페이지의 `noindex, nofollow`는 유지한다. Cloudflare가 추가하는 wildcard 허용 규칙과 기존 앱의 wildcard 차단 규칙이 함께 있던 상태의 소셜 접근 모호성을 줄이는 조치이며, 이것이 과거 미노출 원인이었다고 입증한 것은 아니다.

공식 근거: [Kakao 스크랩 User-Agent와 캐시](https://devtalk.kakao.com/t/scrap/33984), [이미지 URL 변경 권고](https://devtalk.kakao.com/t/topic/33298), [og:url·HTTP 응답 점검](https://devtalk.kakao.com/t/scrap-url/24950).

**새 공유 주소:** [ODYSSEY × OSEY](https://worlds-whose-dash-amy.trycloudflare.com/share/osey)

[Academy](https://worlds-whose-dash-amy.trycloudflare.com/academy) · [공개 원본 JPG](https://worlds-whose-dash-amy.trycloudflare.com/brand/osey-academy-ivory-v2.jpg)

기존 메시지·Buly 단축 링크의 캐시를 삭제하거나 실제 카카오톡 메시지를 발송하지 않았다. 카카오 앱에서 최종 카드가 표시됐다고 주장하지 않는다. 새 주소와 이미지의 공개 접근·메타데이터·디코딩은 아래와 같이 확인했다.

## 검증

| 검사 | 결과 |
|---|---|
| 수정 전 검사 | 이전 이미지 URL, 새 JPG404, 기존 Academy 이미지, 새 공유 봇 허용 누락을 실패로 확인 |
| 단위·타입·빌드 |70/70 통과, 타입 통과, 정적 생성41/41 |
| Chrome 공유·이미지 검사 |7/7 그룹 통과 |
| 공개 주소 WebKit 공유·이미지 검사 |7/7 그룹 통과, 런타임 오류0 |
| Academy 기존 진입 검사 |5/5 그룹 통과 |
| Academy 기존 이어 읽기 검사 |12/12 그룹 통과 |
| 독립 리뷰 |첨부 원본 일치·공유 주소 유지·메타정보·robots·재시도 확인, 추가 조치 사항 없음 |

공유 검사는 JavaScript 없이 실제 Kakao 복합 User-Agent를 포함한 네 종류의 User-Agent로 홈·새 공유 주소·Academy·학습·가이드 다섯 경로의 초기 HTML head를 검사한다. 이미지의 MIME·절대 주소·크기·페이지별 제목/설명·noindex·og:url을 확인한다. 공개 JPG200·원본 해시 일치,320·390·1440px 이미지 디코딩과 넘침 없음, 고의 실패 후 동일 이미지 재시도·프레임 위치 유지, 공유 진입의 홈 사진·홈 메뉴 표시를 검사한다.

실행은 기존 `SITE_URL=https://worlds-whose-dash-amy.trycloudflare.com` 빌드, `TEST_SITE_URL`을 같은 주소로 지정한 `npm run test:share-preview`를 사용했다. WebKit은 `TEST_BROWSER_ENGINE=webkit`과 공개 `TEST_BASE_URL`을 지정했다. 기존 전체 WebKit 검사에서 남긴 진단은 이번 작업에서 해결된 것으로 처리하지 않는다.

화면: [데스크톱](../screenshots/share-preview-v2/academy-1440.png), [모바일](../screenshots/share-preview-v2/academy-mobile-viewport.png), [정확한 OSEY 이미지](../screenshots/share-preview-v2/academy-brand-image.png), [동일 JPG 재시도](../screenshots/share-preview-v2/academy-image-retry.png).

결과: [Chrome](../screenshots/share-preview-v2/chromium-results.json), [공개 WebKit](../screenshots/share-preview-v2/results.json).

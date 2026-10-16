# 공개 UX 개선 1–3

2026-10-17. 기준 브랜치 `feat/odyssey-osey-community-mvp`, 이전 공개 커밋 `26b5567`.

## 적용 내용

1. 영상이 아직 없는 Academy 상세의 큰 대기 프레임을 짧은 상태 안내로 줄였다. 320/390px에서 높이110px 이하로 검증하며 실제 학습 요약을 더 위에 노출한다. 공개 영상이 있는 경우의 클릭 후 YouTube 로드 코드는 그대로다.
2. 통합 검색 창과 전체 검색 페이지 모두 기존 검색 함수의 관련도 순서를 그대로 표시한다. 결과마다 유형을 표시하고, 화면 순서·키보드 선택·Enter 목적지가 일치한다.24개 제한에 도달하면 상위24개라는 점을 명시한다.
3. 홈의 ‘공식 사이트·문의’가 `/support#official-links`에 바로 도착한다. 기존 공식 주소 옆에 문의 안내 연결을 두었다. 두 지원 해시에서만 초점을 맞추어 공식 링크→문의→뒤로 가기와 직접 주소 진입을 지원한다.

기존 사진·로고·콘텐츠 데이터·검색 alias/관련도 계산·학습 저장 키·회원/거래 기능·의존성·호스팅 설정은 변경하지 않았다.4번 문의 양식 편집은 이번 범위 밖이다.

## 파일과 검증

- 학습 안내: `src/components/video-player.tsx`, `video-player.module.css`.
- 검색 표시: `src/components/global-search.tsx`, `global-search.css`, `src/app/search/search-page-content.tsx`, `search.module.css`.
- 정확한 도착 위치: `src/app/page.tsx`, `src/app/support/page.tsx`, `support.module.css`, `support-hash-focus.tsx`; 기존 문의 section에는 `tabIndex={-1}`만 추가.
- 집중 브라우저 검사: `scripts/verify-public-ux.mjs`.
- 제거된 유형 그룹에만 의존하던 기존5개 검사 문구를 행의 유형과 실제 목적지 검사로 바꿨다. 검색·키보드·URL·복구 검사는 보존했다.

배포 전 확인 결과:

| 검증 | 결과 |
| --- | --- |
| `npm run build:release` | 단위92/92, 타입 검사, 운영용 정적 내보내기252파일 통과 |
| 새 집중 Chrome 검사 | 13/13, 1440×1000·390×844·320×844 |
| 운영 빌드의 WebKit27.2 집중 검사 | 13/13, 같은 PC·모바일 폭, 런타임 오류0 |
| 기존 Chrome 회귀7개 스크립트 | 64개 항목 통과, 런타임 오류0 |
| 독립 코드 리뷰 | 요구사항·코드 품질 통과, 수정 필요 지적 없음 |
| 승인된 사진·로고 | 소스 바이트 해시3개 모두 동일 |

회귀 스크립트는 home-search, academy-resume, academy-return, brand-theme, navigation-clarity, mobile-touch, static-search다. Academy-return의 최초 시도는 한 RSC 요청의 응답 대기가 남아5항목이 연쇄 실패했다. 같은 스크립트를 새 미리보기에서 재실행한 결과11항목 모두 통과했으며 최초 실패 기록도 보관했다. 미리보기가 오래된 JS를 제공했다는 주장은 하지 않는다. 실제 HTTP/디스크 HTML·스크립트 해시는 같았다.

`verify-public-ux.mjs`는 동작3종 외에 빈 검색·검색어 지우기·영문 alias·FAQ 펼침/초점·학습 체크 유지·실제 이미지 디코딩을 함께 확인한다. 실제 iPhone·카카오 앱·미공개 YouTube 영상 재생을 시험한 결과는 아니다. WebKit 및 공개 도메인 검증 결과는 배포 작업의 로컬 실행 기록과 최종 응답에서 별도로 보고한다.

## 재검증과 배포

```sh
npm run build:release
npm run preview:static
TEST_BASE_URL=http://127.0.0.1:3001 node scripts/verify-public-ux.mjs
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers TEST_BROWSER_ENGINE=webkit TEST_BASE_URL=http://127.0.0.1:3001 TEST_REPORT_DIR=test-results/public-ux-webkit node scripts/verify-public-ux.mjs
```

로컬 브라우저 명령은 이미 실행된 미리보기를 대상으로 한다. 기존 브랜치를 push하면 연결된 Cloudflare Git Builds가 `npm ci --include=dev && npm run build:release`, 이어 `npm run deploy:static`을 실행한다. 계정·요금제·토큰 변경은 필요 없다. 공개 검증 화면과 로그는 `test-results/public-ux-refinements/`에 저장해 기록만을 위한 재배포를 만들지 않는다.

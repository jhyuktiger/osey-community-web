# 접어서 보는 하단 이용 안내

2026-10-17. 기준 커밋 `9dd2a8b`, 기존 개발 브랜치·Cloudflare Git 자동 배포를 사용한다.

## 변경

사용자가 선택한 ‘짧은 요약 + 사이트 이용 안내 펼치기’를 적용했다. 기본 요약은 “참고용 정보이며 이행·지급·수익을 보장하지 않습니다”이며, 상세 안내는 첫 표시에서 접혀 있다. 기존 회사 비대표·자료의 참고 성격·이행/지급/수익 비보장·공식 조건 확인·원자료 권리 안내 네 문단을 글자 변경 없이 보존했다. 이전에 제거한 ‘비공식 정보 공유 커뮤니티’ 표현을 다시 넣지 않았다.

- 기본 요약·접기 제목: 사용자 지정 12px(0.75rem), 상세 문구: 13px(0.8125rem). 기존 본문과 다른 화면의 글자 크기는 바꾸지 않는다.
- native details/summary를 사용한다. 별도 JavaScript·상태·저장·의존성·팝업은 추가하지 않는다. 새 방문에서는 닫히며 클릭이나 Space로 펼칠 수 있다.
- summary는 최소 44px 조작 높이와 키보드 초점을 제공한다. 화살표는 열림 상태를 표시하며 장식 아이콘으로 처리한다. 전환 애니메이션은 없다.
- 기존 컬러·로고·메뉴·DEMO 링크·저작권 표기는 그대로다. 안내 폭을 확보해 펼칠 때 오른쪽 열이 옆으로 이동하지 않게 했다. CSS는 기존 footer Module 안에 한정했다.

제품 수정 파일은 `src/components/footer.tsx`, `src/components/footer.module.css` 두 개뿐이다. 사진·공고·노드 수치·가이드·검색·학습·문의 로직은 변경하지 않았다.

## 검증

`scripts/verify-footer-disclosure.mjs`를 먼저 실행해 기존 화면에 접기 요소가 없어서 실패함을 확인한 뒤 구현했다. 최종 빌드는 단위 검사 96개·타입 검사·정적 산출물 296개·원본 이미지 및 배포 조건 검사를 통과했다.

Chrome·WebKit 각각 8개 시나리오를 통과했다: 1440·390·320px의 라이트/다크, 기본 닫힘과 숨겨진 네 문단, 실제 12/13px, compact 높이, 44px 조작 영역, Space로 열기·클릭으로 닫기, 초점·접근성·대비, JavaScript 미사용, 200% 글자 확대(24/26px)와 가로 넘침 없음, 승인된 홈 사진 디코딩. 닫힘·열림 실제 스크린샷도 직접 검토했다. 기존 검색·학습·공식 링크·문의 이동의 Chrome 회귀 검사도 13개 모두 통과했다.

독립 소스 리뷰는 안내 의미·원문 네 문단·범위·CSS 특이성·네이티브 접근성 및 검사 조건을 확인했으며 차단 이슈가 없었다. 물리 iPhone 검사는 수행하지 않는다.

```sh
npm run build:release
TEST_BASE_URL=http://127.0.0.1:3001 node scripts/verify-footer-disclosure.mjs
TEST_BASE_URL=http://127.0.0.1:3001 node scripts/verify-public-ux.mjs
# WebKit: TEST_BROWSER_ENGINE=webkit PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers
```

기록·화면은 Git에서 제외한 `test-results/footer-disclosure/`에 보관한다. 검증 후 기존 브랜치 푸시로 배포하고 공개 도메인의 PC·모바일 표시와 기존 기능을 다시 확인한다. 계정 권한·토큰·요금제·호스팅 설정은 변경하지 않는다.

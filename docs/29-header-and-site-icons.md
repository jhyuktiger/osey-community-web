# 상단 안내 띠 제거와 사이트 아이콘

2026-10-16. 개발 브랜치 `feat/odyssey-osey-community-mvp`, 기준 `edd608b`.

## 변경

홈을 포함한 공통 헤더 위의 `ODYSSEY × OSEY / COMMUNITY PLATFORM / 로컬 미리보기 · 안내 및 데모` 띠와 전용 CSS9개 규칙을 제거했다. 고정 헤더·메뉴 높이, 스크롤 여백, 검색·테마 버튼, 실제 데이터가 없는 화면의 DEMO 표시는 유지한다. PC에서34px, 모바일에서30px가 줄며 메인 헤더가 페이지 최상단에서 시작한다.

사용자가 지정한 `워터마크_로고.png`는 `Claude Code/OSEI_CLAUDE_HANDOFF_v1_1/02_SOURCES`에서 찾았다. 원본1254×1254의 바이트는 `assets/brand/osey-watermark-source.png`에 보관했다. SHA256은 `69f706021d6a4d381af24781208b2bb322f44674c603d009872e92dbf8ac2b16`이다.

`node scripts/prepare-osey-icons.mjs`로 전체 정사각형 그림을 비율 그대로 축소한다. 자르기·색 변경·이미지 생성은 없다. 생성 파일과 해시는 `assets/brand/osey-icons-provenance.json`에 기록한다.

- `public/favicon.ico`:16·32·48px 프레임, 기본 아이콘 요청 호환.
- `public/brand/osey-icon-32-v1.png`, `osey-icon-192-v1.png`:브라우저용 PNG.
- `public/apple-touch-icon.png`:180px, Apple 즐겨찾기·홈 화면용.

루트 메타데이터에 아이콘 크기·타입·주소를 지정해 모든 경로에 적용한다. 새 PNG 파일명과 ICO/Apple 아이콘의 버전 쿼리로 기존 캐시와 구분한다. OG 공유 이미지와 승인된 오세이 사진·학습/검색 데이터는 변경하지 않았다. 원본·재현 정보는 공개 산출물에 들어가지 않는다.

## 검증과 화면

단위82/82, 타입 검사, 정적 빌드 통과. 정적 산출물251개, HTML40개 모두 상단 띠가 없고 새 아이콘 링크를 포함한다. ICO3개 프레임과 PNG를 실제 디코딩했으며, 독립 리뷰에서 원본 축소 픽셀과 일치함을 확인했다.

로컬 정적 미리보기에서 주요 기능·모바일·자동 접근성10/10, HTTP·전체 공개 자산·보안 헤더7/7, Chrome·WebKit 로고 테마 각각7/7을 통과했다. WebKit Academy 키보드 목차 이동은4개 화면 크기 ×2개 모션 설정을 통과했다. 320·390·1440px의 테마 전환에서 로고 위치 변화0px, 런타임 오류0이다. 실제 iPhone·출시 Safari 검사는 수행하지 않았다.

[로컬 결과](../screenshots/header-icons/local-results.json), [PC 다크](../screenshots/header-icons/desktop-dark.png), [모바일 라이트](../screenshots/header-icons/mobile-light.png), [모바일 다크](../screenshots/header-icons/mobile-dark.png).

## 공개 배포

검증된251개 공개 파일의 ZIP을 준비했다. 기존 `osey-community-web` 업로드와 공개 주소 검증은 대기 중이다. 공개 사이트 반영을 위해 사용자의 임시 파일 업로드 권한 설정이 필요하며, 업로드 후 다시 해제한다.

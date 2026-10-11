# ODYSSEY × OSEY Implementation Plan

**Goal:** 기존 콘텐츠·기능을 유지하는 실행 가능한 로컬 커뮤니티 MVP와 화면 캡처를 제공한다.
**Architecture:** 서버 렌더링 페이지 + 필요한 클라이언트 상호작용. 원본 데이터는 JSON, 신규 콘텐츠는 타입이 있는 데이터 모듈.
**Tech Stack:** Next.js, React, TypeScript, CSS tokens, Node test, Playwright.
**Spec:** `04-design-and-sitemap.md` 및 사용자 지시서 v1.0.

## Constraints

원본 보존·백업. ODYSSEY/OSEY 역할 구분. 개인·금융 정보 수집 없음. 거래 실행 없음. 공식 URL 미확인 시 준비 중. 인물 신규 생성 없음. 수치의 V5 출처 표시. 소식 게시판 없음.

## 실행 순서

- [x] 자산·기존 기능 감사, 원본 백업, 기준 커밋과 개발 브랜치.
- [x] `tests/safety.test.ts`에서 악성/위조 URL 거부와 한국어·영어 검색 별칭을 실패 확인 후 `src/lib/safety.ts`, `src/lib/search.ts`로 구현.
- [x] `src/data` 콘텐츠와 `src/components` 공통 UI, 홈·소개·시작 화면 구현.
- [x] `/nodes` 비교, `/staking` 조건, `/academy` 순차 학습 화면 구현.
- [x] 기존 가이드 19편 검색·필터·전문, FAQ, 문의 준비, DEMO 대시보드 구현.
- [x] `npm test`, `npm run typecheck`, `npm run build` 검증.
- [x] Playwright로 주요 경로·메뉴·비교·검색·준비 상태, 키보드 및 모바일 확인. 4개 주요 화면 2개 크기 캡처.
- [x] 독립 리뷰·polish, 실행 방법·API 필요 사항·후속 우선순위 기록.

## 실행 기록

원본 JSON 필드명 검색 회귀를 독립 리뷰로 찾고 실패 테스트를 만든 뒤 화면에 보이는 섹션 값만 검색하도록 수정했다. 대시보드의 추천·팀·활동·지원 구조를 미연동 상태로 보완했다. 최종 검증: 단위 4건·브라우저 10건 PASS, strict 타입·빌드 PASS, 자동 접근성 0건, 원본 3파일 해시 일치. 완성 산출물을 개발 브랜치에 커밋한다.

## Review focus

1. 미확인 링크가 구매·가입으로 오인되지 않는지.
2. 샘플 활동·보상이 실제 정보처럼 보이지 않는지.
3. 영상이 없는 편의 준비 상태와 다음 편 경로가 정확한지.
4. 작은 화면·큰 글자·키보드 탐색에서도 필요한 콘텐츠가 보이는지.
5. 검색/필터 쿼리·공유 URL·외부 URL에 악성 입력이 들어와도 안전한지.

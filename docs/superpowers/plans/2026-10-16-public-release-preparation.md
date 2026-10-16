# 공개 콘텐츠·검색 노출·배포 준비 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 승인된 연락처를 연결하고 홈·소개·일반 가이드의 검색 노출을 준비한 뒤 기존 Cloudflare 서비스의 Git 배포를 준비한다.

**Architecture:** 기존 Next.js16.4 정적 산출물·컴포넌트를 유지한다. 콘텐츠와 승인 링크를 먼저 정리하고, 경로별 메타데이터·robots·sitemap·응답 헤더를 일치시킨 다음 검증된 소스를 배포한다.

**Tech Stack:** Next.js16.4, React19.3, TypeScript7, Node24.14.0, Wrangler4.151.1, Cloudflare Static Assets.

**Spec:** 사용자 최초 지시서와 2026-10-16 채팅의 순차 실행 승인 및 확정 주소·부분 검색 노출 승인.

## Global Constraints

- 디자인·오세이 사진·검색·학습 저장 키와 기존 개발 브랜치를 유지한다.
- 승인 채널 `https://www.youtube.com/@Osey-j7t`, 문의 `0sey7ya@gmail.com`, 공식 홈 `https://www.odyssey.site/`를 사용한다.
- 개별8편 영상·직접 가입·구매·스테이킹 주소는 추정하지 않는다. 메일은 사용자 앱에서 직접 전송하며 사이트가 문의를 수집하지 않는다.
- 검색 공개 범위는 홈·소개·시작·일반 자료 안내로 제한한다. 금융 조건·데모·검색 결과·준비 중 영상은 계속 noindex다.
- 외부 저장소·앱 권한 연결 전에 업로드 범위와 계정·저장소를 구체적으로 확인한다. 새 과금·토큰 공유는 하지 않는다.

## Review Focus

- 외부 주소의 유사 도메인·추천 파라미터·거래 경로가 허용되지 않아야 한다.
- 홈페이지 연결을 가입 완료·구매 가능으로 표시하지 않아야 한다.
- 헤더의 X-Robots-Tag가 공개 페이지의 index 지시와 충돌하지 않아야 한다.
- robots 차단으로 noindex를 크롤러가 읽지 못하는 혼선을 만들지 않아야 한다.
- 저장소 업로드에서 비밀·개인 파일·과거 이력을 무심코 공개하지 않아야 한다.

### Task 1: 승인 콘텐츠와 이용 흐름

**Files:** src/data/content.ts,faqs.json,guides.json; src/lib/safety.ts; src/components/ui.tsx,faq-panel.tsx; src/app/page.tsx,start/page.tsx,academy/page.tsx,support/page.tsx,guides/[id]/page.tsx; tests/safety.test.ts.

- [x] 허용 도메인·경로 회귀를 먼저 작성하고 실패를 확인한다.
- [x] 승인 링크·이메일을 연결하고 문의·자료상 가격·가이드 제목·중복 소개 문구를 정리한다.
- [x] 단위·타입 검사 및 주요 경로·모바일·접근성 기존 검사를 실행한다.

### Task 2: 부분 검색 노출

**Files:** src/lib/indexing-policy.ts; src/app metadata/robots/sitemap; public/_headers; scripts/build-static.mjs,verify-deployment.mjs,verify-share-preview.mjs; tests/indexing-policy.test.ts.

- [x] 정확한 공개 경로와 제외 경로·쿼리·유사 경로·개발 호스트를 검사한다.
- [x] 공개 경로의 index/canonical, 나머지 noindex, 공개 URL만의 sitemap과 일관된 robots를 구현한다.
- [x] ICO의 응답 타입을 지정하고 정적 빌드·HTTP로 HTML/헤더/사이트맵 일치를 확인한다.

### Task 3: Git 배포 준비와 공개 검증

**Files:** .node-version, package.json 배포 명령, 운영 문서. 기존 wrangler 서비스·도메인 유지.

- [x] 현재 소스·추적 이력의 업로드 범위와 비밀 파일 여부를 검토하고 구체적인 저장소를 확정한다.
- [x] 검증→정적 빌드→기존 서비스 배포 명령과 Cloudflare Builds 설정을 준비한다.
- [x] 계정 연결 권한이 필요한 최종 단계만 사용자에게 요청한다. 연결 후 실제 공개 경로·모바일·검색 지시·공유 자산을 확인한다.

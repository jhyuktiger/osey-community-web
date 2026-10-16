# Mobile Reading and Sharing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 승인된1–3번: 모바일 학습 진입, 가이드 현재 절·읽던 위치, 지원 기기의 시스템 공유와 주소 복사를 구현한다.

**Architecture:** 기존 페이지·서버 렌더링을 유지한다. 모바일 배치는 제한된 CSS/마크업 변경, 가이드 읽기는 독립 client component와 검증된 로컬 위치 저장, 공유는 기존 복사 피드백을 보존하면서 플랫폼 공유 분기를 추가한다.

**Tech Stack:** Next16.4·React19.3·TypeScript·기존 CSS·Node test·Playwright Chrome/WebKit. 의존성 추가 없음.

**Spec:** 사용자가 승인한 직전 추천1–3과 `DESIGN-IS-2026-10-16/03-verdict.md`의1–3.4–5번 모션은 범위에서 제외.

## Global Constraints

- 기존 개발 브랜치 `feat/odyssey-osey-community-mvp`와 정상 기능·사업 내용·브랜드·오세이 사진/로고 원본·공유 메타데이터 유지.
- 모바일 시작 버튼·검색 우선순위 유지.320·390·760·1440px, 밝은/어두운 테마, 키보드·모션 감소 확인.
- 영상·금융·계정 미연동 상태 및 Academy 기존 수동 읽음 저장 키 보존.
- 읽기 위치는 공개 가이드ID·유효한 절·제한된 위치만 기기 내 저장. 자동 읽음 인증으로 사용하지 않는다.
- 명시적 URL hash와 뒤로 가기 위치를 자동 복원보다 우선한다. 저장 거부·오래된 문서·동작 중 경로 변경을 처리한다.
- 네이티브 공유 취소는 복사나 성공을 발생시키지 않는다. OS API 성공을 실제 메시지 전달 완료로 표현하지 않는다.

## Review Focus

1. 짧은 화면·작은 폭에서 이미지가 잘리거나 CTA·목차가 콘텐츠를 가리지 않는지.
2. hash 진입·목록 복귀·브라우저 뒤로 가기와 자동 읽기 복원 간 충돌.
3. 변조/오래된 위치 데이터·스토리지 예외가 페이지·다른 저장 키에 영향을 주지 않는지.
4. 공유 API 지연 중 중복 클릭·탭 이동·사용자 취소·권한 거부가 허위 성공/오래된 메시지를 만들지 않는지.
5. JS 비활성·SSR 첫 화면·키보드 포커스·모션 감소가 기존 기본 탐색을 보존하는지.

## Task1 — 모바일 학습 배치

Files: `src/app/page.tsx`의 대표 카드 부분, 전용 모바일 CSS module(필요 시), Academy page/css module. 전역 CSS를 대량 재정렬하지 않는다.

- [x]320/390/760px에서 홈 카드 제목이 이미지보다 먼저 보이고 CTA·검색은 카드보다 앞서며, Academy 첫 학습 행이 기준1230px보다 앞당겨지는 브라우저 검사를 작성·실패 확인한다.
- [x]기존 이미지 프레임·contain·단일 노출을 유지하면서 모바일 카드 copy를 앞세우고 Academy 소개·브랜드 높이를 줄인다. 데스크톱은 기존 구성 보존.
- [x]홈·Academy·사진·학습 진입 관련 기존 검사와 새 검사 실행. 실제 화면·접근성·다크 테마 확인.

## Task2 — 가이드 읽기 위치

Files: `src/components/guide-reading-nav.tsx`, 전용 CSS, `src/lib/guide-reading-position.ts`, 가이드 페이지 TOC 교체, unit/browser tests.

Interfaces: component props `{guideId:string, updatedAt:string, sections:{title:string}[], related:boolean}`. 기존 본문 `section-1...`·`guide-source`·`guide-related` ID 유지.

- [x]유효 위치/오래된 버전/잘못된ID·절·수치 검증, 현재 절 선택·위치 보존 동작을 실패 검사로 고정한다.
- [x]기존 서버 렌더링 목차를 보존하는 client component. 본문에 들어갔을 때 헤더 아래에 작은 현재 절 표시/진행선·접을 수 있는 목차. 기본 앵커·대상 포커스 유지. 헤더/목차 높이를 고려한 여백으로 본문이 가려지지 않게 한다.
- [x]마지막 읽던 절과 절 내 제한된 위치를 별도 localStorage 키로 저장한다. 새로 열 때 복원하되 hash·실제 브라우저 history 복원 우선, 사용자가 이동을 시작했으면 지연 자동 점프 금지. 저장 실패는 현재 탭 메모리로 유지·간단 안내.
- [x]첫 방문·문서 전환·직접 hash·재열기·뒤로 가기·스토리지 차단·작은 화면·JS off 검증. 기존 목록 복귀·목차·북마크·공유 검사 유지.

## Task3 — 시스템 공유·복사

Files: `src/components/share-button.tsx`, 필요한 share state helper와 tests, 필요한 소규모 action CSS. 기존 복사 helper는 다른 소비자 동작 보존.

- [x]지원 휴대폰의 사용자 클릭에서 `navigator.share({title,url})`를 호출하는 브라우저 검사, 데스크톱/미지원 복사, 취소·거부·지연·경로 이동 검사 실패를 확인한다.
- [x]지원되는 모바일에서 공유하기, PC·미지원은 주소 복사. 취소는 조용히 원상복구. 실패는 명시적 복사 fallback. 중복 실행과 이전 경로의 늦은 결과 방지.
- [x]실제 복사 Promise 성공 뒤에만 복사 완료. 기존 수동 복사 입력·상태 알림·키보드·터치 영역 보존.

## 통합·검증·미리보기

- [x]기존 Next 설치 문서와 해당 API를 확인하고 구현한다. 단계별 소규모 리뷰와 최종 독립 리뷰.
- [x]`npm test`, `npm run typecheck`, production build, 새 기능 검사와 영향받는 기존 브라우저 검사. 실제 OS 공유창 UI는 자동화된 API 경계 검사와 구분한다.
- [x]실행 중 공개 서버와 겹치지 않도록 개발3001에서 먼저 확인. 최종 반영은 launchd 웹 서비스만 잠시 내려 빌드 후 다시 실행, 기존 터널과 호스트 유지.
- [x]공개 URL의 모바일/데스크톱 화면·사진/OG 원본 일치·서버200을 확인하고 스크린샷·보고·이번 변경만 커밋한다.

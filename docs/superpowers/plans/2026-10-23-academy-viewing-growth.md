# OSEY Academy Viewing Growth Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development to implement this independent repository task. Follow tests for behavioral changes.

**Goal:** 공개 교육 콘텐츠의 검색 진입을 열고 가이드에서 실제 Academy 영상 시청으로 이어지는 동선과 측정을 개선한다.

**Architecture:** 기존 Next static export, 언어별 생성, 명시적 공개 색인 allowlist, Cloudflare 익명 usage 집계를 유지한다. 영상 데이터와 학습 순서를 재사용한다.

**Tech Stack:** Next 16.4, React 19.3, TypeScript, node:test, Cloudflare Worker.

**Spec:** `../specs/2026-10-23-academy-viewing-growth.md`.

## Global Constraints

- AGENTS.md와 설치된 Next 문서를 읽는다. 기존 `.impeccable.md` 브랜드·모바일·다국어 맥락을 유지한다.
- 원본 미커밋 변경은 복사·수정·커밋하지 않는다. 이 작업은 독립 Git 작업본에만 기록한다.
- 기존 일반 교육 공개 범위에서 `/academy`와 실제 공개 프로젝트 소개 수업 `/academy/01`만 추가 색인한다. nodes/staking/financial guides/나머지 수업/데모·운영 제외는 유지한다.
- uploadDate/duration/수익·보상 사실·가상 동영상·새 영상 순서를 추정하지 않는다.
- 기존 usage 개인정보 보호·DNT/GPC·보관·검증·요청 제한을 재사용하고 새로운 사용자 식별자·외부 분석 서비스를 추가하지 않는다.

## Review Focus

- public-guides와 전체 noindex 배포 모드가 모두 기존 금융·미공개 콘텐츠 제한을 지켜야 한다.
- 6언어의 canonical/hreflang/sitemap/헤더가 새 선별 공개 범위와 일치해야 한다.
- iframe 실제 재생과 링크 클릭을 구분하고 pause/resume·중복 callback·unmount에서 중복 집계를 방지해야 한다.
- 브라우저 차단/추적 거부/API 로드 실패에도 재생과 기본 외부 영상 링크가 동작해야 한다.
- 변경된 한국어 UI는 5개 언어 사전에 대응하고 모바일/키보드 화면에서 다음 영상으로 이동할 수 있어야 한다.

### Task 1: Academy 검색·영상 연결과 재생 측정

**Files:** `src/lib/indexing-policy.ts`; Academy route metadata; `src/app/sitemap.ts` if required; indexable guide video links; `src/components/video-player.tsx`; a focused YouTube lifecycle helper if needed; `src/i18n/usage-events.ts`, existing client/server validation; 5 locale dictionaries for added UI strings; existing indexing/usage/video tests; operator analytics documentation.

- [x] Run `npm test` baseline; read installed Next metadata docs before changing routes.
- [x] Add failing behavior tests for selective Academy indexing in both modes and real player state events through existing usage validation/privacy pipeline.
- [x] Allow only Academy hub and `/academy/01`; use existing indexingMetadata for route metadata. Keep all other restrictions. Update full static verification URL expectations (10 paths × 6 languages = 60 URLs).
- [x] Add useful, explicit EP.01 watch links from existing public project/BOT Chain guides using existing components. Keep the established published video catalog/order and improve a clear video-first Academy entry only if needed.
- [x] Connect actual embed playback start/completion using the documented YouTube IFrame API and existing usage collector; avoid a duplicate analytics system. Count start once per component/video, completion only following play; resume must not generate another start. Properly clean up listeners/lifecycle, handle API failure, retain a usable player/fallback and all privacy exclusions. If API can't be integrated safely, report before substituting a fake click-based event.
- [x] Verify no new cookies, arbitrary metadata, financial claims, invented video dates/durations or unintended noindex removal.
- [x] Run full `npm test`, `npm run typecheck`, usage client check and `SITE_URL=https://osey.app SITE_INDEXING=public-guides npm run build:static`. Self-review, commit only this task on its feature branch, record exact outputs and limitations.

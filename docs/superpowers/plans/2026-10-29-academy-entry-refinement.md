# Academy 진입·입문 단계·검색 힌트 Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development for independent tasks, TDD and fresh task reviews, then whole-change review.

**Goal:** 승인된1–3번을완성해PC·모바일검증후osey.app에반영한다.
**Architecture:** 기존native앵커/정적두목록/typed i18n labels/CSS토큰을재사용한다. 새저장소·mode파라미터·숨김목록은없다.
**Tech Stack:** Next16.4.3/React19.3,7언어정적출력,PlaywrightChrome/WebKit.
**Spec:** `docs/superpowers/specs/2026-10-29-academy-entry-refinement-design.md`

## Global Constraints

- 기준4595134;기존디자인·원본사진·IDs·모든검색/학습/복귀기능보존.
- 원문·사업수치·영상발행순서·가입/결제·Worker·유료서비스·의존성변경없음.
- 검사는엄격한loopback읽기전용전송정책;공개검사는별도보호.

## Review Focus

- noJS와직접#curriculum-title/#academy-published-videos-title에서도목록접근가능.
- 필터된목록→영상/읽기→명시복귀/Back에서원래행과필터보존.
- 유효하지않거나다른언어/다른주제의overview값은새입문단계를위조하지않음.
- 영상회차05-1와가이드06등기존매체ID구분과ViewTransition중복방지.
- 입력힌트는텍스트값·disabled·포커스등다른상태를바꾸지않고실제테마배경대비확인.

### Task 1: Academy 읽기/영상 진입

**Files:** `src/app/academy/page.tsx`, `src/i18n/academy-browse.tsx`, `.module.css`,필요시`src/app/academy/page.module.css`,관련tests.
**Interfaces:** 기존두목록headingID와locale/count props 유지. 서버출력두목록및native link를제공.
- [x] 실제렌더/native브라우저의글목록우선·두매체명확한링크회귀RED.
- [x] 글목록기본우선과명시적선택링크구현,JS/noJS/해시접근보존.
- [x] source변환7언어·타입·단위검사,독립taskreview.

### Task 2: 입문 현재 단계 일관화

**Files:** `src/app/academy/[id]/page.tsx`, `src/i18n/lesson-reading-heading.tsx`, `learning-path-labels.ts`, `learning-path-navigation.tsx`,필요한작은label컴포넌트/CSS,tests.
**Interfaces:** 기존validated getLearningPathContext와stable lessonID를소비;표시만변경하고문맥/route생성은그대로.
- [x] 유효overview01/02/05의진행표시와일반/다른주제fallback실제렌더RED.
- [x] 모든주진행표시통일,영상EP/원래ID의명확한보조구분.
- [x] 다른query/hash/언어/진입·연속읽기회귀,독립taskreview.

### Task 3: 검색 힌트 대비

**Files:** `src/app/globals.css`또는해당검색CSS,실제브라우저대비검사script.
**Interfaces:** 기존var(--muted)만재사용,검색props/상태변경없음.
- [x] 기존다크3.3161:1를실제브라우저RED로보존.
- [x] 관련검색placeholder에테마대응색상/opacity적용.
- [x] KO주요검색5표면·다국어표본·light/dark4.5:1이상,독립taskreview.

### Task 4: 통합·배포

- [x] 최종releasebuild·타입·7언어·원본이미지·전체단위검사.
- [x] 해당PC/모바일320/390/768/1440·두엔진·noJS·키보드·복귀/학습회귀와실제화면확인.
- [x] freshwhole-change코드/시각검토후기존브랜치push.
- [ ] 정확한SHA Cloudflare성공과보호된공개확인·자체서버/브라우저정리.

증거:`test-results/academy-entry-refinement/`에원본RED·GREEN·review·배포영수증보존.

# Apple 사용성 보완 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 기본 디자인을 유지하면서 확인된 고대비 식별 및 자료 저장 제한 안내 문제를 보완한다.

**Architecture:** 기존 컴포넌트와 CSS에 한정해 수정한다. 저장 훅·검색 상태·이동 처리·영상 자산은 변경하지 않는다.

**Tech Stack:** Next.js 16.4.5, React 19.3.0, CSS Modules, 기존 다국어 정적 빌드.

**Spec:** `docs/superpowers/specs/2026-12-02-apple-usability-design.md`

## Global Constraints

기존 자산·7개 언어·검색 복귀·학습/저장/게임 기록 보존. MCP·Claude Code 검수 금지. 기존 세 개의 미커밋 검증 스크립트와 관련 없는 파일은 건드리지 않는다.

## Review Focus

강제 색상에서 입력 초점·선택 결과·현재 메뉴 구별, 기본 테마 변화 없음, 닫힌 모바일 필터의 저장 실패 안내, 실패 후 탭 내 저장 유지, 검색/기록 복귀를 확인한다.

### Task 1: 자료실 저장 제한 안내

- [ ] 실제 GuideLibrary 렌더링 회귀 사례를 추가하고 수정 전 실패를 기록한다.
- [ ] `src/components/guide-library.tsx`에서 기존 안내 문구를 결과 도구 아래 항상 존재하는 status 영역에 표시한다. 정상 상태에는 빈 여백을 만들지 않는다.
- [ ] 해당 단위검사와 저장 관련 검사를 통과시킨다. 실제 모바일 필터를 닫고 제한된 저장소를 재현해 안내를 확인한다.

### Task 2: 강제 색상 식별

- [ ] Chromium에서 수정 전 입력 초점 소실·현재 메뉴 표시 소실을 기록한다.
- [ ] `global-search.css`, `header.module.css`, `globals.css`에 강제 색상 전용 시스템 색 outline/border를 추가한다.
- [ ] 강제 색상에서 표시를 확인하고 기본/축소 모션·확대·PC/모바일·7개 언어 화면과 기존 검색 동작을 확인한다.

### Task 3: 릴리스

- [ ] 독립 코드 검토, 관련 동작 검사와 `npm run build:release`를 완료한다.
- [ ] 검증 범위와 한계를 문서화하고 작업 파일만 커밋·기존 배포 경로로 반영한다.
- [ ] 공개된 7개 언어 및 변경된 UI를 확인하고 로컬 미리보기를 종료한다.

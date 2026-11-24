# 확인 가능한 안내·학습·게임 진입 Implementation Plan

> **For agentic workers:** Execute the user-approved work in this session with independent file ownership and root integration. Steps use checkbox syntax.

**Goal:** 확인된 정보의 출처를 열람하고 첫 방문·재방문자가 바로 학습을 시작하며 모바일 게임 첫 화면을 자연스럽게 보는 상태를 배포한다.

**Architecture:** 기존 데이터와 검증된 학습 선택자를 유지한다. 공지 출처와 주 버튼 표시를 전용7언어 라벨로 보완하고, 게임은 모바일 CSS와 배포 메타데이터만 바꾼다.

**Tech Stack:** Next16.4.5 / React19.3, CSS Modules, 기존 정적 export·Cloudflare Worker.

**Spec:** docs/superpowers/specs/2026-11-24-confirmed-info-learning-game.md

## Global Constraints

- 기존 디자인·승인된 사진/움직임·검색 복귀·읽음/가이드 저장·게임 기록과7언어 보존.
- 입문 순서01→02→05, 현재6개 BOT 일정과11월15일 포함 확정 유지. 이후 지급 규칙과5개 참여 조건은 미확정 유지.
- 문구 MCP·Claude Code 검수와 실제 거래·문의 전송·집계 쓰기 없음.
- 사전 변경3개 검증 스크립트는 소유하지 않으며 명시적 task 파일만 stage한다.

## Review Focus

- 신규/과거 방문만/선택 주제/입문 완료/전체 완료/잘못된 기록: 기존 선택자와 주 버튼·인물 카드 목적지가 일치해야 한다.
- 저장 제한·JS 비활성: 새 저장키 없이 기존 첫 글 링크와 native 안내가 동작해야 한다.
- 공지: 제공 요약을 발행 원문URL·이미지로 오인시키지 않아야 한다.
- 작은 모바일/긴 번역/명암 모드: 주 버튼·접기·게임 카드가 잘리지 않아야 한다.
- 게임 배포 메타데이터: 원본 패키지 provenance와 현재 배포본 해시/참조 개수를 구분해야 한다.

## Task1 — 공식 안내 (담당 agent)

- [ ] 기존 BOT/참여 목록 검사와 F1/F2 근거를 확인한다.
- [ ] BOT 공지 data/component/전용라벨에 제공받은11월16일 요약·귀속을 추가하고 이전005이미지 링크를 보존한다.
- [ ] 참여 목록의 과거 설명과 미확정 최신조건을 명확히 구별하되 링크를 불필요하게 반복하지 않는다.
- [ ] 관련 내용/날짜/출처/참여 경로 검사와7언어를 검증한다.

## Task2 — 홈 학습 진입 (담당 root)

- [ ] 기존 브라우저 회귀 검사를 새 주 버튼/접힌 이용순서 계약으로 보완하고 이전 export에서 실패를 확인한다.
- [ ] components/home-learning-actions.tsx, i18n/home-learning-actions.tsx에서 기존 선택자를 사용한 주 버튼을 구현한다.
- [ ] HomeJourney의 기존 경로를 native details에 보존하고 HomeContentPanel의 중복 이어읽기 prop을 제거한다.
- [ ] 신규·재방문·주제별·완료·noJS·검색·사진·모션·기록 보존을 실제 브라우저로 확인한다.

## Task3 — 게임 모바일 배경 (담당 agent)

- [ ] 기존390px 재현 이미지와 player 모바일 CSS를 대조한다.
- [ ] 두 배경과 무효 전환 띠를 단일 승인 이미지로 정리한다.
- [ ] 원본 provenance를 보존한 채 배포 player 해시/크기·참조 메타데이터와 검사 기대값을 갱신한다.
- [ ] 첫 방문/재방문·짧은 화면·언어·desktop/기록 보존을 검증한다.

## Integration / release

- [ ] npm run build:release 및 deploy:static -- --dry-run 성공.
- [ ] 로컬 static preview에서 관련 Chromium/WebKit 회귀와 실제 PC·모바일 시각 확인.
- [ ] 변경 파일만 검토/커밋/push하고 정확 SHA의 자동 배포를 관찰한다.
- [ ] 공개 페이지·주 버튼·요약/기존공지·게임 asset·도메인을 읽기 전용으로 확인한다.

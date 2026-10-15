```text
/make-plan Refine ODYSSEY × OSEY의 모바일 탐색·비교·읽기 맥락 based on a Dieter Rams audit (total 20/30).

Verdict paragraph:
> 20/30, 0점 원칙이 없으므로 기존 ODYSSEY × OSEY의 브랜드·기능을 보존하고 모바일 탐색·비교·읽기 맥락을 정돈하는 REFINE이 적합하다.

Project: /Users/jktiger/Desktop/오디세이/웹사이트 프로젝트
Branch: feat/odyssey-osey-community-mvp, audited HEAD ba8674c.
Audience: OSEY 영상·공유 링크로 방문하는 한국어 신규 이용자와 자료를 다시 찾는 재방문자.
Primary task: 프로젝트를 이해하고 학습·참여 조건을 비교한 뒤 검증된 안내를 찾는다.
Stack: installed Next16/React19/TypeScript; writing product code requires reading relevant installed node_modules/next/dist/docs first.

Keep:
- Principle #6 (honest) scored 3 — src/data/content.ts:11, src/components/ui.tsx:13–25, src/app/dashboard/page.tsx:10. Regression: missing official URLs remain null/disabled; source notes stay; no real-looking balance, payout, completed transaction or video certification.
- Principle #7 (long-lasting) scored 3 — src/app/globals.css:1–3, src/components/osey-feature-image.tsx, src/app/page.tsx:10–19. Regression: cream/blue tokens, approved portrait and its fallback/contain frame, brand roles and light/dark remain intact.
- Preserve existing global search, saved guide store/key, real-count recovery, Academy reading/resume store/keys, guide contents, feedback, source lightbox and mobile navigation.

Fix in priority order:
1. 모바일 자료실 필터를 접고 검색·선택 조건·결과를 먼저 노출한다. 근거: E1, 모바일 필터 약 528px·첫 결과 y1235px.
2. 가이드에서 돌아올 때 검색 조건·보기 방식·목록 위치를 복원한다. 근거: E2, 실제 3개 검색 결과가 복귀 시 전체 19개로 초기화됨.
3. 모바일 노드 비교에서 항목명과 노드명을 유지하고 핵심 차이를 먼저 비교하게 한다. 근거: E3, 보이는 354px 안에 550px 표·항목명 220px.
4. 모바일 핵심 안내 글씨와 링크 터치 영역을 정돈한다. 근거: E4, 메타 정보 10.72–12.32px·일부 제목/입력 높이 29–30px.
5. 자료실 진입과 미리보기·도움말 명칭을 실제 제공 기능에 맞춘다. 근거: E5, 데스크톱 자료실 진입 부재·커뮤니티/마이 라벨·용어 혼용.

Evidence details inline:
- E1: guide-library.tsx:79–95 + library.css:186–208;390×844 first guide begins at document y1235–1241, 17 stage/topic choices precede it. Keep full desktop sidebar; mobile reveal detail filters on request with selected-condition summary and usable keyboard focus. Retain q/stage/topic/recent/saved/sort/view URL semantics and real recovery counts.
- E2: result links use /guides/id, top and bottom detail return links use plain /guides (guides/[id]/page.tsx:28,39). Runtime /guides?q=node&topic=nodes&sort=title&view=grid→node-basics→breadcrumb restored blank query+19 rather than3 results. Restore validated internal conditions+scroll; direct/deep links need a normal fallback. Reject external/unbounded return targets.
- E3: nodes-panel.tsx:57–83 + participation.css:34–45,114–115. At390 scroll viewport354, table550, item labels220, 4cards763px tall, table y1821. Preserve actual source figures/attributes and existing scroll hint; preview a compact/sticky mobile comparison before deciding final layout. Do not auto-rank the most profitable node.
- E4: library.css metadata10.72–12.32px; corebody14.4–18px. Academy title links29px, guide/FAQ input30px despite58px wrapper. Consider meaningful metadata13–14px and44px project comfort targets. Do not claim WCAG violation solely duefontsize or ignore associated large labels; WCAG2.2AA minimum24px has exceptions.
- E5: header.tsx:9,67,70; faq-panel.tsx:53,58; Academy04 in academy.ts:8 uses유동형 while staking-panel.tsx:8/guides.json use자유형. Direct Guides navigation needs1190px breakpoint width testing; choose labels matching actual preview/help/preparation. Approved business wording needs owner/source confirmation.

Out of scope: account/backend/DB/login/payment/wallet/actual node purchase/staking/official URL invention/video invention/domain purchase/deployment, new character imagery, brand redesign, unapproved changes to financial content. Home recent shortcuts and inline definitions are later optional candidates, not automatically part of this pass.

Deliverables:
- For each selected fix: target files, bounded behavior, edge cases and meaningful verification.
- Consolidate any sizing/token decisions; keep changes narrowly scoped and preserve unrelated user work.
- Regression checklist for both Keep principles and existing controls.
- Check 320/390/768/1440, light/dark, keyboard, reduced motion, direct links and browser history. Capture desktop/mobile evidence.
- Current audit is observation, not implementation authorization. Scope the user's approved next action before coding; do not ask them to approve an already authorized step again.

Guard against: needless abstractions, restyling strong areas, adding heavy animation libraries, duplicate features, unvalidated redirect inputs, or presenting mock financial state as real. Verify current branch/worktree status before changing files.
```

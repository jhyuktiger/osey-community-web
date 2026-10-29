# 쉬운 혜택 표현 Implementation Plan

> **For agentic workers:** Apply the approved copy brief inline, prepare native acceptance independently, and obtain one fresh final review before publishing.

**Goal:** 승인된 교정 두 건과 쉬운 용어를 반영하고 PC·모바일 검증 후 osey.app에 배포한다.
**Architecture:** 기존 한국어 문구·번역 키만 문맥별로 바꾸고 내부 ID·검색 별칭·상태는 보존한다.
**Tech Stack:** Next16.4.3/React19.3, 7언어 정적 빌드, Playwright Chromium/WebKit.
**Spec:** `docs/superpowers/specs/2026-10-29-plain-benefit-copy-design.md`

## Global Constraints

- 기준b233641, 기존 배포 브랜치 재사용. 역사적 DESIGN-IS 파일은 변경하거나 커밋하지 않는다.
- 사진·디자인·수치·가격·날짜·정책 조건·출처·ID·무료 구성 보존. 의미를 넓히거나 수익·주식 소유를 보장하지 않는다.
- MCP에는 개인정보 없는 최종 문구만 전송한다. 실제 스키마와 무료 한도를 확인하고 보수/standard로 실행한다.
- 로컬 브라우저 검사는 loopback GET/HEAD와 로컬 상태만 허용하고 API·통계·외부 미디어·변경 요청은 차단한다. 공개 확인은 읽기만 수행한다.

## Review Focus

- 일반 혜택과 조건부 주식 권리를 혼동하지 않으며 DAO를 새로운 투표권으로 설명하지 않는다.
- 6개 사전의 새 한국어 키가 누락되지 않고 기존 외국어 값·비율을 보존한다.
- 화면에서는 `권익`을 없애도 이전 검색 질문은 작동하고 새 질문은 엄격한 완결 질문에만 적용된다.
- 긴 새 가이드 제목과 용어 버튼이 320px에서 잘리지 않으며 기존 해시·포커스·수평 비교표가 유지된다.
- 숫자·부정·없는 회차가 붙은 검색을 임의로 완화하지 않으며 읽음·저장·복귀·영상 연결도 유지한다.

### Task 1: 문구 초안과 최종 MCP 검수

**Files:** `src/data/{guides.json,faqs.json,headquarters-faqs.json,glossary.ts}`, `src/app/{nodes,about}/page.tsx`, `src/components/nodes-panel.tsx`, `src/i18n/topic-learning-labels.ts`.
- [x] 표시 문구의 문맥별 교체 지도를 만들고 수치·조건·출처 비교 원본을 보관한다.
- [x] 최종 초안을 MCP 가독성·보수 교정·대조로 검수하고 경고 교정안은 제외한다.
- [x] 두 승인 교정과 문맥별 용어를 적용하고, 검색 별칭 밖 작성 소스의 이전 단어가 사라졌는지 확인한다.

### Task 2: 번역 연결과 검색 호환

**Files:** `src/i18n/messages/{en,zh-CN,ja,es,id,vi}.json`, `src/i18n/search-intents.ts`, `tests/question-search.test.ts`, 기존 용어·비교표 브라우저 검사.
- [x] 새 완결 질문의 실제 검색 인덱스 검사 RED를 확인한다.
- [x] 새 한국어 키를 기존 번역에 연결하고 기존 검색 질문과 내부 rights 키를 유지한다.
- [x] 새 질문과 부정·숫자·알 수 없는 수식어의 엄격성을 확인하고 기존 검사 레이블을 갱신한다.

### Task 3: 검증과 공개 반영

- [x] 전체 unit·타입·6개 번역·수치·원본 이미지·정적 출력 릴리스 검사.
- [x] 두 엔진 PC·모바일, 변경 가이드·용어 도움말·노드 선택/비교·검색·읽음/저장·복귀 검사와 화면 확인.
- [ ] 독립 전체 변경 검토 후 승인된 파일만 커밋·push한다.
- [ ] 정확한 SHA Cloudflare 성공과 공개 화면·HTTP 검사 확인, 자체 서버·브라우저·MCP 세션 정리.

증거: `test-results/plain-benefit-copy-2026-10-29/`.

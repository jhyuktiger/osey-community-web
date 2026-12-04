# OSEY 외부 GitHub 저장소 목록

2026-12-04 기준. OSEY 대화에서 사용자가 직접 공유한 저장소 17개를 모았다. 12월 4일 목록의 축약 주소는 GitHub 원본에 연결했다. Taste는 한 번만 기록했고, 앞서 공유한 Jakub.kr과 이번 목록의 GitHub 저장소는 같은 항목에 묶었다.

## 2026-12-04에 적용한 세 가지

### Diagram Design — 비트코인 05편 거래 확인 도식

비트코인 05편에 **네트워크 전파 → 첫 확인 → 추가 확인**을 배치했다. 기존 비트코인 색과 글꼴로 PC에서 가로, 모바일에서 세로로 읽히게 구성했다. 대기 시간이 달라질 수 있다는 안내는 바로 아래에 두고 단계 문구는 기존 검색 색인에 연결했다. 7개 언어에서 320px, 390px, 1440px 배치를 확인했다. 다음 학습 도식에도 출처가 확인된 순서와 관계를 쓰고, 시간·수치·조건은 본문 출처와 대조한다. [cathrynlavery/diagram-design](https://github.com/cathrynlavery/diagram-design) · [도식 작성 기준](https://github.com/cathrynlavery/diagram-design/blob/main/skills/diagram-design/SKILL.md) · [비트코인 거래 확인 설명](https://developer.bitcoin.org/devguide/payment_processing.html#verifying-payment).

### Jakub의 `break` — 통합 검색의 여러 상태 비교

실제 통합 검색의 결과 표시·결과 없음·불러오는 중·실패를 7개 언어, 좁은 화면과 200% CSS 확대 표본에서 비교했다. 낮고 좁은 화면에서 긴 제목이 닫기 버튼을 줄이는 문제를 발견해 버튼의 44px 영역을 고정했다. Chromium과 WebKit에서 각각 38개 상태를 통과했다. [검색 상태 비교 스크립트](../scripts/verify-search-states.mjs)를 로컬 미리보기에서 실행하고 출력 폴더의 `index.html`을 열면 같은 형태로 비교할 수 있다. 자료실 필터나 저장 실패 안내를 확인할 때도 컴포넌트 하나를 고르고 실제로 발생할 상태부터 열어 본다. [jakubkrehel/skills](https://github.com/jakubkrehel/skills) · [`break` 원본](https://github.com/jakubkrehel/skills/blob/main/skills/break/SKILL.md) · [Jakub.kr](https://jakub.kr/).

11월에는 같은 저장소의 접근성·문구·배치 기준을 검색 위치와 키보드 초점 복귀, 학습 완료 뒤 다음 행동, 자료실 필터·결과 수에 선별 반영했다. 12월 작업은 그 기준을 실제 화면의 여러 상태에 적용하는 후속 점검이다. [검색·학습 이동 확인](verification-2026-11-08-search-focus-completion.md) · [자료실 상태 확인](verification-2026-11-08-catalog-filter-followup.md).

### Hallmark — 홈과 Academy의 중복 점검

홈의 학습 과정 선택에서 같은 Academy로 가는 보조 링크를 제거했다. Academy 학습 목록에서는 섹션 제목과 겹치던 `학습 가이드` 라벨을 줄이고 각 편의 주제는 남겼다. 이후에도 중복이 의심되는 화면 한 곳에서, 지워도 목적지·출처·조건·현재 상태가 분명한 요소를 정리한다. 학습 번호, 공개 영상 회차, 읽음 표시와 정책 조건은 각각 의미가 있다. [Nutlope/hallmark](https://github.com/Nutlope/hallmark) · [점검 기준](https://github.com/Nutlope/hallmark/blob/main/skills/hallmark/SKILL.md).

## 이전에 활용한 저장소

| 원본 | OSEY에 반영한 내용과 기록 |
| --- | --- |
| [Seokwoooo/lucian-uxui](https://github.com/Seokwoooo/lucian-uxui) | 2026-10-15. 예제의 상호작용을 참고해 가이드 저장, 승인 자료 확대, 검색 결과가 없을 때의 복구를 구현했다. [적용·검증 기록](13-lucian-reader-conveniences.md). |
| [Seokwoooo/lucian-icons](https://github.com/Seokwoooo/lucian-icons) | 2026-10-22. 테마·저장·복사·메뉴·Academy 진입에 쓰는 아이콘 정의 6개와 공용 런타임을 원본 커밋에 고정했다. 기존 동작과 정적 대체 아이콘을 유지한다. [적용·검증 기록](verification-2026-10-22-lucian-icons.md) · [저작권·출처](../THIRD_PARTY_NOTICES.md). |
| [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | 2026-10-29. 홈과 Academy의 장식용 소제목·번호·겹치는 화살표를 정리하고 필요한 구획과 링크는 유지했다. 기존 화면을 다듬을 때의 참고 자료다. [적용·검증 기록](verification-2026-10-29-taste-home-refinement.md). |
| [elayadesign/ai-design-skills](https://github.com/elayadesign/ai-design-skills) | 2026-10-30. 다음 행동, 글자와 간격의 위계, 다국어 가독성, 상태 누락 점검을 품질 기준에 반영했다. 비활성 버튼의 hover도 이 범위에서 보완했다. [품질 기준](osey-design-quality.md) · [적용·검증 기록](verification-2026-10-30-selective-design.md). |
| [meta/astryx](https://github.com/meta/astryx) | 2026-11-13. 입력 처리 기준을 참고해 한글 입력을 조합하는 동안 Enter로 검색 결과가 열리거나 Esc로 검색창이 닫히는 동작을 막았다. 현재 OSEY 구성 요소와 스타일을 사용한다. 적용 커밋 `a5960f2`. [검색 회귀 검사](../scripts/verify-search-return-edges.mjs) · [후속 확인](verification-2026-11-26-bughunter.md#근거와-확인-결과). |
| [edisonmbli/refactoring-ui-skill](https://github.com/edisonmbli/refactoring-ui-skill) | 2026-11-25. Academy 영상 회차의 시각적 강조와 자료실 빈 결과의 주된 복구 행동·간격을 정리했다. 화면의 위계와 간격을 다시 점검할 때 쓸 수 있다. [적용·검증 기록](verification-2026-11-25-refactoring-ui-polish.md). |
| [elementalsouls/Claude-BugHunter](https://github.com/elementalsouls/Claude-BugHunter) | 2026-11-26. OSEY가 관리하는 코드의 방어적 검토에 재현·오탐 확인·회귀 검사 방법을 참고했다. 늦게 도착한 팝업 닫기 이벤트와 다시 열린 화면에서 오래된 저장 상태를 쓰는 문제를 수정했다. [검토·검증 기록](verification-2026-11-26-bughunter.md). |
| [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill) | 2026-12-02. Apple HIG를 정리한 비공식 자료에서 웹에 맞는 접근성 기준을 참고했다. 강제 색상 모드의 검색 초점·현재 메뉴 식별과 모바일의 저장 실패 안내를 보완했다. [적용·검증 기록](verification-2026-12-02-apple-usability.md). |

## 용도가 생길 때 꺼낼 저장소

아래 문장을 다음 작업의 요청문으로 그대로 쓸 수 있다.

| 원본 | 사용 시점 | 요청문 |
| --- | --- | --- |
| [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | 새 페이지나 복합 컴포넌트 설계 | 새 화면의 우선 행동과 모바일·키보드·빈 결과·오류 상태를 정리하고 기존 OSEY 컴포넌트와 색 변수로 시안을 만들어 줘. |
| [tt-a1i/archify](https://github.com/tt-a1i/archify) | 선택에 따라 경로가 달라지는 심화 학습 | 출처가 있는 심화 가이드 한 주제를 골라 클릭하며 분기를 따라가는 독립 HTML 시안을 만들어 줘. 같은 내용의 읽기용 요약도 제공해 줘. |
| [zarazhangrui/frontend-slides](https://github.com/zarazhangrui/frontend-slides) | 본사 공유용 소개 자료나 별도 학습 발표 | 승인된 자료·이미지·수치로 본사에 공유할 HTML 발표 자료를 만들어 줘. 각 장의 핵심 메시지와 출처가 분명하고 키보드로도 넘길 수 있게 해 줘. |
| [google-labs-code/stitch-skills](https://github.com/google-labs-code/stitch-skills) | 새 화면의 레이아웃 후보를 비교할 때 | 승인받은 공개 자료로 같은 콘텐츠를 담은 새 화면 시안 두 가지를 비교해 줘. 기존 OSEY의 색·사진·글꼴을 기준으로 하고, 선택한 시안을 기존 컴포넌트로 옮길 범위를 알려줘. Stitch 사용에는 서비스 연결과 전송할 자료 범위 확인이 필요하다. |

다음 두 저장소는 현재 OSEY 본편에서 우선순위가 낮다.

- **scroll-world**는 독립 홍보 페이지를 별도로 기획할 때 검토한다. 요청문은 “승인된 이미지·영상과 제작 예산으로 별도 홍보 페이지 시안을 만들어 줘. 같은 내용은 모션을 줄이거나 끈 상태에서도 읽을 수 있게 해 줘.” 원본의 기본 영상 생성 경로에는 외부 서비스와 영상 제작 비용이 따른다. [oso95/scroll-world](https://github.com/oso95/scroll-world).
- **Website Cloner**는 소스가 사라진 자체 화면이나 권한이 있는 화면의 복원에 용도가 있다. 요청문은 “소스를 확보할 수 없는 자체 화면의 구조와 상호작용을 확인하고, 허용된 자료로 독립적인 복원 시안을 만들어 줘.” OSEY에는 원본 코드와 적용 기록이 있다. [JCodesMore/ai-website-cloner-template](https://github.com/JCodesMore/ai-website-cloner-template).

## 다시 사용할 때 지킬 OSEY 기준

- 현재 화면과 동작을 먼저 확인하고, 재현된 문제나 분명한 이용상의 이점이 있는 범위만 수정한다. 기존 헤더·레이아웃·승인된 OSEY 사진·파랑과 비트코인 노랑·글꼴·모션·무료 배포 경로를 기준으로 삼는다.
- 7개 언어, 검색어·필터·정렬·뒤로 가기·키보드 초점, 검색·읽음·저장·이어 읽기·게임 기록을 보존한다. 시작 학습 순서는 01→02→05다. PC·좁은 모바일·두 테마에서 영향을 받는 상태를 확인하고, 보고서에는 실제 합성 조건과 확인 범위를 적는다.
- 출처가 확인된 문구·수치·정책 조건과 실제 동작을 기준으로 한다. 외부 스킬을 사용할 때는 현재 환경에서 읽을 수 있는 원본과 적용 범위를 확인한다. 문구 검수 MCP와 Claude Code 검수는 `AGENTS.md`의 보류 지시를 따른다. [OSEY 디자인 품질 기준](osey-design-quality.md) · [프로젝트 지침](../AGENTS.md).

관련 자료로 품질 기준을 만들며 함께 읽은 [elayadesign/redesign-skill](https://github.com/elayadesign/redesign-skill)과, 사용자가 별도로 공유한 웹 참고 자료 [Refero Styles](https://styles.refero.design/) 및 [Lucian UX/UI 갤러리](https://lucianlabs.dev/uxui-prompt/)가 있다.

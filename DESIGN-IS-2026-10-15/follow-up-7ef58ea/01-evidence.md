# 추가 점검 근거

기준 `7ef58ea`. 이전 개선의 재검증을 넘어, 남은 사용 흐름을 조사했다. 제품 소스 변경은 없다.

## E1 — Academy 모바일 목록 접근

실제 Playwright Chrome 390×900, 첫 방문, 라이트 모드. 소개 영역 726.84px, 첫 학습 행 y1271.77, 제목 y1324.77. `AcademyResume` 래퍼는 142px, 실제 시작 버튼은 52px로 높이 예약 90px가 남는다. 이는 상태별 재배치 시 레이아웃 안정성도 함께 고려해야 한다는 근거이며, CSS 최소 높이를 일괄 삭제하라는 지시는 아니다. 브랜드 이미지는 354×202.28px.

근거: `src/components/academy-resume.module.css:1–4,38–42`, `src/app/academy/page.tsx:8`. [상단 화면](academy-top-390.png). 전체 목록 바로가기와 시작 상태의 높이 조정이 후보이다.

## E2 — Academy 목록 맥락 상실

루트 에이전트가 실제 UI에서 ‘사업 구상’을 선택해 2편으로 줄이고 07편을 열었다. 상세의 상단 ‘OSEY Academy’를 눌러 돌아오자 ‘전체’ 및 8편으로 초기화됐다. Chrome DevTools의 창 최소 너비 때문에 이 재현은 실제 innerWidth=500에서 확인했으며 390px 재현으로 표현하지 않는다.

근거: `src/components/academy-library.tsx:12–17,27–29`는 로컬 query/category 상태만 사용. `src/app/academy/[id]/page.tsx:17`의 복귀 href는 고정 `/academy`. 자료실의 이미 개선된 복귀와 별개인 Academy 문제이다.

## E3 — 재방문자의 홈 진입

홈 대표 카드는 항상 `/academy/01`, `01 / 08`, ‘첫 번째 이야기’이다. 시작 페이지 학습 단계도 01편으로 고정. Academy 자체에는 방문 편·수동 읽음 상태에 따른 다음 편 계산이 이미 있다.

근거: `src/app/page.tsx:10–11`, `src/app/start/page.tsx:9`, `src/components/academy-resume.tsx:11–29`, `src/lib/academy-resume.ts:14–22`, `src/components/use-academy-resume.ts:51–58`. 기존 사진·카드를 바꾸기보다 별도 작은 ‘최근 학습 열기’ 링크가 적절하다. 현재 기록은 방문한 편이며 글 안의 스크롤 위치를 뜻하지 않는다.

## E4 — 메뉴 기대와 용어 순서

- ‘커뮤니티·지원’은 FAQ·문의 준비·원자료로 이동하며, 실제 문의 접수는 없다. ‘도움말·자료’가 현재 기능을 더 직접 설명한다. `src/components/header.tsx:9,67,70` ↔ `src/app/support/page.tsx:7–10`, `src/components/faq-panel.tsx:58`.
- ‘마이 대시보드 DEMO’는 계정 미연결 샘플이다. ‘대시보드 미리보기’와 DEMO 표시를 함께 두는 후보. `src/components/header.tsx:68,70` ↔ `src/app/dashboard/page.tsx:7–10`.
- 모바일 메뉴 현재 위치는 경로 완전 일치이고 데스크톱은 하위 경로도 매칭한다. `/academy/04`에서는 모바일 상위 메뉴의 현재 위치 표시가 빠진다. `src/components/header.tsx:67,70`. 코드로 확인했으며 별도 실기기 재현으로 주장하지 않는다.
- 스테이킹 배수 1.0M~2.5M이 M의 정의보다 먼저 나온다. 실제 500px UI에서 첫 배수 y760, 정의 제목 y1658. `src/app/staking/page.tsx:15–18`, `src/components/staking-panel.tsx:7–12,41–53`.
- Academy04의 ‘유동형’과 패널·가이드·FAQ의 ‘자유형’이 혼재한다. `src/data/academy.ts:8`, `src/components/staking-panel.tsx:8`, `src/data/faqs.json:77`, `src/data/guides.json:466`. ‘자유형’을 ‘언제든 출금’으로 바꾸면 안 된다. `src/data/faqs.json:88–89`는 실제 해제 정책 확인을 요구한다.

제한된 전체 문구 목록: Header 자체의 메뉴는 홈/프로젝트/노드/스테이킹/OSEY Academy/커뮤니티·지원/전체 가이드/마이 대시보드·DEMO. 상단은 ODYSSEY × OSEY COMMUNITY PLATFORM/로컬 미리보기·안내 및 데모, 접근성 레이블은 ODYSSEY 홈/주요 메뉴/모바일 주요 메뉴/메뉴 열기·닫기/라이트·다크 모드로 전환. 별도 GlobalSearch 내부 문구는 이 인벤토리에서 제외했다. StakingPanel 전체 문구는 위 제목·기간 5개·배수 5개, ‘자료상 기준 배수’, ‘선택한 기간’, 각 기간 조건 읽는 방법, 각 기간 설명 5개와 예치/수익 보장을 하지 않는 안내로 구성된다. 원문은 위 정확한 소스 범위에 보존되어 있다.

## E5 — 조작과 작은 글자

Academy 8행 각각 같은 목적지로 제목/‘내용 읽기’ 링크가 둘씩 있어 총16개 링크. 실제 390px 첫 제목 링크 140.19×29px, 내용 읽기 링크 103.95×44px. 한 행을 하나의 충분한 크기 링크로 정돈하면 작은 클릭 영역과 키보드 중복 정지를 함께 줄일 수 있다. 29px를 WCAG 위반으로 판정한 것은 아니다. `src/components/academy-library.tsx:29`. [행 화면](academy-row-390.png).

완료 버튼 ‘학습 내용 읽음’을 다시 누르면 `toggleRead`로 취소한다. 상태와 취소 동작을 함께 드러낼 여지가 있다. `src/components/lesson-progress.tsx:6–9`, `src/components/use-reading-progress.ts:63–81`.

실측 보조 글자: FAQ 분류10.72px, 복사 안내11.52px, 출처/학습 상태12px, 최상단 안내9px. 일괄 확대보다 학습 상태·출처·실패 안내 등 읽어야 하는 문구부터 13~14px 검토. `src/components/library.css:125,136,142`, `src/app/globals.css:9–10`. 체크박스 자체20px이나 클릭 라벨48px로 작동하므로 작은 터치 영역 문제로 지적하지 않는다.

## E6 — 보존할 상태·시각 체계와 정직성

크림/아이보리·블루·차콜 토큰, 승인 사진, 선/여백의 체계가 유지된다. 주요 텍스트 최저 측정 대비13.52:1, 조사한 전체 텍스트 최저5.12:1. 실제 CSS 색과 가장 가까운 불투명 배경의 WCAG2 sRGB 계산이며 이미지·그라디언트·opacity 영역은 제외했다. 색 대비 전체 감사를 완수했다는 뜻이 아니다.

홈390/1440·Academy390·지원390 네 화면에서 Axe 위반0·가로 넘침0, 런타임 오류0. Academy/FAQ 빈 상태, FAQ 펼침, 복사 성공, writeText 거부 주입에 따른 오류 안내와 3px 윤곽선/4px 간격의 포커스를 실제 관찰했다. 비활성 서비스 버튼은 미연동을 표시. 복사 로딩 분기는 코드에 있으나 pending 화면을 실제 관측하지는 않았다.

보장 수익·가짜 잔액·자동 수료·가짜 문의 전송 성공은 조사 범위에서 발견하지 못했다. 원문·DEMO·미조회·기기 내 수동 읽음·영상 준비 중 안내를 보존해야 한다. `src/components/ui.tsx:13–18`, `src/components/video-player.tsx:7–9`, `src/components/academy-library.tsx:22–25`, `src/app/dashboard/page.tsx:10`, `src/components/faq-panel.tsx:58`.

주요 관측 간격은 모바일18/36/58px, 데스크톱74/88/110px 등. 관측 색은 4개 표면의 CSS 텍스트+불투명 배경 합집합15종(이미지·SVG·테두리 제외). 실제 글자 크기9~75px, 모바일 홈16단계. 개수 자체만으로 나쁜 디자인이라 판정하지 않았다.

## E7 — 구조·자원 기준값

수동 소스 확장 집계(main만, 헤더/푸터/닫힌 검색 모달 제외, disabled 포함): 홈25, Academy23(학습 링크16 포함), 시작11, 스테이킹11, 지원65(접힌 FAQ 답변 링크의 DOM까지 포함). 지원65는 처음부터 보이거나 키보드 이동 가능한 수와 다르다. JSX AST 최대 깊이(컴포넌트 인라인 확장 안 함): 홈8/Header5/AcademyLibrary7/Academy페이지5/상세6/시작6/지원5/FAQ6/스테이킹페이지6/패널5. 근거는 각 파일의 return JSX와 고정 데이터 map이며 의미상 dead import 수는 미측정이다. 13개 파일 AST에서 식별자 사용 흔적조차 없는 import 후보는0이었다.

동일 행 안의 Academy 중복8회와 달리 홈의 여러 섹션에서 동일 목적지로 연결하는 것은 문맥별 진입점이므로 개수만 보고 삭제하지 않는다.

콜드 캐시 Chrome·localhost·제한 없는 네트워크, networkidle+1800ms까지 CDP encodedDataLength 합계(prefetch 포함):

| 표면 | JS 요청/encoded bytes | 전체 요청/encoded bytes |
|---|---:|---:|
| 홈390 |11 / 181254|32 / 274830|
| 홈1440 |14 / 194302|45 / 318572|

이는 압축 해제 JS 크기나 외부 모바일 성능이 아니다. TTI는 미측정. 네 표면 모두 안정 후 실행 중 애니메이션0. 초기 열려 있는 모달0, 닫힌 dialog는 홈/Academy1개·지원2개. 홈의 라벨류 배지3개(모바일)/4개(데스크톱), Academy·지원 초기 배지0으로 관측했다. 알림 전송·추적은 발견하지 못했다. `prefers-reduced-motion` 분기는 기존 여정/선택/진행 CSS에 보존되어 있다.

## 재현 자료와 한계

기존 프로젝트 Playwright 사용(agent-browser 스킬은 현재 카탈로그에 없음). 원시 자료: `test-results/ux-followup-visual/results.json`, `targeted.json`, 실행 스크립트와 화면. 요청별 전체 테스트나 빌드를 반복하지 않았으며 이번 작업은 제품 변경이 없는 조사이다. 실제 iPhone/Safari/VoiceOver·초심자 사용자 과제·전환율·최신 공식 거래 정책은 조사하지 않았다.

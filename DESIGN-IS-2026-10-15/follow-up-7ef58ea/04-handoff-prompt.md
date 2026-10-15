```text
/make-plan Refine ODYSSEY × OSEY Academy·재방문·메뉴 흐름 based on a Dieter Rams audit (total20/30).

판정:
> 20/30이며 0점 원칙이 없으므로, 승인된 디자인과 정직한 상태 안내를 보존하고 Academy·재방문·메뉴·용어의 사용 흐름을 다듬는 REFINE을 권한다.

보존:
- #6 Honest 3점: 공식 거래/API 미연동, 원문 조건·DEMO·미조회·영상 대기·수동 읽음의 정확한 안내. 근거 src/components/ui.tsx:13–18, academy-library.tsx:22–25, video-player.tsx:7–9, src/app/dashboard/page.tsx:10. 회귀: 실제 결제/가입 버튼 활성화나 자동 인증/가짜 성공이 없어야 한다.
- #7 Long-lasting 3점: 기존 크림/블루·차콜 토큰, 승인 OSEY 사진, 콘텐츠 중심 구분선/여백. 근거 src/app/globals.css, src/components/osey-feature-image.tsx. 회귀: 승인 자산 해시·기존 반응형 화면 보존.

우선순위:
1. Academy 모바일에 학습 목록 바로가기를 추가하고, 첫 방문의 불필요한 높이 예약을 줄인다. 기존 브랜드 이미지는 보존한다. 근거: E1.
2. Academy 검색·주제·목록 위치를 학습 상세에서 돌아올 때 복원한다. 근거: E2.
3. 홈에 기기 내 기록이 있는 이용자만 볼 수 있는 최근 학습 열기를 추가한다. 기존 OSEY 대표 카드는 보존한다. 근거: E3.
4. 메뉴 이름·모바일 현재 위치와 전문 용어의 첫 설명을 실제 기능에 맞춘다. 근거: E4.
5. Academy 행의 중복 링크·읽음 취소 표현과 모바일 보조 글자 크기를 정돈한다. 근거: E5.

구체적인 근거:
E1: 실제390×900 Academy 첫 제목 y1324.77, resume 래퍼142px/CTA52px. 파일 src/components/academy-resume.module.css:3,41, src/app/academy/page.tsx:8.
E2: 사업 구상2편→07편→상단 OSEY Academy 복귀 시 전체8편으로 초기화 재현. academy-library.tsx:12–17,27–29, src/app/academy/[id]/page.tsx:17.
E3: 홈은 /academy/01 고정이나 academy-resume.tsx:11–29와 lib/academy-resume.ts:14–22에 최근/다음 편 선택 로직이 있다. 방문 편만 기록하므로 스크롤 이어 읽기라고 과장하지 않는다.
E4: header.tsx:9,67–70의 커뮤니티·지원/마이 대시보드 명칭과 모바일 exact-match 현재 위치. /support는 문의 준비이고 실제 접수가 없다. M 정의는 src/app/staking/page.tsx:18로 패널보다 뒤, Academy04 유동형/다른 화면 자유형 혼재. 수치와 조건은 보존한다.
E5: academy-library.tsx:29에 행별 같은 목적지2링크, 첫 제목140.19×29px/내용읽기103.95×44px. lesson-progress.tsx:9 완료 버튼 재클릭은 취소. 모바일 FAQ 분류10.72px/복사 안내11.52px/학습 상태12px는 가독성 점검 후보이며 자동 WCAG 위반으로 단정하지 않는다.

첫 구현은1~3번만 구체화하고 사용자 승인 범위를 따를 것. 변경 파일·정확한 동작·검증을 각 항목에 제시한다. 기존 자료실 필터/복귀, 노드 비교, 검색/메뉴/북마크/승인 자료 미리보기는 유지한다. URL/저장소 차단과 키보드/모션 감소/초기 레이아웃 안정성도 검증한다. 새 계정 수집·뉴스 게시판·금융 API·과한 모션·사진 교체·전면 재디자인은 범위 밖이다. 불필요한 공통 추상화를 만들지 않는다.
```

```text
/make-plan Refine ODYSSEY × OSEY 커뮤니티의 모바일 학습·읽기·공유 흐름 based on a Dieter Rams audit (total21/30).

Verdict paragraph:
> REFINE:21/30이며 기존 브랜드·정보 구조·정직한 상태 구분을 유지하면서 모바일 학습 진입과 읽기·공유 행동을 다듬는다.

Primary user: 프로젝트를 처음 이해하고 학습·참여 조건·공식 도움말로 이동하는 한국어 이용자.
Current stack: Next16.4·React19.3·TypeScript·기존 CSS. 앱은 이미 실행 중이며 이번 문서는 구현 전 추천이다.

Keep:
- #6 Honest scored3. 영상은 공개 준비 중, 읽음은 기기 내 수동 체크이며 수료 인증이 아니다. 실제 금융·계정 연동 비활성화 유지. Evidence:src/data/academy.ts:1–12, src/components/lesson-progress.tsx:9, src/app/dashboard/page.tsx:7–10. Regression:영상URL을 추정 생성하지 않고 실제 구매·예치·출금·보상 수치를 만들지 않는다.
- #7 Long-lasting scored3. 아이보리·블루·차콜 토큰, 직접적인 목록/표와 읽기 구조 유지. Evidence:src/app/globals.css:1–4, src/components/guide-reading.css:1–18. Regression:밝은/어두운 테마와390/1440px 화면 비교.
- 사용자 승인 홈 흰 셔츠 사진·Academy OSEY JPG·공유 메타데이터, 검색·북마크·필터URL·목록 복귀·기존 저장 키 유지.

Fix in priority order:
1. #2·#5 — 모바일 학습 진입: 홈 Academy 카드의 제목·읽기 행동을 사진보다 먼저 보여주고, Academy 소개·브랜드 영역의 모바일 높이를 줄여 학습 목록 접근을 앞당긴다. 근거:E2, src/app/academy/page.tsx:9, src/app/page.tsx:12.
2. #2·#4 — 읽기 위치 안내: 가이드의 현재 절 표시·접을 수 있는 목차·본문 위치 복원부터 설계한다. 스크롤 위치와 수동 읽음 체크를 구분한다. 근거:E1·E2·E3, src/app/guides/[id]/page.tsx:32–37, src/components/use-academy-resume.ts:56–68.
3. #4·#8 — 공유 의미 명확화: 모바일은 지원 시 시스템 공유창, PC와 미지원은 주소 복사로 동작을 구분하고 취소·거부 상태를 정직하게 처리한다. 근거:E3, src/components/share-button.tsx:12–13.
4. #2·#8 — 다음 학습 연결: 수동 읽음 체크 뒤 다음 이야기 제목과 바로가기를 가까이 제시하고180–220ms의 짧은 등장으로 변화를 알린다. 근거:E3·E4, src/components/lesson-progress.tsx:9, src/app/academy/[id]/page.tsx:18.
5. #1·#9 — 학습 제목 이어짐: Academy 목록의 편 번호·제목과 상세 헤더를180–240ms 전환으로 이어주는 후보를 소수 경로에 검증한다. 근거:E5, src/components/academy-library.tsx:67, src/app/academy/[id]/page.tsx:18.

Evidence made explicit:
-390×844 홈:CTA y399–451, 검색y477–533, Academy카드y643–1072여서 제목·읽기 단서가 첫 화면 아래. Academy이미지202px, 필터y1046, 첫 행y1230. 이미 첫 화면에 첫 이야기·목록 바로가기가 있으므로 다시 추가하지 않는다.
-가이드 목차는 static이다. Enter로 절에 포커스가 가고 헤더74px 아래y130에 보여 정상 작동한다. 현재 절 표시·문단 복귀가 추가 후보다. Academy의 이어 읽기는 ID만 저장한다.
-공유 버튼은 지금 copy(location.href)이며 navigator.share를 호출하지 않는다. 지원 감지·사용자 활성화·취소·복사 fallback을 설계한다.
-기존 진행/선택 피드백180ms, 여정선1200ms/모바일600ms,1.5초 뒤 반복 모션0. 이를 중복 구현하지 않는다.
-설치된 Next가이드 node_modules/next/dist/docs/01-app/02-guides/view-transitions.md는 React19.3 ViewTransition을 안내한다. Safari·목록 복귀·포커스·미지원 즉시 전환과 모션 감소를 먼저 검증한다. 스켈레톤·블러·전체 페이지 전환을 일괄 추가하지 않는다.

Out of scope:브랜드 재디자인·인물 생성/보정·공식 로고 변경·전체 정보 구조 교체·실제 인증/결제/지갑/스테이킹·영상URL 추정·호스팅/도메인/서비스 설정 변경. 모바일 입력14px의 실기기 확대 검사는 별도 확인 항목이며 결함으로 단정하지 않는다.

Deliverables for the plan:
-각 개선의 대상 파일·정확한 변경·검증 기준과 적용 순서.
-읽기 위치는 저장 범위·버전·기존 저장 키와의 관계·실패 복구부터 결정.
-모션 시간과 reduced-motion 규칙을 한 곳에 정리.
-모바일 시작 버튼·검색 순서, 키보드 포커스, 목록 필터/스크롤 복귀, 취소 시 허위 성공 없음, 읽음 체크의 정직성 회귀 목록.
-1–3을 우선 범위로 제시하고4–5는 후속 범위로 명시. 구현은 사용자 선택을 확인한 후 진행.

Anti-patterns:불필요한 새 추상화·기존 좋은 영역의 재스타일·전체 재설계로 확장·원본 사진/사업 조건 변경·기존 기능 중복·상시 모션·글을 가리거나 버튼 활성화를 늦추는 효과.
```

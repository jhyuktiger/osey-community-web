# Academy 목록 접근·복귀·홈 최근 학습 개선

2026-10-15, 기준 `7ef58ea`, 개발 브랜치 `feat/odyssey-osey-community-mvp`. 사용자가 승인한 추가 점검 추천1~3번을 구현했다. 메뉴 이름·M 용어·학습 행 통합 등4~5번은 이번 범위에 넣지 않았다.

## 제공하는 동작

| 영역 | 구현 |
|---|---|
| Academy 첫 화면 | 기존 시작/이어서 읽기 버튼 아래에44px ‘학습 목록 보기’ 링크를 추가. 네이티브 앵커로 이동하며, JavaScript가 있으면 목록 제목에 키보드 포커스가 도달한다. 상단 고정 헤더에 제목이 가려지지 않도록 여백 적용 |
| Academy 상단 여백 | 모든 상태에 적용하던142px 최소 높이를 없애고, 시작·이어 읽기·다음 편·전체 읽음·저장 제한 상태의 실제 내용에 맞춰 배치. 승인 브랜드 이미지·본문·기존 주 CTA 유지 |
| Academy 목록 복귀 | 검색어와 주제를 URL에 보존. 기존 제목/내용 읽기 링크 두 곳 모두 해당 조건을 상세로 전달. 상단 목록 복귀에서 동일한 필터와 읽던 행의 화면 위치를 복원 |
| 홈 최근 학습 | 유효한 기존 방문 기록이 있을 때만 ‘최근 학습 열기 · 편 번호’와 제목 표시. 수동 읽음 여부와 관계없이 실제 마지막 방문 편으로 이동. 시작 버튼·검색·여정선 뒤에 배치 |

390px 첫 방문 기준 상단 행동 영역 높이는142→100px, 첫 학습 제목 위치는 약1324→1282px로42px 앞당겨졌다. 목록 바로가기로 소개·이미지를 지나 목록으로 직접 이동할 수도 있다. 이는 UI 위치 측정이며 이용자의 과제 시간이나 전환율 측정은 아니다.

첫 방문의 SSR/클라이언트 초기 배치는 일치한다. 기록이 있으면 개인화된 학습 행동을 표시한다. 기존 OSEY 흰 셔츠 사진 카드의 이미지·제목·`/academy/01` 목적지, 검색·메뉴·노드 비교·가이드 복귀·진행 저장은 보존했다.

## 주소·저장소·접근성

- 검색어는160자 이내, 주제는 공개된 세 주제만 허용한다. 반환 주소는 정확한 내부 `/academy`만 허용하며 외부 주소·변형 경로·미지원 키는 제거한다.
- 위치 저장은 `odyssey-osey-academy-list-position-v1`의 공개 편ID·정규화 목록 주소·제한된 스크롤/행 좌표뿐이다. sessionStorage가 막히면 같은 탭 메모리를 사용한다.
- 해당 상세에서 일치하는 목록으로 명시적으로 돌아왔을 때만 한 번 위치를 복원한다. 직접 진입·다른 글·외부 반환 주소는 임의의 스크롤을 적용하지 않는다. 브라우저 뒤/앞·새로고침과 해시·history state를 보존한다.
- 검색 조건 복원 후2개의 프레임을 기다려 행 위치를 맞추며 검색 입력에 포커스를 강제로 옮기지 않는다. 검색 초기화는 입력으로 포커스를 복구한다.
- 같은 편을 통합 검색으로 다시 열어 `from`이 사라지는 경우도 현재 URL과 복귀 링크가 함께 갱신된다. 작은 `Suspense` 안에서 검색 매개변수를 읽어 상세 정적 생성은 유지한다.
- JavaScript가 없으면 기존 전체8편 목록과 첫 편/기본 Academy 복귀 링크·네이티브 목록 앵커가 제공된다. URL 필터와 저장 상태 반영은 클라이언트 기능이다.
- 홈은 기존 `odyssey-osey-academy-resume-v1` 기록을 재사용한다. 새 계정 기록을 만들지 않으며 유효 기록 없음·JavaScript 없음에서는 최근 학습 링크를 표시하지 않는다. ‘최근 학습’은 방문한 편을 여는 동작으로, 글 안의 위치 복원을 뜻하지 않는다.

## 변경 파일

- `src/app/academy/page.tsx`, `page.module.css`, `src/components/academy-resume.tsx`, `academy-resume.module.css`: 목록 바로가기와 자연스러운 높이, 범위를 제한한 포커스·헤더 여백.
- `src/components/academy-library.tsx`, `src/app/academy/[id]/page.tsx`: 조건 URL·행 식별자·복귀 링크 통합.
- `src/lib/academy-return.ts`, `src/components/academy-result-link.tsx`, `academy-return-link.tsx`, `academy-list-restore.tsx`: 안전한 반환 주소와 한 번의 위치 복원.
- `src/app/page.tsx`, `src/components/home-recent-learning.tsx`, `home-recent-learning.module.css`: 기존 홈 구성 뒤에 작은 최근 학습 링크.
- `tests/academy-return.test.ts`, `scripts/verify-academy-entry.mjs`, `verify-academy-return.mjs`, `verify-home-recent-learning.mjs`: 단위·실제 브라우저 검증.
- `scripts/verify-academy-resume.mjs`: 기존 저장/이어 읽기 검증이 복귀 쿼리와 무관하게 같은 편을 확인하도록 안정적인 행 선택자·도착 경로 검사로 보완.
- `scripts/verify-home-search.mjs`: 직전 대제목 문장부호 정리로 변경된 서버 검색 빈 결과 제목과 기존 검증 문구를 일치시킴. 모달의 본문 마침표 검사는 그대로 유지.
- `package.json`, `README.md`, 이 문서: 실행 명령과 결과 기록.
- `DESIGN-IS-2026-10-15/follow-up-7ef58ea/`: 이번 승인에 앞서 작성한 추가 점검 근거와 화면. 해당 수치는 개선 전 기준이다.

## 실행과 검증

```sh
npm run typecheck
npm test
npm run build
npm start
# 위 서버 실행 상태에서
npm run test:academy-flow
```

관련 기존 회귀 검사는 `verify-home-search.mjs`, `verify-academy-resume.mjs`, `npm run test:enhancements`, `npm run test:e2e`로 실행했다. 과거 스크린샷을 덮어쓰지 않도록 회귀 출력은 `test-results/academy-flow/regression/`으로 분리했다.

| 검증 | 결과 |
|---|---|
| 타입 검사·최종 빌드 | 통과, 정적 생성40개 및 Academy 상세SSG 유지 |
| 전체 단위 테스트 |56/56 통과, 새 반환 주소/ID/좌표 검증5개 포함|
| Academy 진입·여백·앵커 |5/5 그룹 통과|
| Academy 필터·복귀·경계 경로 |7/7 그룹 통과|
| 홈 최근 학습·기록·반응형 |8/8 그룹 통과|
| 기존 홈 검색 |10/10 그룹 통과|
| 기존 Academy 이어 읽기 |12/12 그룹 통과, 복귀 링크 수정 후 최종 빌드에서 재실행|
| 기존 통합 검색·읽음·선택 모션 |7/7 그룹 통과|
| 기존 전체 주요 화면·메뉴·모바일 |10/10 그룹 통과|
| 기존 공개 HTTPS 미리보기 |Academy 목록 이동·2편→상세→동일2편·홈 최근08편의3개 경로 통과|
| 변경 공백·승인 자산/데이터 유지 |통과|

새 브라우저20개와 관련 기존39개, 합계59개 시나리오 그룹을 확인했다. 공개 주소의 별도3개 경로는 여기에 합산하지 않았다. 새 진입·홈의320/390/1440px × 라이트/다크 총12개 Axe 검사에서 위반0건, 새 기능 런타임 오류0건이었다.

독립 리뷰에서 발견한 같은 편의 검색 매개변수 변경 시 복귀 링크가 남는 오류는 실제 통합 검색 경로로 먼저 재현한 후 수정했고, 추가 회귀 검사와 재리뷰를 통과했다. 최초 테마 전환 대비 실패는 전환 중 색상을 검사하던 테스트 대기를 보완해 해결했다. 기존 제품 색상은 변경하지 않았다. 해시만 이동할 때 응답이 없는 정상 브라우저 동작도 검증 도우미에 반영했다.

원래 실패/진단 기록은 Git 제외 `test-results/academy-flow/`에 보존했다. 커밋되는 `screenshots/*/results.json`은 최종 통과 기록이다. 기존 Node 실험 API 경고 외에 타입·빌드 오류는 없었다.

## 화면 보기

- Academy: [첫 방문](../screenshots/academy-entry/academy-first-390.png), [목록 이동 후](../screenshots/academy-entry/academy-list-jump-390.png), [모바일 라이트](../screenshots/academy-entry/academy-390-light.png), [다크](../screenshots/academy-entry/academy-390-dark.png), [데스크톱](../screenshots/academy-entry/academy-1440-light.png).
- 목록 복귀: [390px](../screenshots/academy-return/academy-return-390-restored.png), [1440px](../screenshots/academy-return/academy-return-1440-restored.png).
- 홈 최근 학습: [390px](../screenshots/home-recent-learning/home-recent-light-390.png), [320px](../screenshots/home-recent-learning/home-recent-light-320.png), [다크](../screenshots/home-recent-learning/home-recent-dark-390.png), [데스크톱](../screenshots/home-recent-learning/home-recent-light-1440.png).

Chrome 기반 화면 크기·키보드 검증이며 실제 iPhone/Safari/VoiceOver 검증으로 표현하지 않는다. 공개 주소는 기존 `https://worlds-whose-dash-amy.trycloudflare.com`이다. 도메인 구매나 영구 배포는 수행하지 않았다.

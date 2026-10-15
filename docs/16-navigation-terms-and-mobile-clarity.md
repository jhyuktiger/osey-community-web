# 메뉴·용어·모바일 가독성·Academy 조작 개선

2026-10-15, 기준 `90f2f89`, 개발 브랜치 `feat/odyssey-osey-community-mvp`. 사용자가 승인한 다음 추천1~2번을 구현했다. 상시 배포·도메인 구매/연결은 이번 범위에 포함하지 않는다.

## 바뀐 경험

| 항목 | 이전 | 개선 |
|---|---|---|
| 지원 메뉴 | 커뮤니티·지원 | 도움말·자료: 기존 FAQ·문의 준비·원문 자료로 그대로 이동 |
| 계정 화면 진입 | 마이 대시보드 | 대시보드 미리보기, DEMO 유지 |
| 모바일 현재 위치 | 목록 경로 완전 일치만 표시 | Academy·자료실 상세에도 상위 메뉴 표시, 대시보드/가이드 추가 메뉴도 표시 |
| 스테이킹 설명 순서 | 배수 선택 후 M의 정의 | 선택 앞에 간단한 M 설명을 표시하고 선택 영역의 접근성 설명으로 연결 |
| Academy04 용어 | 유동형/다른 화면의 자유형 혼재 | 공개 화면을 자유형으로 통일 |
| 학습 행 | 제목·내용 읽기2링크/8편16개 | 행 전체1링크/8편8개, 번호·내용 읽기 영역도 같은 링크 |
| 완료 상태 동작 | 학습 내용 읽음 | 읽음 표시 취소, 기존 수동 체크와 취소 동작 유지 |
| 모바일 안내 글자 | 기능성 메타 약10.72~12px | 대상별13~14px, 본문·대제목·브랜드 글자/데스크톱 유지 |

메뉴의 경로 구간을 정확히 판별해 `/academy/04`는 Academy, `/guides/node-basics`는 전체 가이드를 가리키며 비슷한 문자열 접두어는 잘못 활성화하지 않는다. 메뉴 닫기·Escape·같은 페이지 이동·화면 크기 변경의 포커스 복원은 유지했다. 통합 검색의 지원 페이지 제목도 바꾸고 기존 ‘커뮤니티·지원’ 검색어는 별칭으로 보존했다.

M 설명은 ‘M은 발표자료에서 조정 가능한 기준 비율입니다. 아래 숫자는 M에 적용하는 배수입니다’라는 일반 안내다. 기존 상세 설명·0.15%~0.25% 범위·1.0/1.3/1.6/2.0/2.5 배수·기간·예치/수익 미보장·출금 조건 문구는 바꾸지 않았다. ‘자유형’을 자유 출금 보장으로 표현하지 않는다.

행 링크는 실제 제목으로 접근성 이름을 지정하고 중첩 링크 없이 네이티브 링크 하나로 제공한다. 기존 `data-lesson-id`, 반환 주소/행 위치 저장, 검색·주제·읽음 배지와 원래3열/모바일2열 구성을 보존했다. 단지 읽음으로 표시하거나 방문했다고 시청·수료 인증을 만들지 않는다.

모바일760px 이하에서 학습 체크 설명·읽음 배지·영상 준비 상태·FAQ 분류·PDF 종류/출처·홈 영상 상태는13px, 문의 복사 안내·지원 자료 설명은14px로 조정했다. ‘내용 읽기’ 시각 표시는 기존14px를 유지한다. 장식용 영문 라벨·글로벌 기본 글자·제목·데스크톱 글자와 승인 사진은 유지한다.

## 변경 파일

- `src/components/header.tsx`, `src/lib/global-search.ts`: 메뉴/검색 표시명과 현재 위치. 기존 활성 스타일 재사용.
- `src/components/academy-library.tsx`, `academy-result-link.tsx`, `academy-rows.module.css`, `lesson-progress.tsx`: 한 행 한 링크·제목 기반 이름·반응형 배치·읽음 취소 문구.
- `src/components/staking-panel.tsx`, `staking-panel.module.css`: 선택 전에 M 설명.
- `src/components/mobile-readability.css`, `src/app/layout.tsx`: 범위를 제한한 모바일 기능성 메타 스타일.
- `src/data/academy.ts`:04편의 ‘유동형’ 두 곳만 ‘자유형’으로 교체. 다른 콘텐츠나 수치를 바꾸지 않았음을 원문 비교로 확인.
- 새 `verify-navigation-clarity.mjs`, `verify-academy-row-clarity.mjs`, `verify-terms-readability.mjs`: 실제 브라우저 검증.
- 기존 `verify-browser.mjs`, `verify-enhancements.mjs`, `verify-reading-progress.mjs`, `verify-academy-resume.mjs`, `verify-academy-return.mjs`: 기존 행동 검증을 새 단일 행 링크·취소 표시명에 맞춤. 기능 검증은 유지.
- `package.json`, `README.md`, 이 문서: 실행 명령과 화면 기록.

## 실행

```sh
npm run typecheck
npm test
npm run build
npm start
# 서버 실행 후
npm run test:clarity
```

회귀 검사에는 `test:academy-flow`, `test:learning`, `test:enhancements`, `test:review`, `test:e2e`를 실행했다. 기존 화면 기록을 보존하도록 출력은 `test-results/clarity-pass/regression/`에 분리했다.

## 검증 결과

| 검사 | 결과 |
|---|---|
| 최종 타입 검사·빌드 | 통과, 정적 생성40개·상세SSG 유지 |
| 전체 단위 테스트 |56/56 통과|
| 새 메뉴 표시·경로·키보드 |9/9 그룹 통과|
| 새 Academy 행·취소·no-JS |5/5 그룹 통과|
| 새 용어·모바일 글자·대비·복사 |6/6 그룹 통과|
| 기존 Academy 진입·복귀·최근 학습 |20/20 그룹 통과|
| 기존 홈 검색·Academy 이어 읽기 |22/22 그룹 통과|
| 기존 통합 검색·진행·선택 모션 |7/7 그룹 통과|
| 기존 읽음 저장·모바일 메뉴·홈 여정 |16/16 그룹 통과|
| 기존 전체 주요 화면·노드·스테이킹·FAQ |10/10 그룹 통과|
| 기존 공개 HTTPS 미리보기 |메뉴·행 클릭/읽음 취소·M 설명 순서·지원 자료 글자4개 경로 통과|
| 승인 자산·원문/JSON·숫자 보존 |통과, Academy 파일은 허용된 용어2곳 교체만 존재|
| 독립 리뷰 |범위·구현·마지막 CSS 보완까지 미해결 지적 없음|

새 브라우저20개와 관련 기존75개, 합계95개 시나리오 그룹이다. 공개 주소4개 경로와 같은 그룹의 재실행은 합계에 더하지 않았다. 새 기능 런타임 오류0건. 메뉴 헤더 자동 접근성 검사와 대상 모바일 텍스트의320/390px 라이트·다크 대비 검사가 통과했다. 실제 iPhone·Safari·VoiceOver 검증으로 표현하지 않는다.

자료 스타일은 페이지별 CSS가 나중에 적용되어도 대상 글자 크기가 유지되도록 범위를 좁힌 선택자로 보완했다. 행 통합 이후 ‘내용 읽기’가 span으로 바뀐 경우에도 상태 글자용13px가 적용되지 않도록 제외해 기존14px를 유지했다. 마지막 CSS 보완 후 용어/가독성6개 그룹·공개 주소·Academy 화면 행렬을 다시 확인했다.

최초 메뉴 포커스 실패는 마우스로 연 뒤 프로그램 `.focus()`만 호출한 테스트가 원인이었다. 실제 Tab 경로에서 `:focus-visible`과3px 포커스 링을 확인하도록 검증을 바꿨고 제품 포커스 스타일은 유지했다. 실패/RED/진단 자료는 Git 제외 `test-results/clarity-pass/`에 보존했고, 커밋되는 `screenshots/*/results.json`에는 통과 결과만 둔다.

## 화면 기록

- 메뉴: [모바일 현재 위치·다크](../screenshots/navigation-clarity/mobile-academy-menu-dark.png), [도움말·자료](../screenshots/navigation-clarity/mobile-support-menu.png), [대시보드 미리보기](../screenshots/navigation-clarity/mobile-dashboard-menu.png), [데스크톱](../screenshots/navigation-clarity/desktop-academy-header.png).
- Academy: [320px](../screenshots/academy-row-clarity/academy-rows-320-light.png), [390px](../screenshots/academy-row-clarity/academy-rows-390-light.png), [다크](../screenshots/academy-row-clarity/academy-rows-390-dark.png), [1440px](../screenshots/academy-row-clarity/academy-rows-1440-light.png).
- M 설명: [320px 영역](../screenshots/terms-readability/staking-320.png), [390px 영역](../screenshots/terms-readability/staking-390.png), [데스크톱](../screenshots/terms-readability/staking-1440.png).
- 작은 안내 글자: [FAQ](../screenshots/terms-readability/faq-390-light.png), [자료 출처](../screenshots/terms-readability/sources-390-light.png), [다크 자료](../screenshots/terms-readability/sources-320-dark.png), [복사 성공](../screenshots/terms-readability/copy-success-320-dark.png), [복사 실패 안내](../screenshots/terms-readability/copy-fallback-320-dark.png).

자료 출처 화면은 기존 고정 헤더 아래에서 실제 보이는 뷰포트를 캡처했다. 화면 캡처를 위해 제품 스타일을 바꾸지 않았다. 공유 주소는 기존 `https://worlds-whose-dash-amy.trycloudflare.com`을 유지한다.

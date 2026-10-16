# 검토 근거

2026-10-16. 공개 홈·Academy·노드 기본 가이드. 소스 경로는 저장소 기준이며 실제 화면은 별도 새 브라우저 컨텍스트에서 관찰했다. 원문 자료·사업 조건을 다시 확정한 검토는 아니다.

## E1. 구조·이동

Chromium155,1440×1000·390×844, 메뉴·대화상자 닫힘, 저장 이력 없음. CSS로 숨겨지거나 disabled인 요소를 제외하고 전체 문서의 링크·버튼·입력·tabindex0을 세었다. 첫 화면 안 요소만 센 결과와 구분한다.

| 범위 | 관찰 | 근거 |
|---|---|---|
| 홈 본문 |25개: 링크23·입력1·버튼1 |`src/app/page.tsx:11–20`, `src/components/home-journey.tsx:7–15`, `src/components/home-search.tsx:6–11`|
| Academy 본문 |15개: 링크10·주제 버튼4·입력1 |`src/components/academy-resume.tsx:19–29`, `src/components/academy-library.tsx:65–68`|
| 노드 가이드 |12개: 링크9·버튼3, 별도로 표 스크롤 영역1 |`src/app/guides/[id]/page.tsx:29–40`, `src/data/guides.json:312–388`|
| 공통 |헤더 데스크톱10·모바일4, 푸터 링크5 |`src/components/header.tsx:9,69–74`, `src/components/footer.tsx:5`|
| 같은 홈 목적지 반복 |about4·start4·academy3·academy/01 두 곳·support두 곳 |`src/app/page.tsx:11–20`, `src/components/home-journey.tsx:12–14`|
| 가이드 반복 행동 |공유2·자료실 복귀2 |`src/app/guides/[id]/page.tsx:29–30,40`|

반복 횟수만으로 나쁜 중복이라고 판정하지 않는다. 문서 상하단의 같은 버튼은 긴 글에서 유용할 수 있다. 컴포넌트 내부 JSX 태그 중첩은 가이드9·홈8·AcademyLibrary8·Academy페이지5·Header5단계였다. Babel AST에서 JSXElement/JSXSelfClosingElement만 세고 Fragment와 import한 자식의 내부는 펼치지 않았다. 이는 DOM 전체 깊이나 React 성능 점수가 아니다. 근거: 가이드 템플릿28·30·37행의 표 경로, 홈10·20행, AcademyLibrary55·67행, Academy페이지9행, Header69·72행.

unused 컴파일러 검사에서 src 진단0, 생성된 `.next/dev/types`의 unused import진단2를 관찰했다. dead prop·도달 불가능 분기까지0개라는 뜻은 아니다.

## E2. 실제 모바일·데스크톱 화면

12개 화면:390×844/1440×900 × 밝은/어두운 테마 × 세 경로. 자세한 측정·한계는 [시각 근거](visual-evidence.md), [원시 값](visual-metrics.json)에 있다.

- **모바일 홈:** 시작 버튼y399–451, 검색y477–533. Academy카드는y643에서 시작해1072까지 내려가며 제목·읽기 단서는 첫844px 아래에 놓인다. CTA·검색 순서는 이미 올바르다. 근거: `screenshots/share-osey-390-light.png`, `src/app/globals.css:4,9–10`.
- **모바일 Academy:** 로고 영역y555–757, 학습 영역 시작y814, 필터·검색y1046, 첫 학습 행y1230. 첫 화면에 `첫 번째 이야기 읽기`와 `학습 목록 보기`는 이미 있다. 근거: `screenshots/academy-390-light.png`, `src/app/academy/page.tsx:8–9`, `src/components/academy-library.tsx:55–68`.
- **읽기:** 본문17px/33.15px, 데스크톱 폭768px. 목차는 static이며 현재 절 표시가 없다. Enter로 선택한 절에 포커스가 이동하고 헤더74px 아래y130에 표시되는 동작은 정상이다. 근거: `src/components/guide-reading.css:1–18,28–40`, `src/app/guides/[id]/page.tsx:32–37`, `screenshots/guide-anchor-390.png`.
- **스타일:** 컴포넌트 간격은4·5·12·14·15·16·17·18·20·22·23·24·25·26·27·28·29·30·32·35·36·42·43·44·48·58·62·67·74·82px 등이다. 이는 관찰된 값이며 공식 토큰 척도가 아니다. 계산된 글자 크기9–75px에는 반응형 보간·작은 메타정보가 포함된다. 두 테마 합계 CSS 적용/참조 색23종, 핵심 팔레트는 테마별8개다. 근거: `src/app/globals.css:1–2`, `visual-metrics.json`.
- **대비:** 검사한 단색 CSS 배경·일반 글자의 최솟값5.12:1, 홈 밝은 테마 `YOUR GUIDE, OSEY`(#1755e8/#efede5). 이미지 위 글자·placeholder·hover·반투명 전경은 별도 검증하지 않았다. 전체 접근성 인증으로 표현하지 않는다.
- **입력:** 모바일 홈 검색 글자14px. 실제 iPhone 키보드와 자동 확대는 미확인이다. 폰트 변경 후보와 실기기 검사 항목으로 구분한다. 근거: `src/app/globals.css:9`.

## E3. 문구·정직성

주요 사용자 문구의 근거:

| 묶음 | 소스 |
|---|---|
|홈 제목·CTA·대표 카드·빠른 경로·생태계·8편·시작 순서|`src/app/page.tsx:11–20`|
|검색 문구·학습 순서·최근 학습|`src/components/home-search.tsx:5–11`, `home-journey.tsx:4–21`, `home-recent-learning.tsx:8–16`|
|Academy 소개·영상 공개 상태|`src/app/academy/page.tsx:7–9`|
|처음/이어/다음/완료 CTA|`src/components/academy-resume.tsx:16–30`|
|8편·주제·진행·목록·검색·빈 상태|`src/components/academy-library.tsx:55–69`, `src/data/academy.ts:4–12`|
|학습 본문·이전/다음·미공개 영상 안내|`src/app/academy/[id]/page.tsx:18`, `src/components/video-player.tsx:5–9`|
|읽음·저장 실패·복사 상태|`src/components/lesson-progress.tsx:6–9`, `guide-bookmark.tsx:17–33`, `share-button.tsx:7–13`|
|가이드 문구·가격표·권익·잔량/단위 주의·출처|`src/app/guides/[id]/page.tsx:28–40`, `src/data/guides.json:312–388`|

확인한 세 가지 표현 차이:

1. `페이지 공유`는 `copy(location.href)`이며 네이티브 공유창은 없다. 표시와 동작: `src/components/share-button.tsx:12–13`, 실제 클립보드 호출: `src/components/use-copy-feedback.ts:6–10`. 주소 복사라고 부르거나, 지원되는 모바일에서 시스템 공유를 실제 제공하는 후보가 있다.
2. `이어서 읽기`는 마지막 학습 ID의 페이지를 연다. 문단·절 단위 위치는 저장하지 않는다. `src/components/academy-resume.tsx:16–25`, `src/components/use-academy-resume.ts:56–68`, `src/components/lesson-visit.tsx:6–8`. 기존 이어 읽기를 없다고 말하지 않는다.
3. 저장 실패 문구의 `현재 화면에서만`과 실제 같은 탭 내 메모리 유지 범위가 다르다. `src/components/academy-library.tsx:61`, `lesson-progress.tsx:9`, 실제 `use-reading-progress.ts:54–61,84–93`. `이 탭에서만`으로 맞추는 후보가 있다.

`플래그십 프로토콜`, `컴퓨팅 파워 권익`은 처음 접하는 이용자에게 풀어 쓸 후보이며 기술·계약 의미를 새로 확정하지 않는다. `한정 발행 수량` 표에는 현재 잔량이 아니라는 문구가 뒤 절에 이미 있다. 표 가까이 옮겨 읽기 순서를 개선할 수 있다(`guides.json:340–388`).

과장 수익·실시간 잔량·강제 구매·허위 수료 인증은 scoped sources에서 발견하지 못했다. 공개 영상 주소는 null이며 구성안·영상 준비 중·기기 내 읽음 체크임을 알린다(`src/data/academy.ts:1–12`, `src/components/video-player.tsx:8`, `lesson-progress.tsx:9`). 실제 거래·지갑·계정 미연결도 명시한다(`src/app/dashboard/page.tsx:7–10`, `src/data/content.ts:11`). 이 정직한 구분은 유지 대상이다.

## E4. 상태·실행 비용

빈 결과·로딩·오류·성공·포커스·disabled의 각 구현을 확인했다. 클립보드의 대기/실패/성공은 별도 브라우저 안에서 제어한 API 모의 상태이고 실제 시스템 클립보드를 수정하지 않았다. 일반 네트워크 전체 실패 UI 검증과 구분한다. 근거: [상태 원시 값](visual-states.json), `share-button.tsx:11–13`, `academy-library.tsx:68`, `guide-reading.css:28`.

성능은1440×1000의 새 Chrome 컨텍스트, DOMContentLoaded+1500ms 단일 표본이다. [전체 원시 값](weight-metrics.json), [측정 스크립트](weight-probe.mjs).

| 경로·기본 모션 |전송 압축JS body|브라우저 JS transfer|압축 해제JS|요청(명시 prefetch 포함)|
|---|---:|---:|---:|---:|
|홈|168,832B|171,532B|551,059B|37(15)|
|Academy|185,901B|189,801B|595,425B|40(16)|
|가이드|186,780B|190,080B|603,783B|39(16)|

모션 감소 표본은 완료된 prefetch 차이로 압축JS190,253–219,287B였다. 모션 감소 때문에 번들이 증가했다는 인과는 확인하지 않았다. inline JS·미완료 요청은 이 합계에 포함하지 않는다. TTI는 측정하지 않았다.1.5초 후 시험한 테마 전환 성공 시점2,404–3,191ms는 보수적인 관찰 상한일 뿐이다.

여섯 표본 모두 측정 경계에서 실행 중 모션0, 열린 modal0·alert0, 헤더DEMO배지1. 기본 홈 여정선은 데스크톱1200ms·모바일600ms 후 끝난다. 선택 배경·읽음 피드백은180ms이고 모션 감소 처리가 있다. 근거: `home-journey.module.css:1–3,20,42,68–79,119–138`, `academy-progress.css:7–12,19–21`, `selection-highlight.css:2–7`, `globals.css:12`.

## E5. 추천 모션의 근거·한계

현재 Next16.4/React19.3 설치 가이드 `node_modules/next/dist/docs/01-app/02-guides/view-transitions.md:45–63`와 [공식 가이드](https://nextjs.org/docs/app/guides/view-transitions)를 확인했다. 번호·제목 같은 요소를 목록과 상세에 이어 보이게 하는 전환을 현재 스택에서 검토할 수 있다. 실제로 구현·검증한 상태는 아니며 Safari·뒤로 가기·목록 복귀·키보드 포커스·지원하지 않는 브라우저의 즉시 전환을 별도 검사해야 한다.

새 모션의 기본 제안은180–240ms, 상호작용 때1회, 기존 글·버튼을 지연시키지 않는 방식이다. 기존 여정선을 중복 구현하지 않는다. [W3C 모션 감소 안내](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)에 따라 이용자 설정을 반영한다.

실제 iPhone 키보드·VoiceOver·동적 글자 크기·일반 사용자 이해도 실험·느린 네트워크·지속 에너지는 미검증이다. 소스 unused 진단은 공식 전체 타입 검사나 운영 장애로 취급하지 않는다.

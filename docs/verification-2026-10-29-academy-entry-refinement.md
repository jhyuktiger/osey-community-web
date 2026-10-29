# Academy 진입 개선 검증 기록

2026년 10월 29일 기준, 승인된 Academy 진입·입문 단계·검색 힌트 개선을 검증했다. 기준 커밋은 `4595134ee65a76816cbd9b2e59282a13e984b8ab`이다. 최종 빌드·대비 검사와 최신 통합 acceptance가 통과했다. **Chromium과 WebKit은 각각 66/66을 통과했다. 배포 상태는 pending이다.** 앞선 Back 해시 실패는 기준 커밋에서도 재현된 검사 가정을 바로잡은 뒤 재검증했으며, 원본 실패 기록은 보존했다.

범위는 [설계](superpowers/specs/2026-10-29-academy-entry-refinement-design.md)와 [실행 계획](superpowers/plans/2026-10-29-academy-entry-refinement.md)을 따른다. 아래 증거 경로는 저장소 루트 기준이며, 원본 로그·JSON·이미지는 `test-results/academy-entry-refinement/`에 보관한다.

## 변경 범위

1. Academy에서 학습 가이드 8편을 공개 영상 9편보다 먼저 배치했다. 글과 영상을 고르는 두 선택지는 기존 목록 제목으로 이동하는 네이티브 앵커이며, 두 목록을 계속 표시한다. 선택 영역은 44px 이상을 유지하고 7개 언어를 지원한다. 좁은 화면의 스페인어 단어 분리를 줄이도록 선택지 여백을 조정했다.
2. 유효한 `learning=overview` 문맥에서 01 → 02 → 05의 진행 표시를 상단·본문·다음 행동에 같은 입문 1/3·2/3·3/3으로 표시했다. 기존 가이드 ID와 전체 8편 표시는 보조 정보로 남기고 영상 EP는 구분한다. 잘못된 문맥, 다른 주제·언어, 정적 렌더링 대기 상태에는 기존 표시를 유지한다.
3. 검색 입력의 힌트에 기존 테마 색상 `var(--muted)`와 `opacity: 1`을 적용했다. 입력값·크기·disabled·포커스 규칙은 변경하지 않았다.

추가 네이티브 검사에서 검색 필터 적용 후 직접 해시 진입 위치가 어긋나는 문제가 확인되어, 초기 SSR 화면에 필터가 적용된 뒤 두 기존 목록 제목의 위치를 보정했다. 명시적 행 복귀를 우선하고 SPA 이동·브라우저 이력 복귀를 방해하지 않도록 적용 조건을 제한했다. 최종 acceptance는 이 제품 소스를 그대로 사용했다. Back 해시 진단 후의 변경은 검사 조건에 한정하며 제품 소스는 추가로 바꾸지 않았다.

원본 사진과 브랜드, 목록·회차 ID, 콘텐츠·메타데이터·SEO·Worker, 기존 검색·읽음·저장·최근 학습 기능을 보존하는 범위다. 새 모드 파라미터, 목록 숨김 또는 새 저장소는 추가하지 않는다.

## 확정된 검사 결과

| 검사 | 실제 결과 | 근거 |
| --- | --- | --- |
| 최종 릴리스 빌드 | 단위 검사 461/461, 타입 검사, 1712개 문자열 × 6개 번역 언어, 공개 파일 1899개 통과 | `release-build-verified.log` |
| 검색 힌트 대비 Chromium | 80/80 통과, 오류 0 | `task3/green-chromium/results.json` |
| 검색 힌트 대비 WebKit | 80/80 통과, 오류 0 | `task3/green-webkit/results.json` |
| 영상·읽기 회귀 | 총 12/12 통과, 오류·API·변경 요청 0 | `video-reading-regression/results.json`, `video-reading-regression/report.md` |
| 초기 최종 코드 검토의 독립 검사 | 컴포넌트·학습 문맥 15/15, 두 스크립트 문법 검사, diff 검사 통과 | `final-review.md` |
| 시각 검사의 자동 항목 | Chromium 10/10, WebKit 10/10; 별도 육안 검토에서 스페인어 좁은 선택지 문제 발견 | `visual-final/review.md`, `visual-final/chromium/results.json`, `visual-final/webkit/results.json` |

대비 검사는 홈·자료실·FAQ·Academy·통합 검색창을 대상으로 7개 언어, 라이트·다크를 측정했다. 기본 표본은 390px이고 한국어에는 1440px도 포함한다. 두 엔진에서 측정된 최소 대비는 **6.2251:1**로 기준 4.5:1을 넘었다. 원래 다크 화면의 5개 실패는 **3.3161:1**이었으며 `task3/baseline-red-chromium/results.json`에 보존했다.

영상·읽기 회귀의 실제 완료 건수는 **12개**다. 엔진별 5개 시나리오와 공통 요청 정책·안전 검사 2개로 구성된다. 9단계 영상 연결, 푸터 회차·같은 페이지 이력, 입문 플레이어와 주제별 읽기, 필터된 목록에서 영상 연결 후 복귀, 읽음·가이드 저장·학습 수·검색을 포함한다. 중간 작업 기록의 14개와 달리 최종 JSON과 보고서는 12개를 기록하므로 이 문서는 12/12를 사용한다.

## 최종 66개 통합 acceptance

`accepted-chromium/results.json`과 `accepted-webkit/results.json`의 완료된 `summary`를 확인했다. 검사는 7개 언어의 허브·입문 화면, 320/390/768/1440px 표본, JS·no-JS, 직접 해시, 검색 필터·복귀, 잘못된 문맥, 키보드, 이력 변경, 네이티브 모션 identity를 포함한다.

| 엔진 | 통과 | 실패 | 런타임·HTTP 오류 | 전송 오류 |
| --- | --- | --- | --- | --- |
| Chromium | 66/66 | 0 | 0 | 0 |
| WebKit | 66/66 | 0 | 0 | 0 |

Back 해시 사례는 같은 검색어·주제 필터와 원래 항목의 제목 `h3` 전체 가시성을 확인한다. 명시적 복귀와 일반 Back의 오프셋 검사는 기존 엄격한 조건을 유지한다. 이 결과는 해시가 있는 브라우저 이력 복귀의 좌표를 새로 고정했다는 뜻이 아니다.

## 이전 66개 검사와 Back 해시 진단

이전 `verified-chromium/results.json`과 `verified-webkit/results.json`의 원본 결과는 다음과 같으며 삭제하거나 성공 결과로 덮어쓰지 않았다.

| 엔진 | 통과 | 실패 | 런타임·HTTP 오류 | 전송 오류 |
| --- | --- | --- | --- | --- |
| Chromium | 64/66 | 2 | 0 | 0 |
| WebKit | 65/66 | 1 | 0 | 0 |

실패는 다음 항목이다.

- Chromium `ko-390-reading-row-back-hash`: 행 위치가 636.546875px에서 809.640625px로 바뀌었다. 같은 검사에서 상단 소개 영역의 높이 증가는 79.09375px로 측정됐다.
- Chromium `ko-1440-reading-row-back-hash`: 행 위치가 602.375px에서 602.46875px로 바뀌었다. 상단 소개 영역의 높이 증가만큼 이동한다는 기대와 맞지 않았다.
- WebKit `ko-390-reading-row-back-hash`: 복귀한 읽기 행이 완전히 보이는지 검사하는 조건을 통과하지 못했다.

당시에도 두 엔진의 `ko-1440-native-motion-identity`와 키보드·잘못된 문맥 검사는 통과했다. Back 해시의 세 실패만 별도로 추적했다.

초기 가설은 라우트 캐시에서 다시 마운트될 때 초기 hydration 분기 값이 재사용되어 제품 코드가 Back 위치를 바꾼다는 것이었다. **이 가설은 추적 결과로 기각했다.** `trace-back.mjs`가 기록한 `back-hash-trace/results.json`에서 390px·1440px 모두 `curriculum-title`의 `scrollIntoView`는 초기 진입에 한 번만 실행됐다. Back의 `popstate` 뒤에는 제품 코드의 `scrollTo`나 `scrollIntoView` 호출이 없었다.

실제 기준 커밋으로 생성한 정적 출력에서도 `back-hash-baseline/results.json`은 Chromium 2건 실패, `back-hash-baseline-webkit/results.json`은 WebKit 1건 실패·1건 통과를 기록했다. 현재 출력과 같은 총 3건 실패/4건이며, 비교 가능한 행 좌표 차이는 1px 미만이었다. 따라서 새 소스 회귀로 판단하지 않았다. 화면 확인에서도 같은 항목의 제목 전체와 검색·주제 필터가 유지됐다.

Back 해시 사례에 적용한 네이티브 복귀 오프셋과 행 전체 가시성 기대가 기존 브라우저 동작보다 엄격했다. 이 사례만 원래 항목의 `h3` 전체 가시성과 필터 보존을 요구하도록 검사 조건을 수정했다. 명시적 복귀·일반 Back의 엄격한 오프셋 조건은 유지했으며, 제품 소스를 추가 수정하지 않고 두 엔진의 전체 66개를 다시 실행해 통과했다.

## 실패에서 수정 검증까지의 근거

| 항목 | RED 근거 | 후속 결과 |
| --- | --- | --- |
| 스페인어 320px 선택지 단어 분리 | `compact-choice-red/results.json` | 여백 조정 후 두 `accepted-*` 결과의 해당 검사 통과 |
| 필터된 목록의 직접 영상 해시 진입 | `integration-acceptance-webkit/results.json`: 한국어·스페인어에서 제목이 화면 위로 벗어남 | `direct-hash-fix/results.json` 2/2 및 두 `accepted-*` 직접 해시 검사 통과 |
| 해시가 있는 목록으로 Back 복귀 | `back-hash-red/results.json`, 두 `verified-*` 결과 | 기준 커밋 재현과 스크롤 추적으로 검사 가정 오류 확인. 제품 소스 추가 변경 없이 해당 검사 조건 수정 후 두 `accepted-*`의 390px·1440px 모두 통과 |

앞선 `final-chromium/results.json`과 `final-webkit/results.json`은 각각 64/64를 통과했지만, 이후 추가한 Back 해시 사례를 포함하지 않는다. 따라서 이를 최신 66개 결과 대신 사용하지 않는다.

검사 도구의 원인도 별도로 확인했다. `history.state.__NA`를 그대로 넘기면 설치된 Next 라우터가 외부 `pushState` 동기화를 건너뛰므로 `{}`를 사용하는 공개 API 호출로 수정했다. 키보드 해시는 URL 반영을 기다린 뒤 검사한다. 일반 Back의 정확한 좌표 일치 기대는 기준 커밋에서도 최근 학습 영역 높이 증가로 실패했으며, `back-baseline/results.json`에 보존했다. 일반 Back은 필터·같은 행 가시성·실제 영역 높이 변화에 따른 오프셋 오차 12px 미만을 확인하고, 명시적 복귀는 원래 행 오프셋 오차 12px 미만을 유지한다. Back 해시에만 적용한 별도의 조건 수정 근거는 위 기준 커밋 재현과 스크롤 추적이다.

## 한국어 검수와 검증 한계

신규 UI 문구는 짧은 공개 레이블이며 개인정보나 기밀을 포함하지 않는다. `human-proofreader` MCP 도구를 사용할 수 없어 readability·proofread·compare를 호출하지 않았고 외부 원고 전송도 하지 않았다. 수동으로 의미·맞춤법·숫자 보존만 확인했다. **한국어 MCP 미검수** 상태이며 별도 교정본은 없다. 자세한 기록은 `korean-final-copy-review.md`에 있다. 이 검증 문서도 MCP 검수 완료를 주장하지 않는다.

브라우저 검사는 로컬 정적 출력과 가상 viewport를 사용했다. 실물 iOS·Android 기기, 실제 외부 영상 재생·시청 완료, 초보자 사용성 조사, 모든 언어의 원어민 교정 결과는 아니다. 요청 정책은 같은 출처의 GET/HEAD만 허용하고 API·통계·외부 미디어·변경 요청을 차단했다. 영상 화면은 비활성 로컬 fixture이며 실제 플레이어 동작의 증거가 아니다.

기존 코드 검토와 시각 검토는 각 보고서가 기록한 시점의 범위에 한정한다. 최신 guard 추가분을 포함한 전체 코드 재검토를 이 문서 작성 과정에서 수행하지 않았다. 정확한 배포 SHA의 Cloudflare 성공과 공개 화면 확인은 **pending**이며, `release-build-verified.log`도 배포를 수행하지 않았다고 명시한다.

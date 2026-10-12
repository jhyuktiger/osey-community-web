# 홈 통합 검색·Academy 이어보기·출처 문구 보정

2026-10-12. 기존 `feat/odyssey-osey-community-mvp` 브랜치, 기준 커밋 `3e7a98d`에서 진행했다. 시작 시 작업 트리는 깨끗했다. 사용자 승인 범위는 홈 검색 통합, Academy 이어보기, 자료 출처 두 곳 정리다.

## 구현 결과

### 홈 검색

기존 홈 입력창과 버튼 구성을 유지하고, 상단과 같은 통합 검색창을 재사용한다. ‘오디세이의 출발점’을 검색하면 이전 가이드 전용 검색의 0건 대신 Academy 첫 편을 찾는다. 기존 53개 공개 항목(페이지 6·가이드 19·Academy 8·FAQ 20)을 동일한 검색 엔진으로 검색한다.

입력값을 검증한 취소 가능한 이벤트가 기존 검색창에 전달된다. 검색창이 실제로 열렸을 때만 폼의 기본 제출을 막으므로, JavaScript 또는 대화상자를 사용할 수 없는 경우 `/search?q=…` 서버 검색으로 이동한다. 중복 검색창이나 중복 ID는 만들지 않았다.

`/search`는 네 유형의 검색 결과, 초기 추천 페이지, 빈 결과·초기화, 공유·새로고침 가능한 URL을 제공한다. 입력을 160자로 제한하고 React 출력 이스케이프를 사용한다. 상단 검색의 단축키·방향키·Escape·초점 복귀와 FAQ 답변으로 이동하는 동작은 유지했다. 초기화 시 사용자가 편집 중이던 입력까지 지우도록 보완했다.

### Academy 이어보기

기존 Academy 시작 버튼을 상태에 맞는 안내로 교체했다. 기존 버튼 스타일·브랜드 이미지·학습 진행 표시·영상 준비 문구를 유지하고, 제목과 필요한 보조 링크만 추가했다.

| 상태 | 시작 안내 |
|---|---|
| 방문·읽음 기록 없음 | 첫 번째 이야기 읽기 |
| 최근 방문한 편이 아직 읽음 체크되지 않음 | 이어서 읽기 · 편 번호와 제목 |
| 최근 방문 편을 읽음 체크했거나 기존 읽음 기록만 있음 | 순서상 처음으로 읽지 않은 다음 이야기 |
| 이어 읽을 편과 순서상 다음 편이 다름 | ‘순서대로 읽기’ 보조 링크 |
| 8편을 모두 직접 읽음 체크 | ‘8편 읽음’, 지원으로 이동·첫 이야기 다시 읽기 |

새 저장 키 `odyssey-osey-academy-resume-v1`에는 마지막 방문 편의 정확한 ID `01`~`08`만 저장한다. 이름·계정·시간·금융 정보는 수집하지 않는다. 기존 `odyssey-osey-reading-progress-v1` 읽음 기록은 그대로 사용하고, 방문만으로 읽음 체크하지 않는다.

저장 공간 접근·쓰기 실패 시 현재 탭의 이어 읽기 위치를 유지하고 안내한다. 잘못된 ID는 무시한다. 다른 탭의 변경·초기화·지연 이벤트는 최신 저장값을 기준으로 반영한다. JavaScript 비활성 상태에서는 기존 첫 편 링크가 제공된다.

### 자료 출처 보정

기존 [외부 출처 감사](03-external-sources.md)의 확인 범위에 맞춰 두 가이드만 수정했다.

- `botchain-carypact`: BO Wallet 버전 이력에 단정했던 2026년을 제거하고 연도 미확정을 표시했다. 제공 기획서 기준 10/8과 공개 출처 감사 10/11을 구분했다.
- `reading-sources`: 참여 주소를 원본 `도메인.txt`에서 직접 확인한 것처럼 표현했던 표·본문·출처를 개발 기획서·화면 시안의 간접 인용으로 수정했다. 현재 공식 참여 주소라고 확정하지 않는다.

두 가이드의 개정일은 10/12로 갱신했다. 나머지 17개 가이드는 동일하며, 실제 비교에서 변경된 값은 승인한 두 항목의 문구·출처·개정일 8개 필드뿐이다. 새로운 외부 서비스 검증을 수행했다는 의미가 아니다.

검토 후 가이드 데이터 SHA256은 `100ce29f51bfd672c1ef865cff1ce2793ee8a896e775dad33b9fea5027298b49`다. 기존 Refero 검사에서 이 승인된 수정본의 해시를 사용한다. 승인 사진·원본 PDF 2개·FAQ·Academy 원본 해시 비교는 그대로 유지했다.

### 모바일 추가 보완

검증 중 320px 다크 화면에서 기존 헤더가 330px까지 넘치는 문제를 재현했다. 다크 로고 여백과 버튼 너비의 합이 원인이었다. 360px 이하에서만 헤더 간격 8px·로고 표시 너비 120px·다크 로고 좌우 여백 4px로 보완했다. 메뉴 버튼은 44px이며, 390px 이상 화면과 원본 로고 파일은 변경하지 않았다.

## 보존한 내용

홈의 오세이 정면 사진·contain·로고 fallback·카드 문구, 여정선의 1회 재생과 모션 감소 설정, 기존 노드·스테이킹 안내·비교·조건, 검색·필터·FAQ·복사·자료 미리보기·메뉴·라이트/다크 테마를 유지했다. 새 브랜드 이미지나 라이브러리를 추가하지 않았다.

실제 거래·회원 API·공식 영상·가입·문의 주소와 도메인 연결은 이번 변경에 포함하지 않았다. 기존 DEMO·미연결·영상 준비 상태를 유지했다.

## 검증 결과

로컬 프로덕션 빌드에서 검증했다. 추가 입력 초기화·좁은 다크 헤더 보완 후 신규 전체 검사를 최종 빌드에서 재실행했다.

| 검사 | 결과 |
|---|---|
| `npm test` | 29/29 통과 |
| `npm run typecheck` | 통과 |
| `npm run build` | 통과, 생성 작업 40개 완료. `/search`는 요청 시 서버 렌더링 |
| `npm run test:learning` | 통합 검색 10개·Academy 이어보기 12개 그룹 통과 |
| `npm run test:e2e` | 기존 주요 화면·기능 10개 그룹 통과 |
| `npm run test:enhancements` | 기존 통합 검색·읽음 기록·선택 효과 7개 그룹 통과 |
| `npm run test:refero` | 가이드·FAQ·복사·자료·승인 원본 8개 그룹 통과 |
| `npm run test:review` | 기존 읽음 동기화 4개·메뉴 6개·여정선 6개 그룹 통과 |
| 신규 화면·검색 | 320·390·1440px 라이트/다크 가로 넘침 0. 기존 768px 검사도 유지 |
| 자동 접근성 | 검색창·검색 페이지 12회, 이어보기 5회 검사 위반 0건. 기존 회귀 접근성 검사도 통과 |
| 런타임 오류 | 0건 |
| 독립 코드·출처 리뷰 | 추가 수정이 필요한 결함 없음 |

신규 실패 재현에는 홈 Academy 검색 누락, 대화상자 미사용 fallback 누락, 초기화 후 입력 잔존, 320px 다크 헤더 넘침, 이어보기 선택 정책·화면 부재를 포함했다. 저장·지연 이벤트 검사는 실제 격리된 두 탭에서 화면과 저장값을 함께 확인했다. 각 브라우저 컨텍스트의 학습 기록은 검사용이며 사용자의 실제 브라우저 기록을 변경하지 않는다.

모바일 검증은 Chrome 화면 크기 에뮬레이션이다. 실제 iPhone·Safari·스크린리더 실기는 수행하지 않았다. 기존 Clipboard 검사는 격리된 Promise fixture를 사용하며 시스템 클립보드를 변경하지 않는다. 단위 검사의 Node 타입 제거 API 표준 ExperimentalWarning은 남아 있으나 실패는 없다.

## 파일과 증빙

| 영역 | 파일 |
|---|---|
| 홈·상단 검색 | `src/components/home-search.tsx`, `src/components/global-search.tsx` |
| 서버 검색 | `src/app/search/page.tsx`, `src/app/search/search.module.css` |
| 이어보기 | `src/lib/academy-resume.ts`, `src/components/use-academy-resume.ts`, `academy-resume.tsx`, `academy-resume.module.css`, `lesson-visit.tsx` |
| Academy 연결 | `src/app/academy/page.tsx`, `src/app/academy/[id]/page.tsx` |
| 출처·좁은 헤더 | `src/data/guides.json`, `src/app/globals.css` |
| 검사 | `tests/academy-resume.test.ts`, `scripts/verify-home-search.mjs`, `scripts/verify-academy-resume.mjs`, 기존 브라우저·여정선·Refero 검사와 `package.json` |
| 캡처 | `screenshots/home-search/`, `screenshots/academy-resume/`, `screenshots/search-resume/` |

결과 요약은 `screenshots/search-resume/verification-summary.json`, 최종 신규 로그는 `learning-final.log`, 출처 수정 비교는 `source-corrections.json`에 저장했다. 기존 회귀 결과·접근성 JSON은 같은 폴더의 `regressions/`에 저장했다.

주요 화면: 검색창 `home-search-dialog-light-390.png`, 서버 검색 `search-page-light-1440.png`, 이어보기 `academy-390-light.png`, 다음 편 `academy-next-desktop-preview.png`·`academy-next-mobile-preview.png`. 출처 보정 화면도 저장했다.

## 미리보기·실행

[홈](http://127.0.0.1:3000/)에서 검색하거나 [Academy](http://127.0.0.1:3000/academy)에서 이어보기를 확인한다. 아무 편을 읽고 목록으로 돌아오면 이어보기로 바뀌며, 직접 읽음 체크하면 다음 편을 안내한다.

```sh
npm run dev
```

프로덕션 실행:

```sh
npm run build
npm start
```

서버를 실행한 별도 터미널에서 신규 브라우저 검사를 재현한다.

```sh
npm run test:learning
```

다음 단계는 승인된 YouTube 영상·채널과 공식 문의 주소 확보·연결, 이후 `osey.app` 공개 배포 설정이다.

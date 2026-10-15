# Lucian 참고 기능 적용 — 2026-10-15

개발 브랜치 `feat/odyssey-osey-community-mvp`, 기준 커밋 `4ce0083`. 시작 시 작업 트리는 깨끗했으며 기존 기능과 승인된 OSEY 사진을 보존했다. 추천 1~3번에 대한 사용자의 실행 승인을 기준으로 구현했다.

## 적용 범위

| 기능 | 실제 제공 동작 | 보존한 요소 |
|---|---|---|
| 나중에 읽기 | 가이드 상세·목록/카드에서 저장·해제, 저장한 가이드 필터, 실제 저장 개수, URL `saved=1` 복원 | 기존 19개 가이드 전문·본문 목차·검색·정렬·공유 |
| 승인 자료 크게 보기 | 두 승인 PDF의 첫 페이지를 화면 안에 온전히 확대, 출처·전체 쪽수·원문 링크, 키보드 닫기와 포커스 복귀 | 기존 표지 WebP·PDF 원본·원문 직접 링크 |
| 빈 결과 복구 | 단계·주제·최근 30일·저장 필터를 하나씩 풀었을 때의 실제 건수 계산, 양수인 제안 최대 2개, 다른 검색 조건 유지 | 기존 한영 검색 별칭·본문/표 검색·보기 방식·브라우저 이력 |

북마크는 공개 가이드 ID 배열만 별도 키 `odyssey-osey-saved-guides-v1`에 저장한다. 알 수 없는 ID·잘못된 JSON·중복은 정규화한다. 저장 실패 시 현재 탭의 메모리 상태를 같은 탭 이동·재마운트 동안 유지하고 저장 제한을 안내한다. 뒤늦게 도착한 다른 탭 이벤트는 최신 저장소를 다시 읽는다. 실패한 저장 직전과 동일한 저장소 값으로는 메모리의 새 저장을 지우지 않으며 실제 변경·초기화가 확인되면 반영한다. 계정 동기화·서버 제출·개인정보 수집은 없다.

확대창은 기본 HTML `dialog`로 배경을 비활성화하고 Tab·Shift+Tab, Escape, 배경 클릭, 44px 닫기 버튼을 지원한다. 닫는 동안 페이지와 출처를 유지한 채 220ms로 사라지며 닫힌 뒤 열었던 버튼으로 복귀한다. 원본 페이지 비율을 보존하고 원래 썸네일 픽셀 크기 이상으로 확대하지 않는다. 이미지 실패 시 원문 PDF 링크를 계속 제공한다. JavaScript 또는 dialog 지원이 없어도 원문 링크는 사용할 수 있다.

북마크 피드백은 180ms, 검색 복구·새 결과 진입은 180ms다. OS의 모션 감소 설정에서는 즉시 전환한다. 추가 애니메이션 라이브러리, 장식 효과, 가짜 인기 수치·검색 결과·거래는 추가하지 않았다.

## 수정 파일

- `src/lib/guide-bookmarks.ts`, `src/components/use-guide-bookmarks.ts`: 공개 가이드 ID 검증과 저장소 상태.
- `src/components/guide-bookmark.tsx`, `guide-bookmark.module.css`, `src/app/guides/[id]/page.tsx`: 저장 컨트롤과 상세 삽입.
- `src/lib/guide-filters.ts`, `src/components/guide-library.tsx`, `library.css`: 공통 검색 계산·저장 필터·빈 결과 복구·반응형·공유 정렬.
- `src/components/resource-previews.tsx`, `resource-previews.css`, `resource-lightbox.tsx`, `resource-lightbox.css`: 원문 링크를 유지한 별도 확대 컨트롤과 모달.
- `tests/guide-bookmarks.test.ts`, `guide-filter-recovery.test.ts`, `scripts/verify-guide-bookmarks.mjs`, `verify-resource-lightbox.mjs`, `verify-guide-recovery.mjs`: 회귀 및 새 동작 검증.
- `scripts/verify-refero.mjs`: 자료 카드가 독립 컨트롤을 포함하는 구조가 되어 원문 링크 선택자만 갱신.
- `package.json`, `README.md`, 이 보고서, `THIRD_PARTY_NOTICES.md`, `licenses/lucian-uxui-MIT.txt`: 검증 명령·사용법·라이선스.

원본 사진, 두 PDF, 기존 두 표지 이미지, 가이드·FAQ·Academy 데이터는 변경하지 않았다. 가입·결제·지갑·스테이킹 실행 및 도메인 구입·외부 배포도 이번 범위에 포함하지 않았다.

## 미리보기와 실행

```sh
npm run dev
# 최종 프로덕션 빌드 확인
npm run build
npm start
# 실행 중인 서버가 있을 때
npm run test:lucian
```

- 자료실·북마크: http://127.0.0.1:3000/guides
- 빈 결과 복구 예시: http://127.0.0.1:3000/guides?q=node&stage=understand&topic=nodes
- 승인 자료: http://127.0.0.1:3000/support — 공식 자료 영역의 ‘크게 보기’.

## 참고와 권리 고지

[Lucian 갤러리](https://lucianlabs.dev/uxui-prompt/)의 [#012](https://lucianlabs.dev/uxui-prompt/#012), [#061](https://lucianlabs.dev/uxui-prompt/#061), [#092](https://lucianlabs.dev/uxui-prompt/#092)의 상호작용 아이디어를 기존 ODYSSEY 토큰과 실제 자료에 맞춰 적용했다. [공식 저장소](https://github.com/Seokwoooo/lucian-uxui)의 MIT 저작권·허가 고지는 `licenses/lucian-uxui-MIT.txt`에 보존했다. 외부 CLI·스킬·패키지를 설치하거나 예제 스크립트를 실행하지 않았다.

## 검증 결과

| 명령 | 결과 |
|---|---|
| `npm test` | 단위 46/46 통과: 새 북마크 12개·필터/복구 5개 포함 |
| `npm run typecheck` | 통과 |
| `npm run build` | 통과, 40개 정적 페이지 생성 단계 정상 완료 |
| `node scripts/verify-guide-bookmarks.mjs` | 8/8 통과 |
| `node scripts/verify-resource-lightbox.mjs` | 8/8 통과 |
| `node scripts/verify-guide-recovery.mjs` | 7/7 통과 |
| `npm run test:e2e` | 기존 주요 기능 10/10 통과 |
| `npm run test:enhancements` | 통합 검색·읽기·선택 모션 7/7 통과 |
| `npm run test:refero` | 기존 본문·목차·FAQ·복사·PDF·원본 해시 8/8 통과 |
| `npm run test:review` | 저장소 4 + 모바일 메뉴 6 + 홈 여정 6 = 16/16 통과 |
| `npm run test:learning` | 홈 통합 검색 10 + Academy 이어 읽기 12 = 22/22 통과 |
| `git diff --check` | 통과 |

새 브라우저 검증 23개와 기존 회귀 검증 63개, 합계 86개 시나리오 그룹이 통과했다. 브라우저 검증은 설치된 Chrome 기반 Playwright다. 320·375·390·768·1440px 및 확대창의 844×390 가로 화면, 라이트·다크 테마, 모션 감소, 키보드, 잘못된 저장 값·탭 동기화·저장 실패·이미지 실패·JavaScript 비활성화를 점검했다. 새 기능의 자동 WCAG A/AA 검사 위반과 브라우저 런타임 오류는 0건이었다. 실제 iPhone·Safari의 터치/VoiceOver 검증은 별도 기기 점검이 필요하다.

독립 코드 리뷰에서 발견한 저장 실패 후 지연 이벤트 처리와 모션 감소 CSS 우선순위를 보완하고 다시 검증했다. Node 테스트 하네스의 `stripTypeScriptTypes` 실험 API 경고는 기존과 동일하며 테스트·빌드 오류는 없었다.

## 최종 화면과 기록

| 화면 | 데스크톱 | 모바일 |
|---|---|---|
| 가이드 북마크 | [상세 1440px](../screenshots/guide-bookmarks/detail-saved-desktop.png) | [상세 375px](../screenshots/guide-bookmarks/detail-saved-mobile.png), [다크](../screenshots/guide-bookmarks/detail-saved-mobile-dark.png) |
| 승인 자료 확대 | [가로 첫 페이지 1440px](../screenshots/resource-lightbox/landscape-light-1440.png), [세로](../screenshots/resource-lightbox/portrait-light-1440.png) | [가로 첫 페이지 390px](../screenshots/resource-lightbox/landscape-light-390.png), [세로](../screenshots/resource-lightbox/portrait-light-390.png), [다크](../screenshots/resource-lightbox/portrait-dark-390.png) |
| 검색 결과 복구 | [1440px](../screenshots/guide-recovery/guide-recovery-1440.png) | [390px](../screenshots/guide-recovery/guide-recovery-390.png) |

새 기능별 결과는 `screenshots/guide-bookmarks/results.json`, `screenshots/resource-lightbox/results.json`, `screenshots/guide-recovery/results.json`에 보존했다. 기존 검증 결과는 이전 증거를 덮어쓰지 않도록 로컬의 `test-results/lucian-regression/`으로 분리했다. `test-results/`는 Git 제외 경로다.

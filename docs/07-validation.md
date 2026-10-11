# 검증 결과와 화면 캡처

검증일: 2026.10.11 (Asia/Seoul). 로컬 프로덕션 서버 `http://127.0.0.1:3000`에서 실제 Google Chrome + Playwright로 확인했다.

## 결과

| 검사 | 결과 | 확인 범위 |
|---|---|---|
| `npm test` | 4/4 PASS | 외부 URL 허용 목록·위조/추천 파라미터 거부, YouTube ID, 이중 언어 검색, 내부 JSON 필드명 검색 회귀 |
| `npm run typecheck` | PASS | TypeScript strict, 페이지·컴포넌트 타입 검사 |
| `npm run build` | PASS | 정적 페이지 39개 생성(프레임워크 오류·메타 경로 포함), 8개 학습·19개 가이드 상세 포함 |
| `npm run test:e2e` | 10/10 PASS | 주요 경로, 비교·기간·검색·FAQ·학습 체크·메뉴·키보드·테마·404·캡처 |
| axe 자동 검사 | 위반 0 | 홈·Academy·노드·스테이킹 데스크톱, 다크 홈; WCAG 2 A/AA 및 2.1 A/AA 태그 |
| 반응형 | overflow 0 | 320·390·768px에서 10개 경로, 표 내부 스크롤 허용 |
| 런타임 | pageerror 0 | 브라우저 검사 전체 |
| 원본 SHA256 | 3/3 OK | 원본 HTML·기획서·V5 PDF, 백업과 일치 |
| npm 감사 | 알려진 취약점 0 | 설치 시 npm registry 감사, 최종 offline 캐시 감사 |

자동 검사는 접근성 전체 적합성 인증이 아니다. 실제 iPhone/Android, VoiceOver·NVDA, Safari, Lighthouse 성능 수치, 인증·API·금융 보안은 아직 검사하지 않았다.

## 브라우저 동작 확인

- 노드 1/4/0종 선택, 잘못된 노드 ID 제외, 전체·해제와 뒤로가기 복원.
- 기간 180→360일 변경, 자료상 2.5M 표시, 예치 실행/금액 입력 없음.
- 자료실 검색·주제·초기화·빈 결과·보기 방식·정렬 URL 복원. 내부 `headers` 검색 결과 0건.
- 8개 학습 요약과 다음 편 연결, 공개 전 플레이어 없음, 기기 내 읽음 표시·취소·새로고침 유지.
- FAQ 20개 검색·상세 열기. 문의 문구 readOnly, 제출 버튼 없음.
- 대시보드 DEMO·추천/팀·활동/지원 영역과 금융 `--` 확인.
- 잘못된 상세 주소 404. 모바일 메뉴 열기·Escape·페이지 이동. 본문 바로가기와 경로 변경 포커스 확인.
- 테마 새로고침 유지와 다크 홈 대비 검사.

1차 검사에서 잘못된 테스트 버튼 이름과 비동기 이동 대기 부족이 나타나 실제 UI 표기·URL 대기에 맞춰 테스트를 수정했다. 독립 코드 리뷰의 검색 JSON 필드명 문제는 실패 테스트로 재현 후 수정했고, 누락된 대시보드 영역을 보완했다. 최종 실행의 전체 10개 검증은 통과했다.

원시 결과: [verification-results.json](../screenshots/verification-results.json). 화면별 axe 결과도 같은 폴더에 보존했다.

## 주요 화면 스크린샷

데스크톱 캡처 너비 1440px, 모바일 캡처 너비 390px. 실제 브라우저의 전체 페이지 캡처이며 시안 이미지가 아니다.

| 화면 | 데스크톱 | 모바일 |
|---|---|---|
| 홈 | [home-desktop.png](../screenshots/home-desktop.png) | [home-mobile.png](../screenshots/home-mobile.png) |
| OSEY Academy | [academy-desktop.png](../screenshots/academy-desktop.png) | [academy-mobile.png](../screenshots/academy-mobile.png) |
| 노드 | [nodes-desktop.png](../screenshots/nodes-desktop.png) | [nodes-mobile.png](../screenshots/nodes-mobile.png) |
| 스테이킹 | [staking-desktop.png](../screenshots/staking-desktop.png) | [staking-mobile.png](../screenshots/staking-mobile.png) |

홈 첫 화면 별도 미리보기: [home-desktop-preview.png](../screenshots/home-desktop-preview.png).

## 최종 상태

Phase 1 자산 감사·유지 목록·사이트맵 완료. Phase 2 프런트엔드 안내 MVP와 DEMO 화면 구현. Phase 3는 연동 준비 문서이며 실제 인증·API·DB·관리자·접수·거래는 미구현. YouTube 공개 영상·채널 주소가 없어 Academy는 학습 요약만 제공한다.

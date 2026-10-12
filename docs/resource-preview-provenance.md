# 승인 PDF 미리보기 출처

작성일: 2026.10.12

지원 화면의 두 미리보기는 기존 `public/sources`에 제공된 PDF의 첫 페이지를 그대로 래스터화한 것이다. 원본 PDF, OSEY 사진, 로고를 수정하지 않았다. 이미지 생성·새 영상 썸네일 제작·본문 크롭·내용 합성은 수행하지 않았다.

## 원본 확인

| 원본 | 전체 쪽수 | 첫 페이지 크기 (pt) | SHA-256 |
|---|---:|---|---|
| `public/sources/odyssey-v5.pdf` | 55 | 960 × 540 | `066279b84102c8a54f03a60a18e3de86bd64a2cb8725f65a6a7c205847c9a7a2` |
| `public/sources/account-guide.pdf` | 13 | 918 × 1188 | `d3343e65d364aeecb6a040961d888dfcfa5f9cebca9131af3f46fdc3a1c5f5c3` |

Poppler `pdfinfo -f 1 -l 1`로 전체 쪽수와 첫 페이지 크기를 확인했다. 렌더 전후 및 최종 자산 검사에서 원본 해시가 위 값과 일치했다.

## 미리보기 자산

| 자산 | 크기 (px) | 파일 크기 | SHA-256 |
|---|---|---:|---|
| `public/previews/odyssey-v5-cover.webp` | 960 × 540 | 44,262 bytes | `0a74ac0432aaa109c7a05d9756d99c804026ec8b4019aadeb7b35b521560a70f` |
| `public/previews/account-guide-cover.webp` | 680 × 880 | 26,246 bytes | `df0fab0635aba6af8b2bcfd89352c95c5b5a5b2f524257180437188ce2e99014` |

두 출력의 픽셀 비율은 각각 원본 첫 페이지 비율과 일치한다. 전체 페이지를 축소했으며 자르지 않았다. WebP는 Pillow quality 88 / method 6으로 저장했다. 기술 메타데이터는 `src/data/resource-previews.json`에 기록하고, 사용자 화면에는 제목·PDF 쪽수·제공된 원문 상태·출처와 원문 열기만 표시한다. 발표자료 표지의 목표·수치는 원문 이미지의 일부이며 새로 작성한 현재 성과나 보장 문구가 아니다. 기존 현재 운영 조건 확인 안내를 함께 유지한다.

## 재생성

재생성 스크립트는 승인된 두 파일만 입력으로 사용한다. 시스템 Poppler의 `pdftoppm -f 1 -l 1 -singlefile -png`로 첫 페이지를 임시 PNG에 렌더링한 뒤 WebP와 메타데이터를 저장한다. 중간 PNG는 임시 디렉터리 정리 시 제거한다.

```sh
/Users/jktiger/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 scripts/generate-resource-previews.py
```

요구 도구는 시스템 `pdfinfo`, `pdftoppm` 및 Pillow의 WebP 지원이다. 이번 환경은 `/opt/homebrew/bin`의 Poppler와 Codex 번들 Python/Pillow 12.3.0을 사용했다. 재생성은 PDF를 읽기만 하며 렌더링 도중 원본 해시가 달라지면 실패한다.

## 화면 동작 및 확인

- 기존 `.support-resources` 안에서 각 PDF 링크를 한 번씩 제공한다. BOT Chain 공개 링크, `reading-sources` 가이드 링크, 현재 조건 확인 문구는 유지했다.
- 이미지에 원본 크기와 비율 프레임, `object-fit: contain`, `loading="lazy"`를 적용한다. 320px 화면을 고려해 미리보기와 본문 열에 `minmax(0, ...)`, 줄바꿈과 좁은 화면 규칙을 적용했다.
- 이미지 실패 시 프레임 안에 문서 아이콘과 안내를 표시한다. 같은 항목의 제목·자료 상태·출처·PDF 링크는 계속 사용할 수 있다.
- hover·focus는 색과 경계선만 180ms로 바뀐다. 이미지는 움직이지 않는다. 모션 감소는 `transition: none !important`로 전역의 최소 전환 시간보다 우선한다.
- 출력 WebP 두 장을 직접 열어 첫 페이지와 글자의 렌더링을 확인했다. 자산 해시·WebP 형식·픽셀 크기·원본 비율 검사가 통과했다.
- `npm run typecheck` 통과, `npm test` 17개 통과. 서버·빌드·브라우저 검증·커밋은 이 담당자가 실행하지 않았다. 실제 모바일 넘침·키보드 포커스·오류 fallback·최종 빌드는 루트 검증에서 확인한다.

# 비공개 이용 현황 보고서

기존 Cloudflare 익명 집계의 읽기 전용 내보내기를 로컬 HTML로 만든다. 보고서는 외부 자산·스크립트·네트워크 연결 없이 열리며 공개 사이트, 관리자 페이지, 새 API나 예약 작업을 추가하지 않는다. GA4와 YouTube Studio 지표는 별도 출처이며 합산하지 않는다.

## 1. 기존 집계 내보내기

[익명 이용 집계 운영 문서](usage-analytics-operator.md)의 기존 Cloudflare Data Studio를 연다. 새 데이터베이스나 토큰을 만들지 않는다. 아래 **SELECT 하나만** 실행한다. UTC 조회 시점과 일별·행동별 행을 한 결과에 넣어 서로 다른 시점의 내보내기를 섞지 않는다.

```sql
SELECT json_object(
  'schemaVersion', 1,
  'source', json_object(
    'kind', 'cloudflare-usage-sqlite',
    'site', 'https://osey.app',
    'exportedAtUtc', strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  ),
  'currentUtcDay', date('now'),
  'daily', json((
    SELECT json_group_array(json_object(
      'day', day, 'accepted', accepted, 'capped', capped
    )) FROM (
      SELECT day, accepted, capped FROM usage_daily
      WHERE day >= date('now', '-89 days') AND day <= date('now')
      ORDER BY day
    )
  )),
  'counts', json((
    SELECT json_group_array(json_object(
      'day', day, 'event', event, 'target', target,
      'locale', locale, 'count', count
    )) FROM (
      SELECT day, event, target, locale, count FROM usage_counts
      WHERE day >= date('now', '-89 days') AND day <= date('now')
      ORDER BY day, event, target, locale
    )
  ))
) AS report_export;
```

Data Studio의 **Export CSV**로 결과를 `private-reports/<작업 날짜>/source-export.csv`에 보관한다. 결과는 `report_export` 열 하나, JSON 셀 하나여야 한다. 아래 로컬 변환은 CSV 인용부호를 직접 손으로 바꾸지 않고 JSON을 추출하며 기존 출력 파일을 덮어쓰지 않는다.

```sh
python3 - private-reports/2026-10-24/source-export.csv private-reports/2026-10-24/usage-export.json <<'PY'
import csv, json, os, pathlib, sys
source, target = map(pathlib.Path, sys.argv[1:])
with source.open(encoding='utf-8-sig', newline='') as handle:
    reader = csv.DictReader(handle)
    rows = list(reader)
    if reader.fieldnames != ['report_export'] or len(rows) != 1:
        raise SystemExit('Expected exactly one report_export CSV cell')
    payload = json.loads(rows[0]['report_export'])
target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
with target.open('x', encoding='utf-8') as handle:
    json.dump(payload, handle, ensure_ascii=False, indent=2)
    handle.write('\n')
os.chmod(target, 0o600)
PY
```

내보낸 시점, 조회 경로·방식, 원본 파일의 SHA-256 등을 별도 `source-provenance.json`에 함께 남기면 출처를 다시 확인할 수 있다. 계정 토큰·쿠키·개인 정보를 넣지 않는다. 생성기는 Cloudflare에 직접 접속하지 않으며 `source` 필드는 운영자가 제공한 출처 설명이다. 합계 검증 통과가 원본의 진위나 수집 완전성을 보증하지 않는다.

## 2. 보고서 생성

프로젝트 루트에서 실행한다. 새 서비스나 유료 도구가 필요하지 않다.

```sh
npm run report:usage -- --input private-reports/2026-10-24/usage-export.json --output private-reports/2026-10-24/usage-report.html
```

동일한 직접 실행 명령:

```sh
node --experimental-strip-types scripts/private-usage-report.ts --input private-reports/2026-10-24/usage-export.json --output private-reports/2026-10-24/usage-report.html
```

기본 종료일은 내보내기의 `currentUtcDay`다. 다른 기준일은 `--as-of 2026-10-22`처럼 지정한다. 선택한 날짜를 포함한 최근 **7개 UTC 날짜**를 표시하며 내보낸 날보다 미래이거나 90일 보관 범위 안에 7일 전체가 들어가지 않는 기준일은 거부한다.

생성한 HTML을 로컬에서 열어 PC·모바일 폭과 인쇄 미리보기를 확인한다. 이 명령은 업로드·배포·이메일 발송을 하지 않는다. 실제 집계·CSV·HTML·인쇄 PDF·검증 화면은 모두 Git에서 제외된 `private-reports/`에 보관하고 공개 파일에 복사하지 않는다. 본사 등 타인에게 전달하려면 별도로 공유 범위를 결정한다.

## 3. 숫자 해석

- **행동 횟수**: 서버에 저장된 허용 이벤트의 합계다. 고유 방문자·고객·전환·실제 시청 시간·이메일 발송 건수가 아니다. 자동화나 같은 사람의 반복 문서 방문이 포함될 수 있다.
- **4개 요약 카드**: 페이지 진입, 관심 주제의 학습 링크, 영상 재생 시작, 문의 양식 이동·이메일 링크 클릭이다. 전체 행동 중 일부이므로 아래 전체 행동별 집계에서 총계의 구성을 확인한다.
- **영상 종료 신호**: 플레이어의 종료 신호이며 전체 구간 시청이나 수료 인증이 아니다. YouTube 외부 링크 클릭과 실제 재생 시작을 분리한다.
- **기록이 있는 날짜**: 7일 중 실제 일별 행이 있는 날짜 수다. 행이 없는 날짜는 `미기록`으로 남기고 0으로 채우지 않는다. 명시적으로 저장된 0건 날짜와 빈 내보내기도 구분한다.
- **집계 중**: 내보낸 UTC 당일은 하루가 끝나지 않은 자료다. 과거 기준일을 선택하면 그 기준일을 당일로 오인해 표시하지 않는다.
- **상한 도달**: 일별 10,000건 상한에 도달한 날짜를 표시한다. 이후 누락된 양은 알 수 없다. DNT/GPC·차단·통신 오류·무료 한도 등도 수집 누락을 만들 수 있다.

최초 운영 내보내기도 같은 절차로 합계와 실제 보고서 표시를 대조했다. 해당 시점의 수치·조회 근거는 로컬 `private-reports/`의 파일에만 남기며 문서나 이후 보고서에 하드코딩하지 않는다.

## 입력 검증과 공개 방지

입력은 `schemaVersion`, `source`, `currentUtcDay`, `daily`, `counts` 키만 허용한다. `source`도 `kind`, `site`, `exportedAtUtc`만 허용한다. 일별 행은 `{day, accepted, capped}`, 행동별 행은 `{day, event, target, locale, count}` 형식이다. 이벤트·콘텐츠 ID·언어는 기존 앱의 `isUsageEvent` 허용 목록을 그대로 사용한다.

다음 입력은 실패하며 HTML을 생성하지 않는다.

- 알 수 없는 필드·이벤트·대상·언어, 개인 정보나 스크립트 마크업이 섞인 값
- 유효하지 않은 UTC 날짜·시간, 현재 날짜와 조회 시점 불일치, 보관 범위 밖 행
- 음수·소수·안전 정수 범위를 벗어난 횟수, 중복 집계 키, 일별 합계 불일치
- 10,000건 상한 표시 불일치, 90개 초과 일별 행, 100,000개 초과 집계 행, 16MiB 초과 파일

출력은 `.html`이어야 하며 `public`, `out`, `out-pending`, `.next`, `deploy-artifacts`, `src`, `licenses` 아래는 거부한다. 경로 정규화·심볼릭 링크도 확인하고, 입력과 같은 파일을 가리키는 심볼릭 링크·하드 링크 출력은 거부한다. 생성 HTML은 소유자 읽기·쓰기 권한으로 저장한다. 이 방지는 로컬 운영 실수를 줄이기 위한 것으로 별도 웹 서버가 임의의 폴더를 공개하거나 운영자가 다른 위치에 복사하는 것까지 막지는 않는다.

정상 출처의 빈 집계는 `저장된 집계가 없습니다`로 표시하지만, 출처·형식·합계가 잘못된 입력은 오류로 중단한다. 출력 문자열은 HTML 이스케이프하고 콘텐츠 보안 정책으로 외부 연결과 스크립트를 막는다. 토큰이나 계정 접근 권한은 입력 형식에 없다.

```sh
node --experimental-strip-types --test tests/private-usage-report.test.ts
```

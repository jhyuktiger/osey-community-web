# Inquiry steps and mobile input polish

2026-10-23 KST. Remaining approved recommendations4–5 after4a8a258; no new service, dependency, account or billing change.

## Product changes

- Inquiry step02 now says `이메일 앱에서 확인`, reusing the existing translation key in all six locales. Existing Write/Send steps and explicit app-based user-send guidance remain. Spanish now explicitly says`Revisar en la app de correo`. No mailto,copy,validation,navigation-guard or draft persistence logic changed.
- Academy search uses1rem at≤760px, scoped to the Academy CSS module and tools input. Guides sort uses1rem at≤600px, scoped inside`.library`. Default16px mobile text; recent-filter and other metadata sizes are preserved. Very narrow native sort/view controls can wrap into separate rows, preserving full selected-label space and44px targets.
- Desktop Academy search14px and Guides sort12px remain unchanged. FAQ input16px and field58px mobile/62px desktop are preserved. Previous first-result geometry, approved OSEY images/seal,search,learning/bookmarks and locale routes remain.

## Evidence

- Fresh public390 baseline:Academy14px,Guides sort13px,old email-review wording; privacy opt-out before code. Evidence`test-results/inquiry-input-polish/before/`.
- `npm run build:release` exit0:256/256 unit tests,typecheck,1201 source strings per five foreign locales,all six static locales,approved-photo checks,1579 public files. Log`/private/tmp/osey-inquiry-input-build.log`. Product files did not change after this build; later changes only repair verification code/documentation.
- Independent review approved four product files and subsequent test-only repair. Scope/cascade/translation checks found no actionable issues. Current local Next CSS guide was read; CSS scope avoids global search/FAQ side effects and route stylesheet persistence conflicts.
- Browser acceptance:latest10/10 groups per engine Chrome155/WebKit27.2. Six locales320px;KO/ES390px;representative dark;KO/EN/ES desktop1440;actual query/category/filter/sort/detail-return;Unicode/reserved-character mailto parsing without opening an external app. Affected input/select targets≥44px,visible step/native selected labels fit,no horizontal overflow. KO390 first guide title remains585.75px/555.92px. Root inspected raw results and screenshots.
- Raw browser runs and targeted desktop rerun are consolidated in`test-results/inquiry-input-polish/acceptance-summary.json`. Do not represent every initial harness run as all-green:initial request audit incorrectly required route-interception metadata for redirected RSC requests despite valid actual DNT/GPC headers;native-arrow width was double-counted;desktop FAQ initially used mobile58px expectation instead of existing62px. Original diagnostics are retained. Latest reports have0 privacy attempts,runtime errors or unexplained transport failures.
- Existing local inquiry-writing flow:initial4PASS/8FAIL in`writing-regression/` exposed stale test assumptions;corrected KO/ES320/390 run12/12 passes in`writing-regression-corrected/`,with0 errors or telemetry attempts. Logs`/private/tmp/osey-inquiry-input-writing{,-corrected}.log` retained.

## Verification repair

`verify-inquiry-writing-flow.mjs` now parses whitespace-separated aria-describedby IDs and checks the actual associated visible error while preserving count/limit references. It applies DNT/GPC before app code,blocks/asserts zero counter traffic and permits clipboard/mailto fixtures only on local origins. This fixes stale test selection and avoids misclassifying anonymous local metrics as draft submissions; all original draft-storage,URL,request-body,submission,clipboard and mailto assertions remain. No actual email was sent and no real clipboard was changed.

## Boundaries and release

Public checks will use read-only KO390 pages with DNT/GPC and blocked counters/RUM;no drafts,storage seeds or API mocks. Exact commit,Cloudflare status,public results and previews are saved after release in ignored`test-results/inquiry-input-polish/release-receipt.json`.

Browser viewport/touch emulation is not a physical iPhone/Android,software keyboard,screen-reader or video-playback test. Native long search-placeholder previews may end at their input viewport;associated accessible labels remain complete. Existing English Academy‘All’filter width42.86×44px is outside these changed controls and was recorded without expanding scope or claiming every site control is≥44px.

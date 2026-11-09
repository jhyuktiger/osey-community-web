# Stability fixes after the 2026-11-09 audit

Scope: the eleven approved findings from baseline `010240a`. Existing OSEY design, approved still/motion assets, seven languages, search/learning storage, distributed game media and valid game records are retained. No MCP or Claude Code inspection was used for these fixes.

| Finding | Change | Evidence |
| --- | --- | --- |
| A01 — WebKit history frequency limit | Shared 300ms URL writer; immediate input/results; flush before real navigation; reject stale route writes; contain history denial. Ordinary editing/IME keys retain debounce. | Writer/keyboard tests; uninstrumented real typing, clear, immediate detail/Back and locale switch in Chrome/WebKit. |
| A02 — Loss becomes win/stale round completion | Stop hit processing when play ends; delayed completion/loss work captures its originating round; reject invalid completion. | Actual-source VM terminal collision, retry, menu and earned-score regressions. |
| A03 — Short-height language sheet | Bounded flex sheet with scrollable language list, current-language focus, Tab wrap and Escape restoration. | 844×390 native first/last selection, scroll, bounds and keyboard checks. |
| A04 — Invalid stored stars | Treat nonfinite, noninteger or out-of-range ratings as zero for display; do not rewrite on read. Legitimately earned scores replace malformed ratings. | Invalid 4/−1/Infinity records and valid three-star preservation tests. |
| A05 — Unbounded generated builds | Validated five-snapshot retention, protected current/rollback pins, dry-run/apply plans, shared lock and failure-safe output promotion. | Temp-filesystem regressions; reviewed local cleanup receipt. |
| A06 — One sender exhausts counters | Existing SQLite DO has bounded in-memory five-minute allowances keyed by a rotating edge-derived hash; 429/Retry-After before aggregate SQL writes. | Actual Worker/memory-SQLite tests and isolated Wrangler HTTP smoke. |
| A07 — Development dependency advisories | Pin Wrangler4.158.0 → miniflare5.20261104.0-beta → undici7.30.1. No force/override. | Full and production npm audits: zero; actual local runtime and deployment dry-run. |
| A08 — Incomplete privacy opt-out | Shared DNT1/yes/window fallback/GPC detection; both APIs return empty204 before hashing/object access. | Client lifecycle, server early-exit and actual HTTP fixtures. |
| A09 — Paused/stale wave births | Remaining births advance in round simulation time; pause stops them and reset discards the old queue. | Actual-source timing regressions. |
| A10 — Music resumes behind leave confirmation | Pending exit respects visibility and the audio state captured before pause. | Actual-source visibility/exit-cancel tests plus native pending-exit checks. |
| A11 — Mouse-only album actions | Native, named buttons for postcards and the next port; preserved visual treatment and visible focus. An inherited short-height row overlap is also fixed with intrinsic grid row heights. | Actual-source semantics and native Tab/Enter actions. |

## Validation and local operations

- Full release gate: 868 Node tests, TypeScript, six translated source compilers and all seven localized exports passed; 3352 public export files verified, including exact approved photo/motion/game hashes and private-file exclusions.
- Native coverage includes20 rapid-input/return/locale/history-denial cases,16 multilingual library flows,34 Academy/analytics/home layouts and14 immediate Academy return flows. Game coverage includes22 short-height language/album/leave checks and18 seven-language title/revisit fixtures (36 geometry measurements), using the unmodified final export. Twelve final game screenshots were visually reviewed.
- Native browsers: Chrome156.0.8078.80 and WebKit27.2. Mobile sizes are viewport emulation, not physical-device certification.
- The public service is never used for test POSTs. Browser contexts opt out of analytics; network policy blocks APIs, mutations and external origins. Abuse tests use only isolated local SQLite/loopback requests.
- The reviewed first cleanup removed270 positively identified generated snapshots. Allocated directory usage fell from115052936KiB to9849788KiB (100.329GiB); current/rollback sources and12 unknown entries were retained. These are local development artifacts, not hosted user data.
- Subsequent package/build operations retain five valid snapshots plus any protected current/pinned output. See [retention operations](deployment-artifact-retention.md).
- Detailed runtime, native screenshots, regression logs, cleanup plan and receipts remain in ignored `test-results/code-audit-2026-11-09/`; they are not public site assets.

## Limits that remain explicit

The in-memory burst guard is a quota mitigation, not identity verification or distributed-denial-of-service protection. Shared networks share allowances. Window boundaries, object restarts and distributed senders can reset or bypass per-sender protection; rejected requests still consume platform request quotas. The existing daily/capacity bounds remain. No new paid service, binding, storage schema or migration was introduced. See [analytics operations](usage-analytics-operator.md).

Malformed game ratings are preserved until a valid score is earned; no blanket reset or storage migration occurs. Native checks cover reproducible flows and do not promise every future browser/device configuration is error-free.

# OSEY audit stability fixes implementation plan

> **For agentic workers:** Use local filesystem/CLI tools only. No MCP inspection, human-proofreader or Claude Code review. Implement independent file domains without overlapping edits; root verifies and integrates in priority order.

**Goal:** Resolve the eleven findings approved by the user after the 2026-11-09 audit, then publish the validated changes to the existing OSEY service.

**Architecture:** Keep the current static Next export, existing SQLite Durable Object, game shell and original media. Coalesce URL state writes rather than filtering input; use round-scoped game lifecycle and bounded storage reads; prune only positively identified generated build copies; add short-lived abuse controls inside the existing free runtime without raw IP persistence.

**Tech stack:** Next16.4.3/React19.3, TypeScript, Node tests/actual-source VM fixtures, native Chrome/WebKit, Cloudflare Worker/SQLite DO.

**Spec:** User-approved findings in `private-reports/2026-11-09/code-audit.json`, baseline `010240a`. This local report is excluded from Git/public output; the task list below is the portable implementation contract.

## Global constraints

- Preserve approved OSEY photos, motion, game embedded media45/audio22, layout/copy, blue/Bitcoin yellow, seven languages, search returns, reading/bookmarks/video state and valid game records.
- No MCP tools or Claude Code. No paid service, new auth/account requirement or speculative policy changes.
- Existing branch has no tracked changes at start. Work in place with explicit disjoint file ownership; keep unrelated untracked work untouched.
- No production test POSTs. Runtime regression tests use isolated local contexts/memory SQLite. Real public checks are read-only/privacy-blocked.
- Source packages/backups/user files remain untouched. Actual build cleanup follows a reviewed dry-run and generated-directory validation; protected approved snapshots survive.
- Each behavioral fix has a meaningful failing regression before its implementation. Existing audit native RED evidence covers the visual language-sheet failure.

## Review focus

- New input immediately followed by detail/language/Back navigation retains the newest query while delayed writes cannot overwrite a destination.
- A terminal collision, retry or pause cannot let callbacks from an old round mutate or complete a new one.
- Corrupt storage is normalized for display without deleting valid progress or blindly migrating saved data.
- A shared network, privacy opt-out, missing trusted hint or saturated abuse map does not break static content or silently expose raw identifiers.
- Cleanup cannot traverse symlinks, delete unknown/manual directories, race an active builder or replace good exported output on failure.

### 1. Safari URL-state safety — A01

Files: `src/components/{guide-library,academy-library}.tsx`, shared coalesced writer/hook in `src/i18n/`, focused tests and native regression.

- [x] Reproduce the current 49-character WebKit SecurityError with real input; retain audit evidence.
- [x] Add writer tests for burst coalescing, unchanged URL, security errors, navigation cancellation, current history data, flush and teardown.
- [x] Coalesce browser history updates while keeping search/filter UI and result hrefs immediate; preserve URL/Back state and current route guards.
- [x] Verify rapid typing, clear/filter/detail/Back, language change and history-denied behavior in native WebKit/Chrome.

### 2. Game correctness and reachability — A02/A03/A04/A09/A10/A11

Files: `public/game/player.html`, `assets/games/osey-voyage.json`, focused actual-source tests.

- [x] RED: lethal hazard plus final fruit cannot complete; stale round callbacks cannot affect retry/new city.
- [x] GREEN: stop terminal hit processing and bind delayed terminal work to its originating round.
- [x] RED/GREEN: normalize stored star reads to finite integers0..3 without erasing saved data.
- [x] Constrain/scroll the language sheet at short heights and preserve original controls/copy; verify first/last choices and keyboard.
- [x] RED/GREEN: paused/stale wave scheduling and pending-exit foreground audio respect the actual round/pause lifecycle.
- [x] Use native buttons for album actions, retaining the existing appearance and city selection.
- [x] Update only distributed player provenance; prove media/audio/other game files unchanged.

### 3. Build retention and safe local cleanup — A05

Files: `scripts/{build-static,package-deployment}.mjs/ts`, new retention/lock helper/CLI, focused temp-filesystem tests, operation docs.

- [x] RED/GREEN: generated snapshots are positively validated, unknown/symlink/worktree/manual directories retained, current/protected and five newest snapshots retained.
- [x] Add dry-run-first pruning and a shared build/package/prune lock; use unique pending output and retain prior good output on failure.
- [x] Review real dry-run manifest, preserve currently published `odyssey-preview-vqVrdK` and prior `bIThBH`/`w10q2O`, then apply only the approved generated candidates.
- [x] Measure reclaimed space; retain plan/receipt outside deleted directories. Source/public/assets/backups/private reports are not cleanup targets.

### 4. Abuse protection and privacy compatibility — A06/A08

Files: `worker/*`, shared privacy-signal helper and presence client, manual analytics copy, focused worker/store tests.

- [x] RED: one same-Origin actor can consume all10000 usage events or1000 new presence slots; supported opt-out variants still create presence work.
- [x] GREEN: Worker hashes only trusted CF client hint with a five-minute epoch; no raw IP is forwarded, logged or stored. Existing DO has a bounded4096-key in-memory five-minute guard: usage600, new tokens120, known-token heartbeat1200 per actor/window. Return429+remaining Retry-After for limits; static requests bypass guards.
- [x] Both endpoints short-circuit DNT/GPC with an empty204 before client-key/DO work; presence client recognizes yes/window fallback as well as1/GPC.
- [x] Verify independent actors, shared-network limits, cookie reuse, expiry/cap/storage errors and missing/invalid trusted hints. No new paid resource, binding or migration.
- [x] Document shared-NAT, distributed/epoch/cold-start limitations and short-lived pseudonymous abuse keys in existing analytics/operations guidance; no footer clutter.

### 5. Development dependency security — A07

Files: `package.json`, `package-lock.json`.

- [x] Record production0 and development audit warnings and actual dependency chain.
- [x] Update pinned Wrangler to the reviewed patched4.158.0 combination without force, verify lockfile and repeat production/full audits.
- [x] Verify local Worker/SQLite/media behavior and deployment dry-run with the new CLI.

### 6. Integrated validation and publication

- [x] Inspect all diffs/ownership; run appropriate focused tests, then one complete `npm run build:release` after integration.
- [x] Native PC/mobile/seven-language search/learning/game regressions, narrow/landscape language selection, keyboard album, leave cancel and record preservation. Use local probes for abuse/opt-out only.
- [x] Verify approved assets and private-output guards, new CLI deployment dry-run, and clean staged diff.
- [ ] Commit exact authorized files, push existing production branch, confirm new public assets/code and bounded real flows. Record receipts and no raw-identifier/production mutation claims.
- [ ] Report completed findings, reclaimed space, validation and meaningful remaining limits. Do not claim anonymous telemetry is identity-verified or distributed-abuse-proof.

Pre-publication checklist: the final two boxes intentionally remain pending in this release commit. Post-commit public verification is recorded in `private-reports/2026-11-09/code-audit-resolution.json` and the ignored audit evidence directory after publication. The checks above describe the approved release contract.

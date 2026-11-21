# Sled Challenge Inbox Implementation Plan

> **For agentic workers:** Execute the approved scope with test-first implementation, focused independent review and final whole-change review. Steps use checkbox syntax for tracking.

**Goal:** A friend's completed sled challenge comes back to its owner and can be countered directly on a later visit.

**Architecture:** Extend the existing SQLite-backed SledRecords and private guest WebSocket notifications. A small standalone inbox client module owns validation, monotonic state and shared-sheet rendering; app.js supplies navigation and the existing API. Reuse existing ghost playback and exact recorded starting conditions.

**Tech Stack:** Existing plain JavaScript/Three.js, Cloudflare Worker Durable Objects/SQLite, Node tests and Playwright. No dependencies or framework changes.

**Spec:** `docs/superpowers/specs/2026-11-21-sea-challenge-inbox-design.md`

## Global Constraints

- Signup-free canonical identity, unchanged existing /sled token-only race protocol.
- Latest result per source token and canonical challenger; 32 per recipient, 512 per room, 30-day retention.
- Counter links: seven-day lifetime, separate 512-per-room budget, no use of eight manual-share admissions.
- Only server-validated completed races grant results. Private inbox/owner bindings never enter public race data.
- Explicit versioned acknowledgement, monotonic private revisions, no navigation after close/background/request replacement.
- Existing brand/glass sheets; 44px controls; mobile portrait/landscape and fine-pointer desktop; no new initial popup.
- Korean final copy receives the requested MCP checks; no private code/identity/secrets sent for proofreading.
- Preserve unrelated homepage changes and existing publication workflow. User's prior deployment authorization persists.

## Review Focus

- A source card expires or is pruned during the admitted 12-second race: a valid finish still returns exactly one result.
- An acknowledgement is delayed while another attempt finishes: the new version stays unread.
- The owner is offline or has two tabs, or recovers the guest credential: delivery and ownership remain consistent.
- A counter request completes after its sheet closes or the page backgrounds: no unexpected travel starts.
- Repeated attempts/counters and quota pressure stay bounded without losing ordinary share capability or corrupting immutable challenges.

### Task 1: Durable results and private delivery

**Files:** Modify `worker/sea-sled-records.ts`, `worker/sea-room.ts`; add `tests/sea-sled-inbox.test.ts`; update old /sled/table-list expectations in `tests/sea-sled-records.test.ts` and `tests/sea-room.test.ts`.

**Interfaces:** Produce the GET/POST/private WS contracts and errors from the spec. Error codes: `sled_result_missing`, `sled_result_changed`, `sled_counter_limit`, `invalid_sled_action`.

- [x] Write room/SQLite regressions for server-owned settlement, offline return, coalescing/new unread versions, self-attempt suppression and privacy; watch them fail.
- [x] Implement bounded receipt/state storage and private checkpoint admission binding. Save the outcome with PB/result checkpoint atomically; migrate challenge kind idempotently.
- [x] Test exact-version acknowledgements, stale/cross-owner/tampered requests, source expiry mid-ride, duplicate settlement, aliases and separate counter quotas; implement until green.
- [x] Run focused sled/room checks and TypeScript; record evidence and independent review.

### Task 2: Inbox client and shared-sheet view

**Files:** Create `public/sea/sled-inbox.js`, `.d.ts`, `.css`, `tests/sea-sled-inbox-ui.test.ts`.

**Interfaces:** Export `readSledInbox(value)`, `createSledInboxController({request,onChange,onNotice})` with `getState(),sync(value,{announce}),load(),acknowledge(),counter(id,version)`; export `renderSledInbox({body,state,onCounter,onAcknowledge,onRetry,canStart})`. `counter` returns a validated existing SledChallenge or null. State includes inbox, loading, busy, pendingId and error. Requests use `{action,...}` through the supplied /sled API closure.

- [x] Write failing parsing/freshness/mutation-race and rendering tests with the exact receipt DTO and limits.
- [x] Implement monotonic inbox synchronization, explicit versioned acknowledgements and counter validation; keep prior data on recoverable errors.
- [x] Render comparison cards with safe text nodes, accessible states and touch-size actions using the shared sheet.
- [x] Verify focused tests, UI keyboard/focus behavior and declaration/type consistency.

### Task 3: App navigation and notice integration

**Files:** Modify `public/sea/app.js`, `public/sea.html`; add `tests/sea-sled-inbox-app.test.ts`.

**Interfaces:** Consume Task 2's controller and Task 1's `/sled`/WS contract. Root owns app.js; server implementation must not edit it.

- [x] Add a failing test for no late auto-travel after close/background and preservation of newer live state during HTTP requests.
- [x] Initialize/load the inbox for the current room, process private WS updates and refresh on reconnect; add menu unread badge and sheet entry without a new world panel.
- [x] Add an explicit “모두 확인” action and guard one-action counter navigation with the current panel scope, visibility, connection and returned challenge.
- [x] Link result/records sheets to the inbox and explain that a completed friend challenge returns a result. Preserve mining badge accessibility text and all existing input locks.
- [x] Run focused app/IME/invite/wardrobe/sled checks and independent integration review.

### Task 4: Browser validation and publication

**Files:** Add a reproducible local inbox browser check if useful; update this plan with evidence.

- [x] Run two real guests: owner completes/shares then leaves; friend completes; owner returns, reads/acknowledges and counter-challenges the exact friend run.
- [x] Verify repeated attempts/new unread state, refresh persistence, stale/closed/background responses, portrait390×844, landscape844×390 and fine-pointer1440×900; inspect screenshots and page/GLSL errors.
- [x] Perform final Korean copy checks and independent whole-change review; fix material issues with red-green regressions.
- [ ] Run release tests/typecheck/static build and relevant runtime checks sequentially. Preserve remote updates, commit and push the authorized deployment branch.
- [ ] Verify CI success, exact changed production assets, authenticated API behavior and existing public pages before completion.


## Verification evidence

- Baseline after unrelated homepage updates:1,986/1,986 tests passed at7080a02.
- Server implementation and expiry fixes:111 focused room/SQLite tests passed; independent expiry-only5/5 regressions passed. Expired counter/action rejection cannot roll back maintenance, and quiet rooms retain the next expiry alarm.
- Client/app review: self-challenge delivery copy corrected with a red-green real-render regression. Whole-change review: unrelated public finishes no longer reload a private inbox; real event/controller red-green regression verifies zero extra GETs and continued private updates.
- Final full release command `npm run build:release`:2,024/2,024 tests, TypeScript, and verified static export3,547 files passed.
- Real two-guest browser checks passed offline delivery, explicit acknowledgement+reload, exact stored-attempt counter, reverse delivery, closed/backgrounded pending request cancellation, portrait390×844, landscape844×390, fine-pointer1440×900, and returned keyboard controls with zero page/GLSL errors.
- New UI copy: requested readability→conservative proofread→compare completed,100/100 readability,0% wording changes. Numbers, retention and comparison meaning preserved.
- Runtime checks, final live-owner regression and publication verification follow before completion.

Final local checks completed:

- The live-owner browser regression passed: a second real challenge updates the open inbox through its private WebSocket event, retains one coalesced card, preserves keyboard focus, leaves actions enabled and issues no extra GET. Final script also preserves close/background cancellation and returns usable keyboard controls. Zero page/GLSL errors.
- Existing real-server regression script:26/26 HTTP/WebSocket checks passed.
- All five changed public files exactly match the verified `out/` bytes.
- Whole-change review P2 (public-result reload) was fixed red-green and covered by the2,024/2,024 green release suite plus the real live-owner scenario. Earlier scoped expiry and self-delivery wording findings were independently confirmed resolved.
- Only source packaging/publication and CI/public-file checks remain. No gameplay or homepage change is pending outside the approved scope.

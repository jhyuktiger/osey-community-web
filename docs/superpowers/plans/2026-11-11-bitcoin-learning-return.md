# Bitcoin learning return implementation plan

> Agentic execution: root integrates and validates; three independent Codex agents own search identity, read-and-next interaction, and topic-origin validation. User explicitly approved audit recommendations 1–3 and production publication. No further generic approval is needed.

**Goal:** Preserve search return while rereading, let readers explicitly mark the current lesson read while continuing, and return from optional topic reading to the originating basic lesson.

**Architecture:** Keep Next 16.4.3/static export, existing DocumentLink, canonical search result identity and the existing Bitcoin progress store. A narrowly validated URL origin connects a mapped basic lesson and optional topic without new state keys. Root owns page composition, the focusable continuation anchor, locale integration and six translation dictionaries.

**Spec:** Three approved recommendations in chat; native reproductions are in ignored `test-results/bitcoin-beginner-audit-2026-11-10/`. Current baseline is d9df653.

## Preservation

- Approved photos, visible motion, yellow branding, section boundaries, original 8 lessons and source content remain.
- Existing search query/shown-result/focus restoration, all seven locales, manual read toggle, basic order and saved key `osey-academy-bitcoin-progress-v1` remain.
- Do not mark a lesson read by visiting it or answering its optional quiz. The combined action is explicit; provide a separate unmarked continuation.
- No new dependencies, service, account or storage key; no MCP wording review or Claude Code review.

## Tasks

- [x] Search agent: reproduce with focused RED tests; accept only known `#bitcoin-answer` and new `#bitcoin-continue` same-basic-article fragments. Normalize descriptor identity to canonical `#bitcoin-summary` so source-result focus/scroll still match. Unknown routes, hashes and unsafe origins remain rejected.
- [x] Progress agent: add idempotent `markRead(id)` without changing toggle semantics; expose through existing hook. Add `BitcoinNextLesson({id,href,title,final?})` with explicit read-and-next and independent unmarked link; preserve native/modified activation and honest no-JS behavior. Test stale/already-read and blocked storage.
- [x] Topic agent: add browser-free strict origin helpers and `BitcoinTopicLink` / `BitcoinTopicReturnLink`. Only real mapped basic→topic pairs can return; optional original search origin is retained with bounded nesting. Export `translateBitcoinTopicOrigin(current, targetLocale)` for language changes. Test valid seven-locale routes plus malformed/duplicate/cross-locale/unmapped inputs.
- [x] Root: compose new links into basic/topic pages; add focusable `#bitcoin-continue` navigation, related-region optional label and existing BitcoinReadingEntry focus handling. Integrate validated topic-origin translation into languageHref. Cover all added display strings in six foreign dictionaries.
- [x] Root: source integration review, full unit/type/content/locale/static-export checks and deployment dry-run. Native PC/mobile Chrome/WebKit, both themes and seven locales: search→quiz→reread→search result focus, mark/skip/already-read/last lesson, basic→topic→language change→basic continuation→search, direct topic fallback, mobile wrapping and keyboard focus.
- [ ] Root: publish through existing Git-connected Cloudflare flow; confirm public release and repeat the affected representative native flows. Preserve exact original media/share/game assets and close owned previews.

## Review focus

1. Recognizing a reread alias must not loosen search origin validation or change canonical result href used for restoration.
2. Explicit completion must never toggle an already-read lesson off, overwrite newer valid records from another tab, or run on mere visit, skip or modified click.
3. Optional-topic origin must not become an open redirect, accept a guessed unrelated lesson, grow recursively, or displace original search/direct topic navigation.
4. The return anchor must be visible below the current header and keyboard-focusable, retaining nested search context across all seven language choices.
5. New primary/skip controls must remain readable on narrow mobile and in both themes, despite existing global pagination descendant styles.

## Final local evidence

961/961 full unit tests, type/content checks, six foreign dictionaries (2298 strings each), seven-language static export (3388 public files), approved media validation and deployment configuration dry-run pass. Native UI: 10 PC/mobile cases across Chrome/WebKit, both themes and all seven locales; final data-recovery build repeated two full PC Chrome/mobile WebKit search/progress/language cycles. Keyboard Enter, real middle/modified tab opening, skip, already-read and last-lesson flows passed. A separate injected-write-failure two-tab case verifies pending local reads, newer persisted reads, native storage-event refresh, honest temporary-state note and successful merged persistence on next visit/mark.

Independent Codex source review found the failed-write/newer-tab recovery gate and hook-refresh ordering; both were reproduced, fixed and independently rechecked. No remaining findings. No MCP or Claude Code review. Old interrupted/superseded build attempts and complete raw logs remain in ignored test-results; only a verified abandoned owner lock was recovered, after confirming its PID had exited. Public publication/verification follows in the private release receipt.

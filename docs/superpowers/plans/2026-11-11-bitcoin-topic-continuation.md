# Bitcoin topic continuation implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans. Check each deliverable against its observable behavior.

**Goal:** Preserve the original basic lesson across related-topic reading, show completion at the eight-lesson arrival, and connect advanced topics to suitable basics.

**Architecture:** Extend existing strict URL-origin helpers and existing link components. Render a small completion notice inside the focusable topic-list section using the unchanged progress store. Reuse the topic-return fallback to show server-rendered prerequisite links only when there is no valid basic origin.

**Tech stack:** Existing Next.js 16.4.3, React, TypeScript, CSS Modules, seven-language static export.

**Spec:** User-approved three recommendations in the preceding audit; `private-reports/2026-11-11/bitcoin-post-fee-audit.json` contains reproducible paths.

## Constraints

- Preserve approved photos, animation, existing yellow Bitcoin tokens, site structure, search, locale changes, all learning keys/IDs and unrelated game data.
- No MCP proofreading or Claude Code review. Internal source work and native browser verification remain authorized.
- No automatic read marking, new persistent keys, fabricated basic origin, or new dependency/service.
- Continue in the existing feature checkout with no tracked baseline changes; leave unrelated untracked folders untouched.
- Use installed Next documentation, Suspense around URL-reading client hooks, and project `docs/osey-design-quality.md`.

## Tasks

- [x] Add red/green tests for valid multi-hop topic chains, malformed origins, direct/search fallback, language and nested search preservation. Extend origin helper and related-link component with a compact bounded published-edge proof; root wires topic page.
- [x] Add a completion notice inside `bitcoin-topic-list`, visible only when all eight known lessons are explicitly marked. Keep false/temporary saved-state claims out; test incomplete, complete, cancellation and no mutation.
- [x] Add deterministic prerequisite links covering all published topics using existing lesson IDs and names. Integrate as bottom return fallback, keeping valid original basic return and existing group/list/search returns.
- [x] Translate new labels in all six foreign dictionaries. Check complete source catalogue coverage.
- [x] Run full required release checks once after integration. Native browser regression covers PC/mobile, WebKit, seven locales, narrow dark mode, completion arrival, explicit unmark, fresh/no-JS, search plus language plus three topics and return. Check protected asset hashes.
- [ ] Commit scoped changes, use existing production deployment, verify exact deployed commit and repeat focused public checks. Record actual outcomes privately.

## Review focus

1. Later topic may not be directly mapped to the original basic lesson; accept only a valid related-edge chain, without unbounded nested URLs or cycles.
2. Ordinary direct/search topic visits must not acquire a fake back-to-basic history.
3. Changing locale must translate both the current topic and original basic/search routes while preserving search parameters and chain.
4. Completion must be visible below the sticky header at the actual `#bitcoin-topic-list` arrival, and disappear when a read mark is removed.
5. Stored learning state and temporary storage-denied behavior must remain accurate; rendering notices or links must not write records.

## Execution ledger

- Root owns completion, integration, translations, release and native verification. Independent agents own origin-chain helpers and prerequisite component/mapping. A read-only agent checks release workflow.
- Ruling: keep the existing feature checkout rather than introduce a new worktree for this small continuation of deployed work; tracked baseline is clean and file ownership prevents overlap.

## Local verification

- Full runtime suite: 982 passed. New regression tests were observed failing before implementation.
- The first release command stopped on four test-only TypeScript annotations; after correction, typecheck and 27 affected tests passed. Product code was unchanged by this correction.
- Seven-language production export: 2,303 source strings per foreign dictionary, 480 static routes, 3,387 public files; dry-run retained the existing Worker and domains.
- Native Chrome PC/mobile and mobile WebKit: six deep scenarios for four-topic chains, reload/Back, language/search restoration, eight explicit reads, cancellation, direct/search prerequisite entries.
- Both engines, seven locales, 320px light/dark: 14 layout scenarios; two no-JavaScript scenarios. Five protected photo/motion/game/share assets match byte for byte.
- Initial native diagnostics retained: old-DOM assertions needed URL-commit waits; a Korean single-word query has no English matches; separate novice scenarios avoid forcing a hard document replacement while a Next stylesheet prefetch remains pending. These were not product changes.
- Exact-commit publication and post-publication verification are recorded separately in ignored private release receipts.

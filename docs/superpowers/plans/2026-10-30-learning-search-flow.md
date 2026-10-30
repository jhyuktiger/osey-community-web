# Learning and search flow implementation plan

**Goal:** Close the four concrete gaps approved after the live PC/mobile review.

**Baseline:** a6fc418fbbefa3e9153be5e431ff7d521f8b452e.

**Constraints:** Preserve existing design, photos, blue/yellow course branding, search/reading state, beginner path 01→02→05, seven languages and free hosting. No Claude Code review or external MCP proofreading. Use existing source material and distinguish it from confirmed live service policy. Do not introduce new accounts, APIs, dependencies or infrastructure.

## 1. Guide discovery

- [x] Reproduce desktop stage/topic filtering leaving the result count/first result above the sticky header.
- [x] Correct viewport position only after explicit desktop filtering when new results are obscured. Preserve keyboard focus, input editing, mobile disclosure/results action, Back/Forward and guide-return restoration.
- [x] Add a clearly labeled FAQ search link to a nonempty guide query with zero results, preserving the query in the destination. Reuse FAQ intent matching and keep FAQ history/explicit hash navigation intact.
- [x] Test relevant viewport decisions and FAQ query parsing/encoding; verify native mouse/keyboard/Back behavior.

**Ownership:** guide implementer owns GuideLibrary, related focused helpers/tests/CSS, and FAQ query consumption. Root owns dictionaries.

## 2. Home continuation card

- [x] Make the existing large Academy card agree with the existing validated next/resume action for returning readers.
- [x] Preserve the initial server/first visitor card, portrait frame, introductory route context and photo. Do not add a new progress store or mix Bitcoin progress.
- [x] Cover fresh visitor, unread resume, next introductory lesson, guide next step, path completion, full completion and unavailable storage. Reuse the selector and labels already used by Academy.

**Ownership:** home implementer owns extracted home feature component, home markup/styles and relevant home recent-learning integration/tests. Root owns dictionaries.

## 3. Staking conditions

- [x] Add a short source-qualified explanation beside the period selection: principal release in stages over the period differs from ending the whole position early; the supplied headquarters Q&A states early termination before maturity is unavailable.
- [x] Link the existing detailed guide and headquarters Q&A PDF pages 12–13, while retaining current-policy confirmation wording and treating flexible versus fixed-term selection accurately.
- [x] Keep source facts, M multipliers, selection/query/inquiry behavior unchanged.

**Ownership:** root.

## 4. Integration and publication

- [x] Complete six dictionaries for any new short labels, retaining numbers and meaning.
- [x] Run release build, focused internal source review and native Chrome/WebKit PC/mobile acceptance, with representative seven-language layout checks.
- [ ] Commit/push only task files to the existing deployment branch. Verify matching Cloudflare Ready100% identity, then bounded public checks.
- [ ] Record receipts, close owned browsers and stop owned preview server.

Post-commit publication and cleanup receipts live in test-results/learning-search-flow-2026-10-30/.

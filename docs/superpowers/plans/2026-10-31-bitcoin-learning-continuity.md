# Bitcoin learning continuity implementation plan

> For agentic workers: execute the three approved refinements with independent file ownership, then integrate and verify them together.

**Goal:** Let a Bitcoin reader find the next chapter immediately, resume from Home, and distinguish ODYSSEY content counts.

**Architecture:** Keep the existing course data, independent progress store, static localization and styling. Move the single existing chapter navigation beside the article's read control. Replace only the existing Home Bitcoin course link with a small progress-aware link using the same independent store. Qualify the existing ODYSSEY summary label without combining counts.

**Stack:** Existing Next16.4.3 / React19.3 / TypeScript / CSS Modules, seven generated locales, free Cloudflare static hosting.

**Approved scope:** The three recommendations in the preceding conversation, accepted by the user's “진행해”. Existing design quality criteria apply. Use the existing approved execution checkout and connected branch; no new dependencies, services, accounts, photos, fonts, icons or unrelated refactoring.

## Preserve and review

- ODYSSEY progress and its Home feature card remain independent and unchanged.
- Bitcoin records retain their existing key, valid-ID normalization, blocked-storage behavior and cross-tab updates.
- Fresh visitors and server/no-JavaScript rendering retain the existing course-hub link; invalid records must not create arbitrary destinations.
- Returning Bitcoin readers see their valid selected chapter; all-read visitors receive a useful resources destination. The visible label describes the destination.
- Chapter navigation remains present exactly once, with existing previous/next/last-chapter destinations, focus order and source links.
- Long translations at320px, light/dark and PC1440px must remain readable, with blue/yellow roles and approved portrait bytes preserved.

## Task 1 — Bring chapter navigation beside completion

Owner files: `src/app/academy/bitcoin/[slug]/page.tsx` and its `page.module.css`.

- [x] Use the recorded baseline633px mobile read-control→next-link gap and retain its evidence.
- [x] Move the existing single navigation into the article after `BitcoinReadToggle`; use scoped spacing only if needed.
- [x] Keep all source references visible below on mobile and alongside on PC. Preserve every destination and first/last behavior.
- [x] Verify mobile order, gap, keyboard/DOM order, all eight chapters and long-language wrap in the integrated browser pass.

## Task 2 — Home Bitcoin course continuation

Owner files: a small `src/components/home-bitcoin-course-choice.tsx`, Home's import/Bitcoin link only in `src/app/page.tsx`, and focused render tests if needed.

- [x] Exercise fresh, unread visit, marked-read visit, completed, invalid record and translated destination behavior before implementing the new selection display.
- [x] Reuse `useBitcoinProgress` and `selectBitcoinResume`. Do not change or merge stores.
- [x] Retain the existing Bitcoin link's appearance and description for fresh visitors; replace its description with an explicit continuation/title for returning readers.
- [x] Preserve a useful completed state and correct single locale prefix. Do not add a second nested link or duplicate course button.
- [x] Run focused tests. Root owns catalog translations and the combined release build.

## Task 3 — Qualify existing content counts and integrate

Owner files: `src/components/content-library-summary.tsx`, six `src/i18n/messages/*.json`, this plan and the verification record.

- [x] Label the current8 summaries as ODYSSEY summaries and qualify the group's accessible name; retain existing numeric sources and links.
- [x] Add only missing translations for finalized strings, preserving existing entries.
- [x] Review each implementation and the combined diff; complete focused state/localization tests and one `npm run build:release`.
- [x] On a loopback fixture, verify PC/mobile, seven locales, progression states, first/middle/last chapters, sources, search/ODYSSEY smoke, photo geometry and blocked storage.
- [ ] Commit/push only reviewed task files through the existing authorized deployment path. Observe exact-commit Cloudflare Ready100 before a bounded protected public check.
- [ ] Close owned preview/browser resources; report verified results and limits. No proofreading MCP or Claude Code review.

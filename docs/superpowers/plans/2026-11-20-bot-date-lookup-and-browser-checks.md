# BOT date lookup and browser checks

> **For agentic workers:** Execute the two independent tasks below in parallel; root integrates and verifies the final release.

**Goal:** Finish the remaining two approved audit recommendations without changing the site's established design or saved records.

**Architecture:** Keep the published BOT schedule as the sole date source and its native HTML table as the fallback. Add a small client-side calendar lookup to full schedule notices only. Update outdated browser assertions to verify current product behavior rather than old labels or addresses.

**Tech Stack:** Existing Next.js static export, React, TypeScript, CSS Modules and native Chrome/WebKit via Playwright.

**Spec:** The approved remaining audit items and the scoped design below, requested by the user on 2026-11-20.

## Scoped design

- A blank calendar field in the full nodes/computing-power schedule accepts the subscription calendar date shown by ODYSSEY. It returns only the matching published period, allocation date and rewards start date.
- Match only the existing six rows, including November 15 in the first row. Validate actual calendar dates; never infer later cycles, payment completion, account eligibility or a current date/timezone.
- Keep compact notices and source links, all seven languages, no-JavaScript tables, approved imagery/motion, search origins and learning/game storage intact. Do not save or transmit the entered date.
- Root continues on the already authorized feature branch, with explicit file ownership and isolated static build snapshots. Preserve the three pre-existing browser-script diffs and review them before inclusion.
- MCP proofreading and Claude Code review remain disabled at the user's request.

## Review focus

- Every start/end boundary, especially November 15 and December 10/11, must select exactly the published row or report no published schedule.
- Invalid or empty dates must not retain stale results.
- Long translations and native calendar controls must fit 320px and both themes, with keyboard-visible focus and live results.
- Without JavaScript the existing six-row table and source remain usable.
- Browser assertion updates must retain search-origin queries, anchors, return focus and learning checks rather than simply accept any URL.

## Task 1: Bounded calendar lookup

**Files:** New `src/lib/bot-computing-schedule-lookup.ts`, `src/components/bot-computing-schedule-lookup.tsx`, its CSS Module and seven-language labels under `src/i18n/`; integrate in `src/components/bot-computing-schedule-notice.tsx`. Add helper tests and extend the existing notice render tests.

**Interfaces:** Lookup accepts a strict calendar-date string and returns an existing schedule row, invalid input or no published match. Client component accepts serializable `locale` and unique notice `id` only.

- [ ] Write boundary/invalid/future tests, run and observe the missing implementation fail.
- [ ] Implement the pure lookup using existing rows, then the small translated client form and root integration.
- [ ] Run focused tests, locale compile and type checking; verify calendar interactions, source/table fallback and responsive layout in native browsers.

## Task 2: Current browser regression expectations

**Files:** The reproduced stale expectations are in `scripts/verify-home-search.mjs` and `scripts/verify-mobile-menu.mjs`. Preserve the three pre-existing StockFi/readability diffs without editing or staging them. Their search-origin/visible-value checks belong to existing work.

**Interfaces:** Existing browser entry-point environment variables and report formats stay compatible.

- [ ] Reproduce old expectations against the current build, separating stale tests from actual product failures.
- [ ] Preserve the intended behavior assertions while updating current labels, stable IDs and search-origin URLs.
- [ ] Run the affected checks on Chrome/WebKit and report any remaining failure by name.

## Integration and release

- [ ] Review combined diff; run the required release tests, type/content/locale checks and static build once the implementation is stable.
- [ ] Verify PC/mobile on the final local build, commit only intended files and publish using the existing Git-to-Cloudflare path.
- [ ] Confirm the exact deployment and passive live browser flows before claiming completion.

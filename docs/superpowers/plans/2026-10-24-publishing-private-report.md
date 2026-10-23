# Publishing Checks and Private Usage Report Plan

> **For agentic workers:** Execute the approved remaining4–5 tasks. Delegate bounded publishing checks and report verification; keep account reads and report integration with root.

**Goal:** Prevent stale video publishing metadata and provide an honest private summary of actual accepted site activity for ownership review.

**Architecture:** Add a cheap offline validator against the existing Academy catalog and its guide/inquiry/usage/GA4/duration/translation references. Maintain one generated inventory, then render a standalone local HTML report from an explicitly sourced aggregate export. No new public admin route or read API.

**Tech Stack:** Existing Node24/TypeScript scripts/tests, six-locale static Next16.4 site and existing Cloudflare aggregates. No new service/dependency/billing change.

**Spec:** Recommendations4–5 approved by the user's 다음해, after1–3 completed. Preserve current site design and original OSEY portrait, search and learning features.

## Global constraints

- Keep eight stable reading IDs, current seven videos and their real URLs, durations and channel provenance. Derive current video count rather than repeating a literal7.
- Preserve newly integrated remote GA4 changes at dbd9a60; no telemetry/schema/access/consent changes in this task.
- Cloudflare account access is read-only existing Data Studio SELECTs; no synthetic production events, visitor seeds or data changes.
- Reports contain only existing aggregate date/event/fixed content ID/locale/count/cap data. Do not manufacture visitors, conversions, watch time or inquiry delivery.
- Keep actual exports/reports outside public and out of Git/deployment assets; no sharing with headquarters unless separately instructed.
- Existing free deployment service only. No new login, paid analytics, public dashboard, recurring automation or billing change.

## Review focus

- Validate raw source entries before getPublishedVideos can silently drop an invalid URL/episode. Catch mismatched inquiry, usage/GA4 allowlists, provenance, translations and stale inventory.
- Default publishing command is read-only/fails clearly; generated documentation updates require an explicit local --write action.
- Missing export/rows, zero accepted counts, a partial UTC day, capped days and date range gaps remain distinct in the private report. Zero accepted events do not prove zero visitors.
- Treat event dimensions as allowlisted data; strict parsing rejects malformed dates/counts/unknown fields or script markup. HTML escaping, no external asset/network dependency and no inline data execution.
- Report uses real source context and observed date range, marks limits honestly, and remains usable at390/1440 and in print without modifying the public site.

### 4 Publishing consistency

- [x] Add pure catalog validator with negative fixture tests and an offline CLI checking catalog/guide/inquiry/usage/GA4/duration/dictionary consistency.
- [x] Generate one current README inventory block and link current operations/usage docs to it, removing stale six-video assertions.
- [x] Update obsolete release-browser fixedvideo list to derived validated catalog without weakening its UI assertions.
- [x] Add npm run test:content to normal release checks; validate normal source and intentional metadata failures.

### 5 Actual private usage report

- [x] Read existing Cloudflare aggregate tables by SELECT; preserve a sanitized local export with query/source/date provenance. Integrate an already available GA4 summary only if read-only verified and clearly separate its metrics.
- [x] Implement strict aggregate-export parser/summary model, meaningful tests and local HTML report generator, with empty/cap/partial/source semantics.
- [x] Produce actual private report outside deployment assets; verify rendered PC/mobile/print layout and no external network requests.
- [x] Document export and regeneration commands without credentials; keep private data/report excluded from Git and static packaging.

### Final verification/release

- [x] Independent source/data-honesty review; unit/content/typecheck/static/locale/photo checks.
- [ ] Reconcile remote safely, commit task files only and deploy existing branch. Verify exact-SHA Cloudflare success plus passive public PC/mobile checks.
- [ ] Show the local private report and link public website. Do not send reports to other people.

## Execution decisions

- Fast-forwarded clean checkout from3cc8dce to dbd9a60 to preserve concurrent approved GA4 work. No worktree/artifact existed; scope paths are assigned to avoid concurrent file writes.
- No choice of operator or site/channel ownership is assumed; this adds reviewable operating tools for either future arrangement.

## Verified implementation record

- Added scripts-only catalog checks, a generated README inventory and a local report command. No `src`, `public`, `assets`, Worker, route, GA4 or billing configuration was changed relative to dbd9a60.
- Fresh verification: 300 unit tests, `test:content`, TypeScript and complete `build:release` passed. Static export verified 1,620 public files with original images and localization boundaries intact.
- Independent reviewer reproduced and verified fixes for watch/Shorts URL handling, complete action breakdown, invalid source timestamps/calendar dates and private output path/link boundaries.
- Actual read-only export and local HTML were reconciled. Source CSV/provenance and actual counts remain only in ignored `private-reports/`; they are not source fixtures or public assets.
- Chrome and WebKit each checked the actual report at 320, 390, 768 and 1440px plus browser print styles, with no horizontal overflow, runtime errors or external requests. This is viewport emulation and print CSS verification, not physical-device or paper pagination testing.
- Existing deployment branch and remote match dbd9a60 before integration. Exact commit/build and final passive public checks will be recorded in ignored `test-results/publishing-private-report/` after publishing.

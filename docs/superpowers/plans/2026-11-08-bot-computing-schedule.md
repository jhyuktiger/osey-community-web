# BOT computing-power schedule notice

Implement the user-supplied ODYSSEY[2026]005 notice dated 2026-11-08 using the existing Next static-export and seven-locale UI. Preserve the approved portrait/motion, navigation, search origins, reading progress, and original benefit-adjustment history. No MCP wording or Claude Code reviews.

## Source and decisions

- Copy the supplied JPEG without editing; link it as a Korean original, opening in a new tab.
- The first subscription period includes November 15. The six source rows end on November 15, November 20, November 25, November 30, December 5 and December 10, 2026.
- Distribution follows each period end by one day; reward accrual begins the next day. Subsequent periods follow five-day cycles. Do not calculate or invent more rows, cutoffs, time zones, actual disbursements, returns or eligibility.
- This notice clarifies BOT timing; keep the separate 25% → 20% policy and its postponed November 8 effective date intact.

## Implementation

1. Pin the six exact ISO-date tuples and source identity in `src/data/bot-computing-schedule.ts`, with source-semantic tests. Update existing computing-power/node guides and the current timing FAQ; retain the October source JSON as history. Keep the existing 20 guide and 90 FAQ identities.
2. Add a typed seven-locale notice with source date, short first-period summary and six-row disclosure on nodes. Use a full schedule in the computing-power guide and compact references in other relevant guides, Academy lesson 05 and the timing FAQ. Reuse tokens, separators, native disclosures and readable table layout. No home-hero expansion or media changes.
3. Translate new editorial data into the six foreign-language dictionaries; labels have their own typed locale map. Verify the inclusive first date, all month-boundary dates, Korean source labeling, and the distinction between computing-power distribution and reward accrual.

## Verification and release

- Run meaningful new data/render tests, the existing postponement tests and the standard release gate (content, full tests, type check, translations, isolated static export).
- Native Chrome and WebKit: PC/mobile, narrow seven-locale layouts, light/dark, disclosure/source keyboard access, no-JS availability, existing node comparison, search discovery/return. Use isolated DNT/GPC contexts; block writes, telemetry and external media.
- Verify the exact source asset hash and approved portrait/motion hashes. Stage only task files; publish through the existing branch and wait for Cloudflare. Confirm actual public content and native core behavior before reporting deployment.

## Review focus

- “Before November 15” must never exclude November 15.
- November-to-December rows must preserve their year and day, with distribution and accrual in separate columns.
- An old October FAQ answer must not masquerade as the current schedule; the dated supplement must have its own source.
- Long translations and enlarged text must wrap without losing dates or horizontal page overflow.
- Deep links, source new-tab behavior, current search return and reading state must survive the new section.

# Beginner search, guide discovery and reading continuation

Baseline: `7d389fe`, 2026-11-09. The user authorized recommendations 1, 2, 3 and 5, excluding game changes. Existing design, approved portrait/motion, seven languages, search return, learning state and game records remain the preservation requirements. MCP wording review and Claude Code review remain paused.

## Changes

- Complete everyday questions such as `가입 방법` and `뭐하는 곳` resolve to existing signup/project destinations. Each of the six other locales has native signup/purpose phrases. Expansion remains bounded to complete recognized intents; the shared token matcher and unrelated queries are unchanged.
- Guide queries in recommended order prioritize intended guides, titles and topics before body-only matches, retaining catalog order for ties. Empty queries and explicit date/title sorts retain their previous order. Bitcoin queries offer a separate localized Bitcoin-learning destination without merging its lessons into guide identities or bookmarks. Query, filters, sort and return state remain intact.
- Reading mode has a compact continuation after its core summary, before sources and optional detail. It reuses canonical topic context: the beginner reading route is 01 → 02 → 05 → participation checklist. Video order remains distinct. Full lesson footers, citations, checks, progress and default/topic routes remain available.
- Home and Start entry launchers first open the same written three-step overview in all seven languages. No video is mounted before explicit selection. The related recording retains its actual topic, duration and audio language; the seven-topic library stays video-first. Existing 49 localized recordings are unchanged. No new foreign-language general walkthrough is claimed or generated.

## Verification

Final `npm run build:release` exited 0: **822/822 tests**, TypeScript, all six foreign dictionaries covering **2,284 source strings**, approved-media guards and **3,351-file static export**. Isolated snapshot: `odyssey-preview-bIThBH`. The original `.next` build and AGENTS file are unchanged.

Native testing reproduced a same-page Start focus defect: Next Link updated the hash but did not emit the native hash event used by destination focus. The URL was correct and the heading was visible, but focus remained on the document body. A native anchor emitted the event and focused the heading. Same-page overview steps now use native anchors; cross-page steps retain framework navigation. A failing actual-component assertion was retained before the fix, then passed with the unchanged expectation. Initial browser failure reports are preserved separately.

Private evidence is retained under `test-results/search-learning-entry-2026-11-09/`. Native matrices cover Chrome and WebKit, 320/390/430px mobile and 1440px desktop, seven languages, light/dark, keyboard/focus, actual search/guide/Back flows, beginner reading continuation, overview/media selection and game-return preservation. Local final reading reports and subsequent production receipts are recorded there. Browser viewports are not physical-device, screen-reader, native-speaker or novice-participant research. External APIs, telemetry, mutations and tutorial playback are blocked in isolated contexts; media identity is verified from the mounted source/poster/labels rather than claimed as human listening.

Local results: each engine passed **89/89** home/layout/return checks and **8/8** search/library groups. After the hash-anchor fix, each passed **24/24** reading/entry groups, including same-page query preservation and heading focus. Both final reading reports have no application runtime errors. The preceding home and search checks remain valid because the final fix only changes same-page written-overview anchors, which the final reading matrix covers.

Independent local preservation checks matched all **25 game files**, both `public` and exported `out`, against manifest SHA-256, sizes and file lists. The home still variants and silent loop match approved provenance in both locations. No game or home-media file changed relative to the baseline. Production asset hashes and bounded public browser flows are required after publication; the local build alone is not publication evidence.

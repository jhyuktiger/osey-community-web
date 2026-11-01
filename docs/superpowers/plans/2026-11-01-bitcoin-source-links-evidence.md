# Bitcoin source-to-reading links and section evidence plan

**Goal:** Complete approved remaining priorities4–5 after e509ca5: return from source cards to actual OSEY teaching; verify custody/energy/policy explanations against precise primary-source sections.
**Architecture:** Derive reverse links from existing8starter+18topic sourceIds. Add small optional section evidence for three reviewed guides, rendered with native details in the existing topic page. Keep stable source IDs/baseURLs, separate learning state, existing language labels and static export.

## Constraints and choices

- Preserve design/photos/dividers/blue-yellow/7locales/search/progress/free existing hosting and deploy branch. No dependencies, tracking expansion or financial/contact actions.
- MCP wording and Claude Code reviews remain paused. Primary web research and internal Codex review are permitted.
- Source cards with one explanation show a direct named link; multiple explanations use one closed native details control with all actual linked lessons. No invented associations or alphabetical filter system.
- Evidence model: src/data/bitcoin-study-evidence.json; each entry `{ slug, checkedAt, sections: [{ section, references: [{ sourceId, fragment?, locator }], note? }] }`. Section is zero-based. Locator is an exact original-source heading/location string, retained in its source language. Notes, if needed, are honest Korean scope labels translated in6dictionaries.
- Only observed fragments allowed. Existing publisher/baseURL allowlist stays exact; add six observed primary fragment URLs explicitly if necessary. No generic publisher/hash allow-all.
- Nine teaching sections in3guides receive optional closed evidence details with direct source links, original-language labels, locator and review date. Related sources are not a blanket certification of every sentence or current law. Other15guides do not get empty placeholders.
- Factual edits limited to research-supported energy/policy precision and optional custody definition clarification. Keep numerical examples accurate; no fresh price/emissions/holdings numbers or legal/investment advice.

## Task1 — Reverse source-to-reading navigation

- [x] Add `bitcoinSourceReadings(sourceId)` helper in new src/data/bitcoin-source-reading.ts deriving stable `{ title, href }` list from actual starter/topic relations, anchors bitcoin-summary/topic-summary.
- [x] RED→GREEN tests for one/many/unknown sources, duplicates and unrelated lesson exclusion.
- [x] Resource template/CSS shows direct single link or folded multi-link list; min44px, keyboard visible focus and wrapped titles; noJS works. Keep all30original links/languages/purposes/dates.

## Task2 — Primary evidence and careful copy

- [x] Research custody Bitcoin.org/BIP32/BIP39; energy Cambridge/developer; policy dated SECstatement/WhiteHouseEO. Record exact headings/verified fragments and supported/derived/advice boundaries.
- [x] Add optional9section evidence records, validate slug/index/sourceId associations and source anchor safety. Make minimal supported wording fixes.
- [x] Translate changed prose/notes and navigation/evidence UI copy across6foreign messages dictionaries; preserve old keys/data IDs/source associations/state.

## Task3 — Integrate and publish

- [x] Render collapsed per-section original-source details; language cues before opening, scoped metadata styles and exact permittedURLs; meaningful RED→GREEN rendering/safety checks.
- [x] Update actual-template test fixture to load new real helper; keep fallback/source-language tests genuine.
- [x] Fresh internal review, final build:release,7locale native Chrome/WebKit narrow/desktop/light/dark/noJS/search/history/state/photo checks. Do not repeat unrelated suites.
- [ ] Commit only task files, push authorized feature branch, exact-commit Cloudflare Ready100gate, public verification/screenshot/receipt. No PR/newservice/token/plan change.

## Review focus

Reverse links must reflect actual source IDs and include original starter relationships; folded choices must be reachable without JS. Evidence must not link unverified fragments or label dated policy as current worldwide law; derived advice should be identified. Strict allowed URLs and cached-body/live-availability distinction remain intact. All new strings must localize without changing English original-section locator text. Preserve keyboard reading entry and original independent8lesson/ODYSSEY state.

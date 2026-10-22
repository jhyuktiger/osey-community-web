# Academy and Policy Layout Implementation Plan

> Execute the two independent UI tasks with isolated file ownership, then root review, release build, Chrome/WebKit verification and the existing Git deployment. The user approved audit recommendations4–5 and explicitly requested implementation/deployment; no additional design approval is needed.

**Goal:** Reduce repeated Academy video titles and repeated policy-date labels while preserving actual content, media identity and reading behavior.

**Architecture:** Keep existing static Next/React components and CSS modules. Use existing stable lesson/video data and six-locale labels. No new dependencies, assets, APIs, credentials or hosting changes.

**Spec:** User request in chat; DESIGN-IS-2026-10-22/03-verdict.md items4–5 and 01-evidence.md E4–E5. Continue feat/odyssey-osey-community-mvp from17582fb, preserving unrelated audit folders.

## Global constraints
- Preserve the approved seal-over-palm OSEY WebP and fallback, eight reading IDs, five actual video IDs/publication order, search matching, filters/return context, reading/bookmarks, topic paths and immediate video loading.
- Preserve ivory/blue tokens, restrained editorial layout, six locales, light/dark themes, visible keyboard focus and44px mobile actions.
- Policy facts remain two separate25%→20% computing-power benefits, new nodes from2026-11-01, announcement2026-10-16, other rules unchanged, and applicability disclosure. Do not imply a cash return or individual eligibility.
- Browser QA uses DNT/GPC and RUM suppression. No synthetic production usage/presence events.

## Task1: Compact Academy reading-row video identity
Files: src/components/academy-library.tsx; src/components/academy-rows.module.css; a small localized episode label module if needed; scripts/verify-academy-policy-layout.mjs Academy cases owned by root after integration.

Interface: A noninteractive compact episode indicator uses the actual videoEpisode/publication membership, not the stable reading ID. The surrounding AcademyResultLink retains reading summary URL and safe filtered return.
- [x] Root records baseline repeated full titles and mobile row heights before implementation.
- [x] Replace repeated full videoTitle in reading rows with localized compact EP connection text; keep all actual titles in the five published-video rows and in search indexing.
- [x] Include useful episode description in row accessibility without nesting links. No extra video CTA, filter, progress system or renumbering.
- [x] Verify correct mappings01→EP01,05→EP02,03→EP03,04→EP04,06→EP05; no indicators for02/07/08. Check320/390/1440, long translated labels and reading/filter/manual progress behavior.

## Task2: Compact policy comparison and visible original metadata
Files: src/i18n/node-policy-comparison.tsx; src/i18n/node-policy-comparison.module.css; src/i18n/node-policy-comparison-labels.ts. Keep src/data/node-policy.ts unchanged unless there is a genuine data omission.

Interface: Existing NodePolicyComparison({locale,id,compact}) and data-policy-source attributes/anchor URLs remain. Current policy facts stay visible and searchable in a semantic comparison.
- [x] Root records baseline date repetition and mobile heights before implementation.
- [x] Show effective date and new-node applicability once as shared context, with two concise before/after rows and clear old/new column labels at every width. Dates must not repeat in each rate cell.
- [x] Preserve notes and native collapsed applicability details; group original notice date and visible Korean-language/image/new-tab metadata with the source action. Metadata must be visible before opening, localized in all six page languages.
- [x] Verify25/20 values and scope, source link/analytics marker, keyboard disclosure and new-tab destination at320/390/1440, light/dark, both /nodes and /guides/update-check hosts.

## Review focus
1. Compact EP labels reflect publication order; reading numbering/storage/search aliases remain intact.
2. Reading rows keep filtered return and #lesson-summary; published links keep player entry.
3. Source metadata is genuinely Korean PNG information, with rel=noopener noreferrer; no invented PDF/translation.
4. Before/after comparison remains understandable when wrapping in Spanish/Japanese at320px and with JavaScript disabled.
5. Mobile compression reduces redundant height without tiny typography, clipped text, hidden policy facts or extra interactive surfaces.

## Release
- [x] Independent source review and restrained visual polish.
- [x] npm run build:release; targeted Chrome/WebKit six-locale responsive/static/functional regression and screenshots. Run browser engines sequentially to avoid known parallel prefetch bookkeeping noise.
- [ ] Exact-scope commit/push; confirm Cloudflare success; opted-out public PC/mobile smoke and report.

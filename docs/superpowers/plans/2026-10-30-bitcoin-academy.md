# Bitcoin Academy Implementation Plan

> Use subagent-driven-development with independent content, UI/progress and integration ownership; parent owns integration and native/public verification. The user approved the preceding proposal and asked to proceed; no repeated approval gate.

**Goal:** Publish eight original Bitcoin beginner lessons and a source library within OSEY Academy while preserving the ODYSSEY course.

**Architecture:** Dedicated static routes under `/academy/bitcoin`, stable `btc-*` identities and isolated device-local progress. Reuse the existing brand, portrait, typography, rows, links and native disclosures. Integrate optional Bitcoin data into search and explicitly allow only its educational routes in indexing.

**Tech stack:** Existing Next16.4.3 static export, React19, TypeScript, CSS Modules and six-dictionary/seven-language compiler. No new runtime dependency, paid service, wallet, API, account or form submission.

**Spec:** User-approved chat proposal: independent Bitcoin course; initial eight lessons plus advanced-source library; original accessible explanations/examples/self-checks with verified primary sources; preserve current design/OSEY image/search/learning. Claude Code and MCP content review remain disabled.

## Global constraints
- Keep all eight ODYSSEY IDs01–08, nine videos, existing progress/bookmark/history keys, beginner01→02→05 and source facts unchanged.
- New slugs:money-and-trust,what-is-bitcoin,blocks-miners-and-nodes,wallets-and-keys,transactions-and-fees,lightning-payments,risks-and-scams,reading-and-verifying. IDs are `btc-` plus slug.
- Bitcoin content is original prose/examples informed by primary Bitcoin/Lightning sources. ATOMIC is an attributed external community-library link; no third-party paragraphs, images, books, translated PDFs or source-site curation are imported. Source rights remain with their authors; do not grant a new license over this site's code/artwork/original text.
- No price forecasts, guaranteed returns, product sales, real-key input or transaction execution. Distinguish protocol facts from opinions and product-specific services.
- Current project branch is clean and already connected to the approved Cloudflare service. Reuse it; exclude historical untracked audit folders. Publication uses the existing free service only.

## Review focus
- Unknown/old/cross-course IDs and denied/quota-exceeded storage must not corrupt either course or block reading.
- Locale changes keep stable Bitcoin progress identities; static nested routes and source links must remain correct in all seven locales.
- Bitcoin articles must never inherit ODYSSEY V5/Q&A source widgets or claim unpublished Bitcoin videos.
- Search quiz distractors/incorrect answers must not appear as decontextualized factual previews; EP searches retain only the existing published-video catalog.
- No fabricated completion, visitor, financial or source-validation claims. Self-check is optional and manual read marking stays separate.

## Task1: Content and six translations
Owner:content worker. Files:src/data/bitcoin-academy.ts, six src/i18n/messages/*.json, assets/content/bitcoin-source-register.json.
Interface:BitcoinLesson{id,slug,title,summary,minutes,sections:{heading,paragraphs:string[]}[],example,check:{question,options:string[],correct:number,explanation},sourceIds:string[]}; BitcoinResource{id,title,publisher,url,description,kind:'official'|'community',checkedAt,rightsNote}. Exports:bitcoinCourseTitle,bitcoinLessons,bitcoinResources.
- [x] Verify primary URLs and the factual basis; record check date and link-only rights/provenance.
- [x] Write eight short original lessons, examples and checks; community material remains an external reference.
- [x] Translate all new data/UI strings in six dictionaries without changing IDs/URLs/numeric facts; verify coverage/percentages.

## Task2: Dedicated UI and isolated learning state
Owner:UI worker. Files:src/app/academy/bitcoin/**, new bitcoin-* components/styles,src/lib/bitcoin-progress.ts,tests/bitcoin-progress.test.ts; src/app/academy/page.tsx only adds quiet course navigation.
Interface:device key `osey-academy-bitcoin-progress-v1`; state{readIds,lastVisitedId,storageAvailable}; store subscriptions,visit,toggleRead and stable SSR snapshot. Read only valid `btc-*` IDs; no existing ODYSSEY storage access.
- [x] RED tests:unknown/numeric IDs, malformed data, storage failures, read toggles and resume behavior.
- [x] Implement hub,eight static article routes,resources page and isolated progress. Reuse OseyPortraitImage; no new generic card system.
- [x] Provide optional checks, explicit read marking,previous/next and list return; source notes use Bitcoin resources only.
- [x] Keep no-JS core lessons/navigation/source access; verify denied storage gives a memory fallback and honest visible note.

## Task3: Search, source invariants and educational indexing
Owner:integration worker. Files:src/lib/global-search.ts,global-search.tsx,search-page-content.tsx,src/lib/indexing-policy.ts and targeted new tests.
Interface:createSearchIndex optional object props bitcoinLessons?/bitcoinResources?, default absent. New Bitcoin result kind remains Academy with stable ID/courseLabel, readingHref only; no videoHref/episode. Include factual body and primary-source metadata, exclude quiz text/answers.
- [x] RED tests for Bitcoin discovery,legacy fixture identity,course labels,no Bitcoin EP/no quiz distractor search,ten exact new indexable paths.
- [x] Inject actual Bitcoin data only in both search UIs; preserve query/Back/keyboard/touch/preview logic and24-match cap.
- [x] Allow hub/resources/eight slugs only; keep original participation/private/preview indexing restrictions.
- [x] Validate catalogue8/unique slugs/IDs/resolved HTTPS sources and factual boundaries without copy snapshots.

## Parent integration and publication
- [x] Capture original static home/Academy/search/progress baseline and new-route404 before rebuilding; keep artwork/identity evidence.
- [x] Inspect actual diffs and factual/source composition; ordinary internal integration review only, no Claude/MCP.
- [x] Run full release/content/unit/type/locale/static checks. Ensure old publication inventory stays8/9 and new course inventory is separately8.
- [x] Native Chrome/WebKit:PC1440/mobile390/320,all course routes,course switching,search/Back,read/resume/check behavior,storage denied/no-JS,seven languages,dark/reduced and sources/branding. Preserve first failures and distinguish fixtures from product issues.

Publication protocol:commit/push only verified files to the existing service; read exact Cloudflare commit/version Ready100%, then verify public behavior before claiming completion. Store receipts and screenshots under test-results/bitcoin-academy-2026-10-30/. Stop only the owned local server afterward.

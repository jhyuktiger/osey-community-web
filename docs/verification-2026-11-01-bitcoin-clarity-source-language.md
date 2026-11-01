# Bitcoin clarity and source-language verification

Scope approved: first3recommendations from the 2026-11-01 audit, starting at `dbedd19`. Existing feature/deployment branch and Cloudflare service remain in use.

## Delivered behavior

1. The Bitcoin hub accepts only its5real group fragments in the existing reading-entry helper, focuses the actual group after route/native scrolling and shared Header focus, measures sticky-header clearance, and restores every touched inline margin. Same-page selections, URL/query checks, bounded navigation wait and user-input cancellation remain intact. Existing summary/answer/topic-list handling remains.
2. Three new topic guides explain UTXO/input/output, layer2 and custody terms in short paragraphs. Six replacement/additional teaching strings have all6translations. Other15guides and all18IDs/slugs/summaries/examples/checks/sourceIds/related relationships are unchanged.
3. All30existing references have observed original-language metadata (29English,1Korean with someEnglish). The17generic new-reference descriptions are now specific original reading-purpose summaries. Starter/topic sidebars and reference catalogue display language/purpose before opening links; missing metadata has an explicit localized unknown cue. Existing13descriptions,30URLs/titles/publishers/rights/checkedAt values remain unchanged.

No image/layout/globalHeader/search/progress/dependency/analytics changes. Original8starter progress remains separate from18free-reading topics and ODYSSEY/video/bookmarks. No external wording MCP or Claude Code review.

## Source evidence and boundaries

Private evidence: `test-results/bitcoin-clarity-2026-11-01/task3/language-evidence.json` and `.md`, with exact primaryURLs, body observations, tool crawl-cache labels and scope limits. All30destination bodies observed; no guessed language based on translated titles. English applies to the linked My First Bitcoin repository root/README, not all multilingual child resources; mixedKorean/English applies to the ATOMIC root, not every descendant. Whitepaper first-page text was inspected. No books/thesis PDFs were downloaded or imported.

This language/purpose pass does not represent an exhaustive factual/legal audit or migration of ATOMIC/X/books/PDFs. Source descriptions identify reading purpose and attribution, not endorsement. Per-source cached extraction does not certify current live HTTP/redirect status. Priorities4–5 (reverse source-to-teaching links and deeper exact-section factual review) remain outside this batch.

## Tests and review

- Task1: actual helper behavior tests expanded from8to19;7new failing cases observed before the fix, final19pass. Extra bounded-wait/unknown-hash/cancellation cases retained.
- Task2:15unchanged guide objects, all protected guide fields, every previous dictionary value and new translation coverage checked.24newkeys per foreign locale:6teaching,17purpose,1unknown;144localized values total. Existing12catalogue/search tests plus content check passed.
- Task3data: metadata regression failed before implementation, focused data/catalogue tests10pass. Protected30source fields and old13purposes verified against baseline.
- Actual source-render tests:3failing behaviors observed before UI changes, then3pass; cover all3templates,7locales, fixed original language versus page language, and unknown fallback.
- Fresh internal Codex review: all3tasks specification/code-quality PASS; independent23focused tests passed. No actionable defects. This was not Claude Code or external MCP review.
- Final `npm run build:release`:577tests passed,0failed; typecheck passed;6foreign locales cover2083used strings; approved portrait/reference bytes/hashes/dimensions preserved;3149public files/471HTML exported. `out/` is the validated build.

Development logs distinguish intermediate failures: source-data worker ran the whole suite before UI integration (574/577; the3then-pending display tests failed). First integrated release passed577tests but failed typecheck on the new test harness's generic `translateData` return type; an explicit shape-preserving fixture assertion corrected it. `integration/release-final.log` is the final successful release authority, not those earlier logs.

## Native and publication receipts

- Native Chrome156.0.8078.76 and WebKit27.2:34cases passed,0failed,0runtime/HTTPerrors.28full flows cover7locales×320/1440×2engines, plus6noJS cases. All5group selections keep focus in the destination; top breadcrumb return/nextTab no longer jumps to hub top. Source language/purpose checked across all30cards and starter/topic surfaces. New paragraphs reflow, same-page/source search and browserBack work; seeded original Bitcoin/ODYSSEY/bookmark state remains independent. Metadata is14px at320and13px desktop.
- Four additional actual keyboard-Enter cases (2engines×320/1440) passed: visible3pxgroup outline, nextTab inside group, query context retained. Root visually inspected Korean320light/1440dark source regions and Spanish320catalogue.
- Final native receipts: `qa/results.json` (34) and `qa/keyboard-results.json` (4). No harness failures occurred in these native runs. Owned contexts/static servers closed successfully.

Exact-commit Cloudflare/public results are retained in `test-results/bitcoin-clarity-2026-11-01/`. `completion-receipt.json` is the final post-publication authority once created. Do not interpret local validation as deployment completion.

QA blocks off-origin/API/telemetry/mutations, sets DNT/GPC and uses ephemeral synthetic progress. No form/email/wallet action or real usage event is sent. Browser contexts and temporary static servers close in awaited `finally`. Native viewports do not constitute physical-phone, native-speaker or recruited-beginner testing.

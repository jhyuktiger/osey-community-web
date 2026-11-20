# Sitewide scroll simplification

**Request:** Reduce excessive scrolling and complexity across Home and the other OSEY pages while preserving approved design, imagery/motion, navigation, search and saved learning/game records.

**Evidence:** Native baseline at 390px: Support6821px, About6600, Bitcoin hub6329, Home5779, Academy5620; ES Support8005 and About7896. Main causes are fully expanded supplementary catalogs and repeated destinations, rather than repeated prose. Baseline evidence is in `/private/tmp/osey-scroll-baseline/`.

## Design

- Keep primary actions, main article paragraphs, comparison/selection controls, participation caveats and next-reading actions visible.
- Use a consistent native disclosure for secondary catalogs and long supporting explanations. Titles, counts, all original content and IDs remain in server HTML.
- Add an opt-in fragment reveal helper: direct links, same-page links and history to a folded descendant open its ancestors and restore visible focus without changing URLs or storage. Ordinary menus/dialogs remain untouched.
- Home keeps the approved hero/photo, search, recent learning, latest updates, game/beach entries and two course choices. Fold the duplicate full-video list and consolidate lower ecosystem/participation/contact material into a secondary disclosure.
- About keeps overview/ecosystem and recent StockFi/Dubai links visible; fold its deep OneAI/economic/roadmap material together, preserving the topic links.
- Academy keeps the reading library and primary resume/video actions; fold its alternative full video catalog and compact the added StockFi promotion. Bitcoin folds advanced groups and resource descriptions; reading bodies and next/read/return controls remain visible.
- Support shows question titles first rather than long closed-answer previews, and folds the tutorial catalog. Nodes and staking fold only supplementary explanation/preparation blocks; selected conditions, BOT lookup and official actions remain visible.
- Guides stay search-first without new pagination or hidden saved rows. Fold only the long BOT source table where the date lookup already provides the selected answer.
- Moderately reduce shared section/intro spacing; preserve type size,44px touch areas, existing dividing lines and all7 languages/themes. No new imagery, dependencies or tracking.

## Ownership

- Root: disclosure primitive/reveal helper, shared spacing, Home and About.
- Learning implementer: Academy/Bitcoin list/resources/supporting sources, compact reading update option, computing-power BOT table.
- Participation implementer: FAQ closed previews, Support tutorials, Nodes/Staking supplementary sections.
- Browser worker: before/after measurements and native PC/mobile acceptance, direct-fragment/history/keyboard/records and language/theme checks.

## Verification

1. Reproduce excessive length and missing compact disclosures against the current baseline.
2. Verify collapsed default and keyboard expansion, plus automatic opening for existing anchors/direct-entry/history, without focus stealing.
3. Measure before/after page heights in identical viewports and inspect representative screenshots. Treat full core reading/result inventories as purposeful, not failed compression targets.
4. Run relevant search/reading/notice/state checks and the required release suite, locale/type/content/static build checks.
5. Commit only intended changes, publish through existing Git/Cloudflare, verify passive live flows.

MCP proofreading and Claude Code review remain disabled. Three pre-existing unrelated browser-script diffs remain untouched.

## Completed verification

- Integrated the concurrent beach release `ce1097a` without overlapping product edits. All1,986 tests, TypeScript, content inventory, approved media and public static-export checks pass.
- Native Chromium:47PASS and4explicit pre-existing hash-history limitations; WebKit:51PASS. No runtime errors. Tested390/1440px,320px long-language layouts, light/dark, all7 languages, no-JavaScript manual expansion, direct fragments, keyboard focus, search return and seeded game/learning/bookmark records.
- Fresh390px KO page heights: Home5779→3092(-46%), About6600→3666(-44%), Bitcoin6329→3872(-39%), Support6821→4619(-32%), Academy5620→4649(-17%), Nodes5078→3970(-22%), Staking4683→3403(-27%). Main article paragraphs and searchable guide inventories remain available without folding the core reading.
- Supplementary disclosures retain original fragment IDs. Home/Academy published-video headings use one shared heading instead of a repeated inner heading.
- Fixed WebKit history regression: capture-phase popstate marking runs before router effect cleanup, so opening a folded target does not overwrite native reading offsets. Same-page and cross-page Back preserve the extra300px in all4WebKit cases.
- Remaining inherited limitation: baseline03c77ac already returns some Chrome hash-history entries to their heading, losing an extra300px within the section. The new browser test reports these4cases as KNOWN_BASELINE rather than claiming exact-position restoration. Search return and saved learning/game data are separately verified.
- Local evidence: `/private/tmp/osey-scroll-release-chrome/report.json` and `/private/tmp/osey-scroll-release-webkit/report.json`; integrated build/test/type/content logs use `/private/tmp/osey-scroll-integrated-*`.

## Public release verification

Application revision `0ceeeab0de9f06a77d8e552e23e06f97da672814` deployed successfully through Cloudflare Workers Builds. Passive public checks preserve DNT/GPC, block API/media/external requests and leave user records untouched.

Public combined coverage is47PASS+4KNOWN_BASELINE on Chromium and51PASS on WebKit, with no runtime errors. Initial full-run evidence is retained: one Chrome hydration-ready timeout and three WebKit programmatic-scroll precondition failures. Affected cases were rerun using real pointer/wheel input and a15s public initialization allowance; strict300px movement and history-offset assertions remain. Combined evidence references each original report and focused rerun at `/private/tmp/osey-scroll-live-coverage-union.json`; it is not a fabricated clean full rerun.

Independent rapid-traversal probe: a mobile WebKit Back immediately after a same-page fragment jump can return300px toward the heading, with no new helper focus/scroll invocation. Once destination rendering settles, all4independent actual-input history checks preserve position. Normal tested flows pass; exact restoration during rapid native Back is not guaranteed. No speculative product patch was added.

# Participation checklist — 2026-10-25

The user approved the remaining priority4: direct explanation/resource links for the participation checklist, preserving design, OSEY portrait, search and learning, with PC/mobile verification and publication. The future operator after acquisition remains unknown. No account, payment, paid plan or infrastructure work is included.

## Behavior and source scope

Five original checklist topics now have six concrete guide actions. Existing duplicated general guide links beside the list were removed; the official-site action and source/current-condition note remain.

| Checklist item | Direct explanation |
|---|---|
| Address/operator | wallet-check section1 — compare the service address and operator-provided guidance |
| Network/payment/fee asset | wallet-check section2 — distinguish wallet, network, payment asset and fee asset |
| Referrer application/change | signup-guide section4 — check whether required, when applied and whether changes are permitted |
| Subscription/education/maintenance | signup-guide section5 — confirm education/eligibility, subscription start/end and expiry conditions |
| Withdrawal/fees/early exit | rewards-and-withdrawals section2 for transfer assets/network/costs; staking-howto section1 for early release and maturity |

Referral and education verification paragraphs were added because existing guides did not explain those checklist questions. They are questions to confirm with the current official service, not newly asserted platform policies. The signup guide revision date is2026-10-25. Original source facts, numbered sections1–3, video IDs and portrait files remain unchanged.

Guide top/bottom returns use a known checklist item and matching published guide/section to return to the originating row. No arbitrary return URL or new persisted state is accepted. The existing library/from helper and learning-topic wrapper retain their behavior. Unsupported/mismatched/conflicting context uses their existing fallback. The raw helper rejects nonliteral queries; React's query canonicalization can normalize a known encoded ID before that helper, still yielding only the bounded fixed return.

## Verification

- RED: previous public export had0 annotated item links instead of5. Meaningful model validation tests also failed before implementation, then passed.
- `npm run build:release`: PASS352 unit tests, catalog, TypeScript, five dictionary validations/1,263 source strings, six-language static output1,615 public files, original-image and deploy exclusion checks.
- Focused model/library continuity suite23/23. Tests execute the actual locale compiler and generated helper/data in all five foreign locales; all six deep links, fixed returns and original library conditions are checked.
- Chromium156 and WebKit27.2: accepted16/16 scenarios per engine, errors empty. Matrix includes all6locales390px, KO1440 light/dark and390dark, ES/ID320. Actions have44px touch targets and no horizontal overflow. Checked actual guide navigation, all6section links and exact-row returns, history, context rejection/library independence, language switch, search/bookmark/read-state and original portrait hash. No-JavaScript native guide links and browser-back also work; enhanced context return requires JavaScript.
- Initial harness issues were corrected, with no product change: same-document fragment navigation legitimately has no document response; a learning return selector matches both top/bottom. The three affected KO scenarios were repeated successfully on both engines. Original logs plus merged accepted receipts remain under `test-results/participation-checklist/`.
- Root inspected actual KO390, KO1440dark and ES320 captures. Independent read-only source review found no material issue.

Public acceptance follows the exact-SHA Cloudflare deployment and is recorded separately in the ignored evidence directory. This document records local verification rather than a prospective production success. Active regression requires loopback with telemetry/media/non-GET actions blocked; public checks use passive GET/HEAD with DNT/GPC. Mobile means viewport emulation; no physical-device or unassisted-human comprehension study is claimed.

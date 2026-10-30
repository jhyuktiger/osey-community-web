# Bitcoin Academy — verification2026-10-30

## Scope

The user approved a separate Bitcoin beginner course within OSEY Academy. The baseline is2266a66496138889b64ff726762c597da2b65d51. This release adds eight original reading lessons and thirteen external references, not a reproduction or translation of the linked ATOMIC curriculum. Its source register is `assets/content/bitcoin-source-register.json`.

The course covers money/trust, Bitcoin, blocks/miners/full nodes, wallets/keys, transactions/fees, Lightning, risks/scams, and verification of source material. Each lesson has a short explanation, an original hypothetical example, an optional self-check, previous/next navigation and manual read marking. Sources use their actual publisher names; a primary technical source does not imply a central Bitcoin authority. The community library is an attributed external link with a qualified rights note. No external paragraphs, graphics, books, PDFs or translated curricula are imported, and no new license is granted over the site's original work.

The course has dedicated static routes and stable `btc-*` identities. Device-local progress uses `osey-academy-bitcoin-progress-v1`, with a memory fallback when storage is unavailable. The existing ODYSSEY progress/bookmark/history identities, eight guides, nine published videos, beginner order and source facts are retained. Existing Academy adds a quiet course switch; the home layout and approved OSEY portrait bytes are unchanged.

Search integrates factual lesson content and reference metadata, distinguishes the Bitcoin course, and opens its reading summary. It excludes quiz questions and answer options so incorrect distractors cannot appear as factual previews. Existing video/episode searches retain the published ODYSSEY catalog. Ten exact educational paths join the existing indexing allowlist; restricted participation/private/preview paths remain excluded.

Seven languages use the existing translation compiler and stable cross-language course IDs. Reading, navigation, source links and a native answer disclosure remain usable without JavaScript; read controls are disabled until hydration. No new runtime dependency, paid service, backend, account, wallet connection, key input or transaction execution is added.

## Verification and discovered issues

An original-export Chrome/WebKit baseline records home geometry at1440/390/320, approved portrait identity, existing8/9 inventory and separate legacy progress. The new course route returns404 before implementation. Baseline evidence is in `test-results/bitcoin-academy-2026-10-30/browser/`.

Meaningful regression tests cover isolated IDs, malformed/denied/quota storage, resume, cross-language identity, reading focus, search destination/catalog invariants, quiz exclusion, and indexing boundaries. The initial full release run passes509 tests and typecheck, then exposes a header-rule limit during static packaging. This failure is retained in `build-release.log` rather than reported as a successful release.

The first native run exposes a real integration defect: the shared external-resource guard renders the new source URLs as unavailable. The fix permits only the thirteen exact reviewed URLs; same-host alternate paths, query/fragment variations, credentials, alternate protocol/port and lookalike hosts stay rejected. The regression fails before the fix and all seven safety tests pass afterward. Native output and final release results are recorded below after rerun.

Internal code integration review found no additional actionable issue in course/state/search/localization composition. Claude Code and external MCP proofreading remain disabled as requested. Primary-source verification is research, not legal or financial certification.

The native comparison also catches a real desktop home-card regression despite unchanged home markup: the new build's CSS chunk ordering lets global `.hero-feature {display:block}` override the equally specific module grid rule. Only `display:grid` gains the existing home scope; desktop and mobile grid-template-area rules remain unchanged. A source-CSS/native rendering diagnostic first reproduces the failure, then verifies both stylesheet orders at1440/390/320(6/6). This is a cascade correction, not a redesigned home layout. Evidence is in `test-results/home-card-cascade/` and the native task reports.

## Final release evidence

`npm run build:release` exits0 in `build-release-final3.log`:516 tests, zero failures; typecheck; six dictionaries covering1879 source strings each with percentages and AST/data compilation preserved; approved original portrait/source hashes;2349 static public files within the existing free asset limits. No server script is placed among public assets, and the legacy `.next` build is untouched. The final export's separate static audit passes2022 checks across70 Bitcoin pages, including all56 localized lesson bodies and the13 references in each of seven libraries; its155 inspected inputs stay unchanged during checking.

The header-limit fix omits redundant positive indexing response headers while retaining the exact approved HTML metadata and sitemap. Excluded pages keep exact/locale-placeholder noindex response rules. This reduces112 rules to67 without an indexing wildcard. The generated345 HTML pages retain140 approved and205 excluded decisions. Header regression checks also cover future excluded Bitcoin paths, cumulative rule matching, security/cache/MIME preservation and preview defaults. A first release-environment regression exposed implicit environment fallback when helper arguments were omitted; the helper now requires explicit public configuration and otherwise retains global preview noindex. Both failed logs are preserved.

## Final native acceptance

The final built export passes132/132 grouped checks:66 each in native Chrome and WebKit, with zero runtime/hydration errors. The parent independently parses both reports in `browser/green-final3/`. Coverage includes1440/390/320, all eight lesson routes and source links, optional correct/retry/reset/revisit actions, eight actual manual read-button clicks persisting through reload, completion/resources continuation, malformed/denied/write-failed storage, unchanged ODYSSEY keys, no-JavaScript reading and answer fallback, seven-language hub/article/library layouts, stable language-switch slug/progress, modal and full-page search/Back, old EP.02/05-1 destinations, dark/reduced motion and the existing640px CSSzoom2 header controls. CSSzoom is not represented as native browser zoom.

The protected home headings and actual approved OSEY portrait geometry match the pre-change baseline at all three widths. First failures remain archived. Initial home fixture contamination is corrected by comparing pristine home before seeding old progress. The remaining Chrome request-tracker failure came from interrupting automatic RSC prefetch with a direct test reload; the harness now settles requests before reload through the unchanged strict helper, without widening timeouts or ignoring requests. The final manual8/8 scenario passes in both engines.

## Verification boundaries

Browser checks use disposable native desktop Chrome/WebKit contexts with same-origin GET/HEAD only and DNT/GPC. Telemetry/API/off-origin requests and mutations are blocked; checking an external anchor does not certify its remote availability, book rights or third-party service. Browser-engine mobile viewport checks are not physical-device or human novice testing. Existing blocked YouTube mounting is intentional and is not represented as a playback failure. No real video view, wallet action, email delivery or user progress is generated.

Publication is complete only after the existing Cloudflare service reports the exact pushed commit Ready at100% and public checks pass. The observed commit/version/build receipt, native reports and public report are kept in the task evidence directory. A local build alone is not evidence of publication.

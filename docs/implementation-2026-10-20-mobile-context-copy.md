# Mobile filter, contextual inquiry and copy implementation

Implementation scope: approved priorities 1–3, continuing `feat/odyssey-osey-community-mvp` from baseline `5d67eb8`. No dependency installation, commit, push or deployment was performed by this implementation worker. Root owns static build, browser QA, independent review and publication.

## Product files

- `src/components/guide-filters-panel.tsx` and `.module.css`: native initially closed mobile `details`/`summary`; delivered CSS controls the closed layout before JavaScript. Retains `#guide-filter-toggle`, `#guide-filter-panel`, result action and remembered responsive focus. Desktop CSS exposes the full body before enhancement, then JavaScript opens the details element. A native disclosure opened by the reader before hydration is preserved on the initial mobile pass. Native semantics supply expansion before JavaScript; enhanced `aria-expanded` follows `open` via `onToggle`.
- `src/lib/inquiry-context.ts`: pure published-content resolver, bounded query parser, canonical handoff builder and prepared-message composition. Imports JSON using the existing Node/Next-compatible pattern; authored helper and data are copied and translated together by the existing AST localization compiler.
- `src/components/inquiry-composer.tsx` and `.module.css`: compact source preview, source link and removal action; metadata is independent of the editable body. A small `Suspense`-contained query observer preserves static form HTML while tracking Next query navigation, popstate, hashchange and pageshow. Clean valid contexts may update topic/default subject; authored draft content blocks automatic updates. Arrival focus yields to a reader interacting with form fields. Removal preserves the draft and custom history keys while updating the URL using `externalHistoryData`.
- `src/components/faq-panel.tsx`: FAQ20 inquiry action carries its published identity; FAQ origin snapshot is recorded for the handoff, alongside existing guide origins.
- `src/app/guides/[id]/page.tsx` and `src/components/guide-reading.css`: one compact article-ending inquiry text action. Existing guide/library return controls remain.
- `src/app/guides/page.tsx`: concise library title and introduction at the existing font sizes; search/topic controls and metadata retain the library scope.
- `src/i18n/messages/{en,zh-CN,ja,es,id}.json`: six new source-catalog entries in each dictionary and concise library intro. Existing concise library title translations are reused. Spanish inquiry placeholder, manual-send helper and fallback-copy helper now consistently use formal address.
- `src/i18n/inquiry-navigation-guard.tsx`: Spanish dialog uses the same formal address. Guard behavior is preserved.
- `tests/inquiry-context.test.ts`: 9 new tests covering resolver, query trust boundaries, source composition/removal and execution of the actual compiled helper/data in all five foreign locales.

## Interface and trust boundary

Dedicated query parameter: `inquiry`.

Generated examples:

- `/support?inquiry=faq-20#inquiry`
- `/support?inquiry=guide-node-basics#inquiry`
- `/support?inquiry=guide-update-check#inquiry`

The locale compiler prefixes these routes, for example `/es/support?inquiry=guide-node-basics#inquiry`.

`resolveInquiryContext(value: unknown): InquiryContext | null` returns `{ id, title, topic, sourceHref }` only for a published FAQ index or guide ID. Input must be literal canonical ASCII and at most 80 characters. Unknown IDs, leading zeros, whitespace, encoded text, arbitrary URLs, appended query/hash text and oversized values are ignored.

`inquiryContextFromSearch(search: string)` accepts one literal `inquiry=` entry only (whole search bounded to 4096 characters), rejects duplicate/encoded keys or values, and ignores unrelated parameters. Titles and topics are taken from trusted localized JSON. Guide topics map to the actual inquiry options: 프로젝트, 가입·구독, 노드, 스테이킹, 계정·도움. The mapping does not claim account processing or official service support.

`inquiryContextHref(id: string)` builds only the trusted support destination and fixed `#inquiry` anchor.

`composeInquiryBody(body, situation, context)` keeps the editable body separate and adds optional situation plus selected reference only to the prepared mailto/clipboard output. The source in that output is `https://osey.app` plus a trusted localized canonical `/guides/id` or `/support#faq-N` path. Incoming search/from/private query text never enters it. With `context=null`, no reference title/path is added. The preview link itself remains a relative internal path.

Stable browser hooks: `[data-inquiry-context]` (contains the source anchor), `[data-inquiry-context-remove]` (removal button).

Context alone is not an authored draft. Existing empty-body validation, custom subject editing, manual email/copy action, no automatic send/storage, and dirty-navigation cancel/discard remain in place.

## Verification performed by implementation worker

- Resolver/composition tests were added before implementation. The initial module import was missing; after adding signatures-only stubs, the intended published-content, handoff and composition assertions failed. The raw-query and absolute-origin cases were separately observed failing before their implementation.
- `node --experimental-strip-types --test tests/inquiry-context.test.ts`: 9/9 pass.
- `npm test`: 155/155 pass (baseline 146 + 9 context tests).
- `npm run typecheck`: pass.
- `node scripts/verify-locales.mjs`: all five dictionaries cover 1184 source strings; percentages preserved; AST/data compilation passes.
- The locale test executes the translated production resolver against translated JSON in each foreign locale, asserting labels, supported topics, localized canonical sources, handoff hrefs and fixed-origin composed references.
- An accidental run of the browser script `verify-localization.mjs` could not launch Chrome under the worker sandbox (SIGABRT / EPERM). This was not a product assertion failure. Browser checks remain assigned to root.

Installed Next 16.4 documentation read before changes: Server and Client Components, static exports, Link/hash behavior and `useSearchParams`/Suspense.

## Integration notes

- Retain root's cold/no-JS/delayed-script geometry and Chrome/WebKit focus tests, particularly desktop closed-details CSS, 900↔901 transitions and prehydration opening.
- Verify FAQ20→inquiry→Back/Forward browsing/focus restoration, repeated `#inquiry` with another query, source removal and custom history preservation.
- Existing guard intentionally keeps WebKit's native Back behavior because Navigation API interception corrupts its history bookkeeping; this existing limitation is unchanged. A dirty draft prevents the new observer from silently applying another query context during such a traversal.
- Source references are relative in the UI and fixed-origin absolute only in prepared email/copy text. No incoming query string is used as a source.
- No photo/video assets, numeric business conditions, font sizes, search ranking, search return behavior or learning/bookmark storage were changed.

## Integrated WebKit regression diagnosis and fix

Root's first integrated WebKit run exposed two pre-existing fixture assertions failing with the new native disclosure: after opening, `#guide-stage` and its fieldset had normal nonzero geometry and computed `display:block;visibility:visible`, but native `checkVisibility()` returned false and the accessibility snapshot omitted both groups/selects. This reproduced with mouse and Enter, JavaScript enabled and disabled. It was a real WebKit renderer/accessibility state failure, not an incorrect role/name fixture.

Controlled before-render CSS variants identified the cause: combining native closed-details hiding with the redundant author rule `.disclosure:not([open]) .body { display:none }` left WebKit 27.2 fieldset visibility stale after opening. Removing only that redundant author hiding restored visible/named native selects and groups while the native closed disclosure still hid its body. Changing fieldset display did not fix it. No runtime reflow or browser-specific branch was introduced.

The redundant mobile rule was deleted from `guide-filters-panel.module.css`. Root retains original failing artifacts in `test-results/mobile-context-copy/webkit/final/mobile-filters/`. Before root rebuilds the static export, the two formerly failing existing cases were rerun against static3003 with an isolated HTML CSS override equivalent to deleting the rule:

- `TEST_CASE='keyboard opening' ... node scripts/verify-mobile-guide-filters.mjs`: pass (native Enter, named stage select interaction, results close/focus).
- `TEST_CASE='without JavaScript' ... node scripts/verify-mobile-guide-filters.mjs`: pass (native keyboard open/close, named fieldset/select and full desktop sidebar).

Override-run reports: `test-results/mobile-context-copy/webkit/native-details-diagnosis/{keyboard,nojs}/results.json`. Root must repeat normal fixtures against the official rebuilt assets; these diagnostic runs do not replace that release check.

A subsequent rebuilt-assets WebKit first-paint run passed mobile filters 8/8 and all cold/mobile cases, but its no-JavaScript desktop Spanish case made an immediate non-retrying `isVisible()` assertion at `domcontentloaded`. Controlled fresh KO/ES desktop loads showed this first check can return false while the immediately following named group lookup and native `checkVisibility()` are true, with `::details-content` computed `display:block;content-visibility:visible` and a full 1194px sidebar. Loading the same fresh documents through `networkidle` yielded true on the first visibility check. Five further atomic CSS/geometry snapshots confirmed visible named desktop groups and no overflow, with no injected CSS or DOM mutation. Evidence: `test-results/mobile-context-copy/webkit/desktop-nojs-diagnosis/{initial,atomic}.log` and screenshots. This is a stylesheet/render readiness race in the fixture's no-JS branch; the branch should await the expected visible sidebar (or settled document) before its assertion, then retain the named group/control checks. No product source change was made for this timing finding.

# Search context across language and detail verification

Baseline:`f4d39d2`,2026-11-08. The user authorized preserving search return on language change and extending the visible return to learning/video and FAQ, with PC/mobile verification and publication. Original design, new approved photo/motion, seven languages and existing search/learning state take priority. No MCP wording review or Claude Code review was invoked.

## Change

A browser-free shared validator admits only exact published guide, lesson/video/update, Bitcoin lesson/topic and canonical FAQ destinations with one literal search origin. Query length,24-result batches, malformed/encoded/duplicate parameters, source locale and canonical path/hash rules remain narrow. A compact identity manifest is checked against the real search index so content publication changes cannot silently leave it stale. It imports no content payload or browser state into shared language handling.

Full search carries the origin on primary, reading and video links before the fragment. Same-tab return retains the exact chosen action, coordinates and consumed history behavior. New-tab or translated return chooses a matching real candidate href/identity, otherwise result status; it cannot focus a different video. The existing retained-component subscription, route-commit/visible-input/query guards and early-reader cancellation remain.

Language switching validates the original raw detail/origin before localizing it. Query and opened-result window, actual lesson/video/FAQ fragment and current-language prefix are preserved. Existing Academy/library/learning/inquiry behavior is retained; untrusted origin aliases do not acquire a valid return.

The reusable return link uses the existing IntentLink and seven-language label. Only explicitly identified top Academy links and Bitcoin top links replace their canonical fallback when reached from search. Direct entries and list/learning navigation keep their existing purpose. A matching open FAQ answer offers the same action in its existing link group; question opening, browse history, inquiry guard and original links remain. No CSS or header-focus change was needed.

Root review caught an overbroad Academy wrapper before the build: the all-read completion list action was also being replaced. A meaningful actual-LessonProgress RED reproduced this. The final explicit-ID gate preserves the ordinary completion `/academy` link while the top link returns to search. Saved-row navigation code remains unchanged.

## Evidence

- Release build exited0:738/738 tests, TypeScript, seven locales/2264 covered source strings each, approved media/image guards and3305-file static export passed. The pure shared validator in the frozen build matches authored bytes.
- Unit coverage includes49 language pairs, actual publication parity, valid reading/video/update/Bitcoin/FAQ identities, exact action restoration, fresh/no-match fallbacks and unsafe origins. Existing guide TOC and library/checklist/project validators are retained.
- UI real-core/component checks6/6 passed, plus localized transformations; all-read regression RED→GREEN is retained.
- Native Chrome156/WebKit27.2 passed10/10 groups:390 core gates before bounded1440, translated reading/FAQ and Bitcoin/topic entries, supplemental05-1, StockFi update, native/visible return, precise focus/scroll/next Tab, modified/fresh pages, reload, malformed origins, same-page hashes, original list/browse flows and all-read state. Two additional targeted checks confirmed the translated guide result is visibly positioned after native scroll commitment. No application runtime error was observed.
- Legacy static search passed seven unique checks, combining six unchanged passing cases and the corrected FAQ case. The initial new FAQ assertion compared raw `%20` with canonical`+`; only that expectation was corrected, retaining exact decoded query/origin, question open/focus and visible return assertions. No application change was made for that harness mismatch.

Private evidence:`test-results/search-context-extension-2026-11-08/`, including `native/REPORT.md`, UI RED/GREEN, release log and subsequent publication receipt. Native checks use isolated DNT/GPC profiles, current-request/native-scroll guards, inert external video and blocked API/analytics/external writes. Browser viewports are not physical-device, screen-reader, native-speaker or novice-participant research. MiniBrowser's physical middle-click limitation is documented; Chrome actual modifiers and WebKit fresh hrefs were tested. Initial cleanup/measurement artifacts remain retained and separated from application failures.

Publication requires new production code and bounded real PC/mobile return flows; the local export alone is not publication evidence. Approved photo/motion bytes and existing catalog/filter corrections remain part of the preservation gate.

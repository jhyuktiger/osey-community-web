# Search context across languages and detail types

**Goal:** Keep a validated search origin through language changes and provide the same visible return from guide, learning/video, Bitcoin and FAQ results.

**Baseline and authorization:** `f4d39d2`; the user explicitly requested items1–2, PC/mobile verification and publication. Existing design, approved photo/motion, seven languages, reading/video destinations and stored learning state remain authoritative. No MCP wording review or Claude Code review.

**Architecture:** Keep the existing narrow search-origin contract and history/subscription restoration. Separate a compact locale-neutral public destination/origin validator from browser state, with parity checks against the real search index to prevent stale identities. Keep locale translation of a search origin strict and limited to a real detail context. Reuse one contextual return component and the existing localized label/IntentLink styles without changing global header focus or adding a UI library.

## Contract

`getSearchDetailReturn(pathname, rawSearch, hash)` returns `{target, href, resultIds}` or null. It accepts only exact published destinations and a single literal valid search `from`. `requestSearchDetailRestore(...)` rechecks the actual location before remembering a return. Same-tab selection retains the exact main/reading/video action and coordinates; fresh or translated visits resolve a matching actual candidate href, otherwise the existing result-status focus. Guide helper APIs remain compatible.

`searchResultHref` admits guide, published lesson/video/update, Bitcoin lesson/topic and canonical FAQ destinations. It appends the validated current-language origin before the hash. Full search wraps primary, reading and video links. Global search-dialog ranking/return behavior is unchanged.

## Work

- [x] Native RED: actual guide header language choice drops `from`; learning reading/video and canonical FAQ results lack visible search return. Existing native Back still restores their exact action.
- [x] Core/locale owner: strict pure helper, compact identity manifest/parity, generalized descriptor/restore and existing facades; tests for49 language pairs, raw aliases/duplicates, unsafe routes/params and all real result types. Preserve query/opened batch, fallback and consumed-marker protections.
- [x] UI owner: reusable conditional link; replace only the search-origin top Academy/Bitcoin back link, preserve direct/list/learning-path fallbacks. Put FAQ return in the matching answer's existing links, retaining question/browse/inquiry behavior. Explicit locale attributes use the existing compiler. No CSS unless demonstrated necessary.
- [x] Root: wrap full-search primary/reading/video hrefs; preserve IDs, titles, ranking, previews, native modified clicks and remembered actions. Review integration/security and keep unrelated navigation unchanged.
- [x] Verification: targeted RED→GREEN/unit/typecheck, then one frozen release build. Native one complete390px smoke per engine before bounded1440/translated/new-tab/fallback/invalid-origin cases. Test supplemental video05-1, StockFi reading update and Bitcoin/topic where relevant. Preserve old library/Academy/FAQ entry paths, saved rows, current fragment focus and reading order01→02→05.
- [ ] Publish only task files through the established branch. Confirm actual public code, localized returns and bounded PC/mobile behavior; retain a private release receipt.

Private evidence: `test-results/search-context-extension-2026-11-08/`. Isolated DNT/GPC profiles, top-level-origin init scripts, read-only transport, APIs/analytics/external writes/media isolated and inert YouTube. Current-request/native-scroll guards avoid stale timing fixtures. Browser viewport checks are not physical-device, native-speaker, screen-reader or novice research.

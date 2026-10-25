# Reading navigation refinement — 2026-10-25

The user approved priorities1–3 and publication to osey.app: correct the current guide section, clarify the three introductory readings, and retain the participation-checklist origin through related materials. Original design, OSEY seal portrait, search, bookmarks, learning IDs and six locales are retained. No infrastructure, account, paid-plan or operator-ownership assumptions were added.

## Behavior

- Native guide fragments and table-of-contents links reconcile against measured header/reading-bar geometry after hydration. Fractional pixel rounding has a one-pixel tolerance shared by the label and reading position. Manual input cancels late fragment reconciliation; current labels follow the actual body while scrolling. History, start-over, ordinary saved reading and original public section IDs remain intact.
- The single Start action precedes the three existing simple answers. Home, Start and fresh Academy entry distinguish the introductory three readings from all eight guides, retaining the overview01→02→05→participation-checklist route. Ten new keys were added in each foreign dictionary without changing existing translations.
- Related-guide links carry a known checklist origin only along published catalog edges. Finite visited-set traversal handles cycles; returns point to the original fixed checklist row. Conflicting/unknown context falls back to the unchanged library behavior; no arbitrary return URL or persisted chain was introduced.
- Integrated browser QA found a second real menu issue: opening the inline sticky table of contents at the short final related section expanded its measured reading line enough to hide the whole bar. The menu now overlays below the existing bar, using existing paper/line tokens and bounded scrolling. Its expanded height no longer moves body layout or enters reading-line calculation. Native focus may scroll naturally; the label continues to follow actual body position.

## Verification and evidence boundaries

The old export failed three targeted browser checks before implementation: native section2 displayed1/3, Spanish320×640 placed the start action below the first screen, and the related guide lost the checklist origin. Focused behavioral tests cover the real navigation effect and generated locale helpers rather than duplicated prose.

The independent source review and scoped menu-overlay addendum found no material issue.

- Final `npm run build:release`: PASS370/370 unit tests, catalog, TypeScript, five dictionaries, six-language static output1,614 public files, original-image and deployment exclusions.
- Final Chromium156 and WebKit27.2:20/20 scenarios per engine, runtime errors empty. Each covers all six locales390px, all six320×640 Start first views, KO1440light/dark and390dark, enlarged320px reading bar, native reload/history/manual scrolling/source/related/keyboard TOC, filtered library and invalid-context independence, language continuity, search/bookmark/read resume and approved portrait hash. No-JavaScript Start/native content also passes.
- Root inspected final KO1440dark current-section and ES320 starter captures; diagnostic390/1440 menu overlay checks also passed in both engines. First-view fit is measured without hiding the three answers or shrinking body copy.
- The genuine expanded-menu failure was corrected in source rather than bypassed in QA; the unchanged final native scenario now passes.

Publication remains gated on this exact commit's Cloudflare check and fresh passive public acceptance, recorded separately under the ignored evidence directory. This tracked document records completed local verification rather than a prospective production success.

Local active QA is restricted to loopback and blocks telemetry, media and non-GET actions. Public acceptance uses passive navigation with DNT/GPC; no form, clipboard, mail, media-playback, save or read-completion action is performed against production. Mobile checks use viewport emulation, not a physical-device or unassisted-human comprehension study. Deferred same-guide query/hash commit is covered by the effect harness; the real site exposes native fragments and keyboard table-of-contents links, not an invented search-result fragment route.

Evidence lives under ignored `test-results/reading-navigation/`, including initial failures. The language regression fixture was corrected to continue in the explicitly selected Spanish locale rather than expecting Korean after navigating Home. An initial Chromium request-settling failure is retained; fresh final-export acceptance is required before publication.

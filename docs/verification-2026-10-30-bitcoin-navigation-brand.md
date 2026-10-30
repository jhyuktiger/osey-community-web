# Bitcoin navigation and yellow branding — 2026-10-30

Baseline: `d454e8fe6df02c1780e36bd75152d63db2b4fd41`. The user approved a separate Bitcoin menu and yellow branding for its learning section.

Desktop navigation has seven text entries: the existing home logo replaces the redundant Home text, and Bitcoin appears immediately after Academy. Mobile retains Home and has eight primary entries, pairing Academy and Bitcoin in the third row. Longest bounded-route matching activates only Bitcoin for its hub, articles and sources, including generated locale prefixes. Menu close, escape, focus transfer, language and theme controls keep their existing behavior.

The existing home learning band provides two compact course links. ODYSSEY's three introductory/eight total lessons are explicitly scoped to that course. The Bitcoin entry describes its eight written lessons. Six dictionaries each gain three short labels; no existing translation is changed.

A server-rendered nested Bitcoin layout scopes yellow accents to the hub, eight articles and sources. Bright yellow is used for primary actions and progress fill; dark amber on light surfaces and pale gold on dark surfaces serve text and focus. Global ODYSSEY blue and neutral page surfaces remain unchanged. The header and home Bitcoin links opt into the shared brand tokens independently.

Calculated WCAG contrast: dark text on yellow 9.41:1 (hover 7.63:1); minimum link/focus 5.59:1 light and 8.81:1 dark; selected border 4.37:1 / 5.10:1; filled/unfilled progress 3.08:1 / 3.25:1. Native rendered-state checks supplement these token calculations.

No content facts, URLs, portrait bytes, responsive image dimensions, search data, bookmarks, progress storage, dependencies or hosting settings change. The fresh Bitcoin portrait v2 and original ODYSSEY seal portrait remain intact. No Claude Code review or external MCP proofreading was run.

`npm run build:release` exits 0: 519 tests, zero failures, typecheck, six dictionaries with 1879 current source strings each, approved-image provenance verification and 2362 static public files. Three new route tests cover nested selection, false-prefix boundaries and all seven source-compiled locales.

Evidence is retained under `test-results/bitcoin-navigation-brand-2026-10-30/`. Before replacing `out/`, native Chrome 156 and WebKit 27.2 each captured 18 matched-theme baseline views and checked approved image hashes. Native acceptance and publication receipts are recorded separately in that directory. Browser viewport tests do not certify physical devices, native-speaker review or actual novice comprehension.

Native acceptance is complete: 56 distinct grouped checks accepted per engine, including seven locales at 320/390/1440 pixels in both themes, initial markup for all 70 localized Bitcoin routes, unchanged photos, no-JS reading, search, isolated learning stores, focus/selected states and rendered color contrast. The final full matrix reports 50/50 per engine with zero runtime errors; the final narrow-spacing rerun reports 13/13 per engine with zero runtime errors. Earlier failures and their causes remain recorded.

The native review found an existing <=360px foreign-language rule forcing a single-column menu. It now retains the two-column grid with safe wrapping, 15px type, 48px minimum targets and unchanged scrolling. A visual follow-up reduced only narrow foreign-link gaps/padding so Japanese Project and Bitcoin labels each fit on one line (observed text width 89.4px). Desktop navigation clears the tools by 34px at the 1400px foreign-language boundary. Home course choices, light/dark Bitcoin pages and Japanese 320px menus were visually inspected.

The 200% check uses 1440-to-720 CSS-pixel equivalent reflow because the native headless Chrome UI zoom shortcut does not change its viewport; actual browser-UI zoom is not claimed. No-JS checks retain the site's existing light fallback while verifying server-rendered brand scope and content. Publication/cleanup receipts are written after this document's commit, rather than asserted in advance.

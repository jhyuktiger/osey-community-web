# Mobile home actions and game shortcut

The previous hero treated About and the 56px game circle as one inseparable flex item. When their combined width no longer fit next to Start, both moved to another row. This depended on viewport, font metrics and language, and could occur earlier in WebKit than Chrome.

The home controls now keep Start and About in their own mobile grid row. The existing full-width usage-video card follows. The single game anchor and all-usage-videos link share a separate secondary row. Desktop retains Start → About → Game. A `display: contents` wrapper lets the same game anchor occupy both layouts without duplicated controls or return-focus identities. DOM and keyboard order match the mobile visual order: Start, About, Help, Game, Video library.

Existing foreign-language typography gave the primary row `align-items: flex-start` with greater specificity. Native testing found six 320px long-label alignment failures in Japanese, Spanish and Vietnamese. A narrowly scoped home-controls selector now keeps those anchors centered without shrinking or truncating translated text. Original 48px foreign-language targets remain intact.

The game circle, label, finite signal and reduced-motion behavior are unchanged. The game player, progress/storage format, approved home photo/motion, search and learning modules are unchanged. All 25 game files and the approved portrait/loop hashes are recorded under `test-results/home-mobile-game-layout-2026-11-09/preserved-assets.json`.

Verification evidence and subsequent live-deployment receipts are retained privately under `test-results/home-mobile-game-layout-2026-11-09/`. The regression fixture checks all seven generated home pages keep Start/About together and exactly one native game anchor outside their width calculation. The initial failure and corrected result are retained.

Native checks cover 320/390/430px, 1440px desktop, seven languages, light/dark, caption bounds, actual Tab order, help open/close focus, game return after resizing, reduced motion and absence of game/audio prefetch. Browser emulation is not physical-device or native-speaker testing. No real email, sharing, download or analytics write is performed. MCP wording review and Claude Code review remain paused.

Final `npm run build:release` exited 0 with **801/801 tests**, typecheck, 2,279 source-string coverage in each of six foreign dictionaries, approved media and **3,335 static files**. Isolated snapshot: `odyssey-preview-CCw3rZ`; root `.next` and AGENTS were preserved. Chrome and WebKit each passed **75/75** final native checks with no runtime or HTTP errors. Initial 69/75 reports are preserved under `pass1/`; the final run retains the same assertions. The corrected 320px primary-action centers match exactly in Japanese, Spanish and Vietnamese.

# OSEY voyage game integration

## Resulting behavior

The user's completed “출항! 오세이호” game is installed at `/game?lang=ko`. Header/mobile navigation, a compact home link, an Academy secondary card and one searchable game result lead to the standalone game. Seven site languages select the matching game language; `zh-CN` maps to `zh`. Original game titles are retained in every language.

The game loads only after activation. A persistent safe-area strip returns to the current-language home or Academy. The original canvas runs in a viewport below this strip, using a trusted local player document in `srcdoc`; existing `X-Frame-Options: DENY` remains unchanged. Loading/error/retry and origin/source/language validation are included. No dependency, API, paid service or analytics was added.

## Source and changes

The supplied source comprises 23 files, 9,624,149 bytes. Its original HTML SHA-256 is `20adb9346146e1d70c320c9c9c3bc7dd6bd2723289ca73d2ca0b8df86066cff6`. Original files are unchanged. All 22 MP3 files are copied byte-identically. `assets/games/osey-voyage.json` records the original and all 25 distribution hashes; the export guard verifies them without publishing provenance.

Player changes are restricted to base/robots metadata, language/host bridge, current-language Academy exit, Escape pause and reproduced responsive issues. The original 320px English sound control extended beyond the viewport; landscape Start was unreachable. Readable, scrollable overlays and wrapping controls address both. Game art, motion, scoring, eight-city progression and sounds are retained.

## Verification

- Final `npm run build:release`: **771/771 tests passed**, typecheck, six foreign dictionaries covering 2,279 source strings, approved photos/motion and **3,336 static files** passed. The isolated snapshot is `odyssey-preview-oatZjM`; legacy `.next` and AGENTS were not replaced.
- Header/discovery: **53/53 native checks passed** across seven locales at desktop thresholds 1191/1280/1400/1440, representative 320/390 light/dark entries and 720px reflow. No game or audio request was made before activating the game. Reflow is a CSS viewport equivalent, not a claim of physical-device zoom testing.
- Actual local Cloudflare runtime verified canonical paths, original audio MIME and cache headers, retained frame policy, all seven game languages and language changes updating site exits. Touch play, pause/resume/title, denied storage, failure/retry, actual landscape touch scroll and narrow controls passed. Postcard share/download contracts were stubbed; no external sharing or user download occurred.
- A first release revealed two real full-document Back regressions: the search modal lost its visible state, and full search rejected the game selection. Narrow game-only cold-Back/persisted-pageshow recovery now reuses existing bounded history and focus guards. Detail-origin validators are unchanged; refresh/ordinary entry never bootstrap the game state. Existing query, selection, scroll, Next state, early interaction and inquiry protection are preserved.
- Postfix native **16/16 checks passed** in Chromium 156 and WebKit 27.2 at 390/1440: modal and full-search Enter/click returns, dirty inquiry “keep writing” and Meta-click. Both reports have zero runtime, console or HTTP errors. Navigation-cancelled prefetches are recorded separately; two Chromium request-quiet harness timeouts were retained and followed by direct-navigation checks. Initial failure evidence was not overwritten.
- Three localized search test fixtures required the newly imported shared game module in their explicit copied dependency lists. Assertions were retained, and targeted and final suites passed.

Evidence and subsequent public deployment receipts are private under `test-results/osey-game-integration-2026-11-08/`. Native tests use isolated DNT/GPC profiles, block API/telemetry/external mutations and retain raw diagnostics. Browser emulation is not physical-device, native-speaker or real-user validation. Keyboard gameplay was not added; Escape pause and website exits are keyboard-operable.

Existing approved OSEY photos, home motion, Bitcoin branding, notice005, learning state and source assets remain unchanged. Earlier post-notice search/date recommendations were outside this task. MCP wording and Claude Code reviews remain paused.

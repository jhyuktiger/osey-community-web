# Game navigation and home content refinement

## Resulting behavior

- Accepted same-tab game links retain a bounded tab-local source URL, reading position and trigger focus. A validated “보던 화면으로” link returns to that original page/language. Home and Academy continue to follow the current game language. Direct/new-tab visits and unavailable storage retain ordinary safe exits. Next history and the existing modal/full-search recovery remain intact.
- The mobile/short-screen how-to panel keeps all five rules and easy/sound controls in a scrollable body, with Start in a separate visible footer. Desktop presentation and the original art/gameplay remain intact.
- Only an unfinished round receives a localized leave confirmation for site exits and browser Back. The round/music pause while deciding; Keep or Escape restores the previous running state. Completed/failed/title scenes do not retain an extra Back step. Reload/close protection uses the browser's native beforeunload support and is best-effort, especially on mobile; it is not full-round autosave.
- The existing 56px blue home game circle now contains both its icon and localized label. Its accessible name, finite signal and reduced-motion behavior are retained.
- The home content area prioritizes reading continuation with its actual title and topic/step. Latest video and StockFi form a quiet new-content group. An older recent video is available in a closed native disclosure; a duplicate of the latest video is omitted. Existing state selectors, URLs, source-language labels and non-home Academy views are preserved.

## Verification

- Final `npm run build:release`: **795/795 tests**, typecheck, six foreign dictionaries covering **2,279** source strings, approved OSEY still/motion assets and **3,334** static files passed. Isolated snapshot: `odyssey-preview-In37QP`. Original `.next` and AGENTS were not replaced.
- Added behavioral tests cover same-tab origin validation/restoration, forged/stale/modified requests, history preservation, reader cancellation, active/inactive exit state, pause/resume messages and home continuation/deduplication. A copied-module fixture initially omitted the new shared presentation dependency; loading the real module fixed all seven affected assertions without weakening them. The failed and successful release logs are retained.
- Chrome and WebKit home verification: **198/198 each**, seven languages, 320/390px touch contexts and 1440px desktop, light/dark, empty/older/latest-video history variants. Caption/icon bounds, disclosure keyboard operation, source-language labels, seven topic guide destinations, storage preservation, portrait and motion passed. No runtime/HTTP errors occurred in these home checks.
- Origin return: **11/11 each** in Chrome/WebKit. Academy scroll and focus, deep lesson query/hash and saved position, modal/full-search query/selection/focus, original-language return after game-language change, mobile menu, inquiry Keep/confirmed discard, modified/new-tab/direct visits and storage denial passed. WebKit retained one known canceled same-origin Next prefetch access-control message; behavior and HTTP checks passed.
- Player WebKit: **29/29**, all seven languages at 320/390px and landscape, initial Start visibility, settings reachability and fixed footer, bar targets, original desktop card, actual touch progress, Keep/Escape/Back/Leave and inactive history cleanup passed. Eight canceled Next prefetch diagnostics remain unfiltered in the raw report; no HTTP failures or unexpected native unload prompts occurred.
- Actual Chrome CDP touch pans: **2/2** at 320px and landscape; settings remained touchable and Start stayed fixed. WebKit's mobile wheel input is unsupported, so its scroll reachability was verified with actual End/PageDown keyboard input and touch toggles. Initial harness runs are preserved; the original clipped blurred background's 40px decoration was distinguished from actual control overflow.
- A native Chrome touch round completed Seoul with a 3-star record, retained completed-city progress and seeded reading/bookmark records, and returned in one action without a leave prompt. No forced game-state mutation was used.

All **18 embedded game media references** and **22 supplied MP3 files** remain byte-identical. Original user source files are untouched; reviewed distribution hashes were refreshed only in the private game manifest. No dependency, paid service, analytics or API was added.

Native checks use isolated DNT/GPC browser contexts and block API/external writes. Browser emulation is not physical-device or native-speaker testing. No real email, sharing or download occurred. MCP wording review and Claude Code review were not run.

Private evidence and subsequent public deployment receipts: `test-results/game-return-start-exit-2026-11-09/` and `test-results/game-flow-improvements-2026-11-09/`.

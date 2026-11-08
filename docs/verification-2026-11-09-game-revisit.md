# Game title and returning-player progress

## Change scope

The shell's site-home destination is distinguished from the internal game-first-screen action in all seven languages. A pristine visit keeps the new progress row hidden; existing completed-port or how-to history reveals the real next city and 0–8 postcards. Eight completed ports show completion and a replay action naming the actual last city. Title return and language changes refresh those labels. Only canonical stored integers 0–8 are accepted; reads do not overwrite records.

The game does not save or promise to restore an unfinished round. Original storage keys, game rules, audio, site return contract and active-round exit protection remain in place. Short viewports use a scrollable introduction and fixed progress/actions, preserving the original content and photos. Common portrait and desktop layouts retain their previous presentation.

The supplied `osey-app배포 3` package changes start-screen cruise artwork/responsive presentation and the failure portrait. Its gameplay JavaScript, language text and 22 MP3 files match package2. Those visual changes are selectively integrated into the existing player; the generic fresh-install instructions are not used to overwrite the site's shell or bridges.

## Provenance

- New original: 23 files, 10,125,874 bytes. Original index: 4,594,293 bytes, SHA-256 `6c5e8e38c99fbd02862c0525d7bfb7951937a808e1c12be8c9dd3b4f0032c950`.
- Previous original index: SHA-256 `20adb9346146e1d70c320c9c9c3bc7dd6bd2723289ca73d2ca0b8df86066cff6`, retained in the private manifest's prior-source history.
- Both supplied source folders remain untouched. All 22 audio hashes match the previous release. Private manifest provenance is excluded from the public export.
- All 45 embedded media references (43 images and 2 videos; 38 unique assets) exactly match the supplied package3 source after integration.
- Approved site home portrait SHA-256 remains `1bb71e54b7d21f74cb2eedbea1cd1a09696591e8e713029b06ae580e0407a19f`; approved silent loop remains `2e993e2fa102b3e5004d9a858e3ddb7d2229c9384a253d68261de62803ac985e`.

## Verification status

The final `npm run build:release` exited 0: 801/801 tests, typecheck, six foreign dictionaries covering 2,279 source strings, approved portraits/motion and 3,334 static files passed. Final isolated snapshot: `odyssey-preview-vock4o`. All 25 exported game files match the tested source and private manifest byte for byte; root `.next` and AGENTS were preserved. Six added behavioral tests cover real progress, pristine/returning states, completion/replay, seven-language city labels and denied/malformed progress storage. Red/green evidence is retained.

Focused native Chrome passed 21/21 including actual fruit taps through a completed Seoul round and a title return showing Tokyo/1-of-8. WebKit passed 20/20 for PC, first/repeat visits, 0/1/7/8 records, reload/albums, seven native language switches, blocked/malformed progress storage, short layouts and initial action visibility. Short introduction Home→End keyboard scrolling kept progress/actions fixed. Chrome site-return regression passed 11/11, including learning position, modal/full search, source-language return, inquiry protection and unavailable session storage. No runtime or HTTP errors occurred in those checks; canceled/blocked requests remain in raw evidence.

Initial landscape failure evidence is retained under `pass1/`; it led to the bounded introduction/actions layout. A native-clear harness originally attempted another fruit tap after the completion overlay appeared; the harness was corrected to read the fresh scene before each single tap and only accept interception when completion is actually visible. The subsequent actual-play assertions passed.

The short-screen follow-up found a WebKit intrinsic button-height issue after language change and landscape→portrait resizing: the long Vietnamese album caption exceeded its two-column button by 12px. Only viewports both no taller than 600px and no wider than 380px now use full-width secondary actions with automatic height and explicit line height. All original translations remain intact. Final caption bounds, 44px targets, fixed progress/actions and actual keyboard scrolling passed **21/21 each in Chrome and WebKit**, covering all seven languages in resized landscape, resized short portrait and fresh short portrait. In the exact Vietnamese reproduction the album caption has more than 11px clearance within its button. The game JavaScript hash before/after this final CSS fix is identical.

Chrome's native Home animation can reach scrollTop 0 just before its scrollend event and ignore an immediately dispatched End. Timestamped native key probes confirmed correct focus, unprevented events and working Home/End/PageDown/arrows. The test harness now lets that animation settle and still requires End to reach the actual maximum scroll position; no app workaround or forced scroll was added. Initial timing failures and the successful rerun are retained separately.

Final release and subsequent public deployment receipts are recorded in `test-results/game-revisit-2026-11-09/`.

MCP wording review and Claude Code review remain paused. Native browser emulation does not constitute physical-device or native-speaker testing. No external message, real sharing/download, new dependency or paid service is part of this change.

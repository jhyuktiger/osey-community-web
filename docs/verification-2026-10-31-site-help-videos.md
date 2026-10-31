# User-supplied site help videos — 2026-10-31

Baseline: `0aa6b6c20296e5770e892cddeb81765d4bf7afdf`.

## Placement and source inspection

- C1:22.041667s,540×960,H.264/AAC; on-screen instructions cover first-start, introductory three lessons and the participation checklist. The Home walkthrough opens on an unacknowledged plain Home visit and is manually available below the existing Academy feature and on `/start`.
- E2:19.75s,540×960,H.264/AAC; on-screen instructions cover keeping recovery phrases/private keys private and checking addresses. It is manually available on `/guides/wallet-check`.
- Both source MP4s are copied byte-for-byte, keep their original voice and captions, and have `moov` before `mdat`. Complete FFmpeg decode found no stream errors. Posters were extracted at0.75s without modifying the video.
- Hashes, sizes and source basenames are recorded in `assets/video/site-help-videos.json`. Release verification checks both public and exported media against those hashes. Sources are about1.01MB and0.87MB and fit the existing static-asset limit. No streaming service, dependency, credential or paid plan was added.
- Inspection covered metadata and representative encoded frames. It does not claim complete audiovisual listening or native-phone review.

## Behavior and preservation

The native dialog exposes controls immediately; audio and playback start with a user action. Close, Escape, backdrop and navigation stop/unmount the video and restore overflow/focus. A separate versioned dismissal record suppresses later automatic opening and has a shared in-tab fallback when persistence fails. Hash/search entry, another open dialog and early user interaction are respected. Manual access remains available.

The original Home buttons, photos, section rules, search, learning progress, independent video history, episode catalog and API/runtime behavior are preserved. These two utility clips do not inflate the Academy episode count. Each locale has translated interface text while clearly labeling the media as Korean.

Internal source review found a same-page CTA could drop guide `from` and hash state. It was changed to close-only on the current page while cross-page destinations remain links. Native controls retain keyboard access; Ctrl/Cmd+K does not stack the global search dialog on top.

## Verification

- New state-helper tests:4; focused Home/helper tests:14 passed.
- Final release:549 tests, typecheck, six dictionaries with1897 strings each, original media and portrait hashes, and2373 static files passed.
- Initial native Chrome/WebKit suite:33 checks passed, errors0 and open contexts0. Includes first-open/dismiss/reopen, hash/query entry, other-dialog avoidance, keyboard close/focus, cross-locale behavior, blocked storage, seven-language layouts at320/390/760/1440, light/dark, header alignment, scroll restoration, metadata and Range support.
- Native video playback started with media time advancing in Chrome and WebKit while muted for QA. Closing paused/unmounted the player. This is browser-engine verification rather than physical iPhone/Android or audio-listening verification.
- Root visually inspected the390px Home dialog screenshot with full video, controls, close button and footer visible. The source was not cropped or stretched.
- Final same-page CTA follow-up:4 checks passed across both engines for wallet guide `from`/hash and Start hash entry. Full URL, history length, reading/resume data and opener focus were preserved. The final wallet clip also showed advancing playback time and readyState4. Errors0 and all owned contexts/servers closed.
- The final same-page CTA follow-up and exact Ready100 publication receipt are retained in ignored `test-results/onboarding-videos-2026-10-31/`.

No external MCP proofreading or Claude Code review was run, following the user's pause instructions.

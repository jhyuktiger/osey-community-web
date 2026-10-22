# EP.05-1 publication update — 2026-10-22

## Source and scope

The user supplied https://youtube.com/shorts/DM4ZV21jXyM. The public YouTube watch page was checked on 2026-10-22: **VIP 등급은 어떻게 달성할까요? | EP.05-1**, Korean, portrait, 2:50. The expanded public description covers member–V10 levels, personal versus team/community performance, qualification and performance recognition, and VIP weights as allocation criteria rather than investment returns. The site summary follows that description without inventing numeric qualification requirements.

EP.05-1 is an additional video attached to existing reading guide `06`, with video key `06-1` and destination `/academy/06#video-05-1`. The EP.05 URL and title remain unchanged. No ninth reading guide or new progress/bookmark ID was introduced.

## Behavior

- Home and Academy public video lists contain six videos; only the newest supplement has the latest-publication badge where enabled.
- Academy still has eight reading guides. Guide06 identifies both EP.05 and EP.05-1 and searches the supplement title/summary.
- EP.05 and EP.05-1 have separate portrait players, original-language ID references, inquiries and video-navigation targets on the same page.
- Explicit subepisode searches such as `EP05-1`, `5-1편`, and localized aliases resolve the supplement without colliding with EP.05 or EP.51. Search highlighting preserves the complete original subepisode label.
- Supplement inquiries preserve the exact video title, YouTube URL and site fragment. Existing primary inquiry IDs retain their previous meaning.
- The fixed video-event allowlist includes the newly public YouTube ID; reading-event IDs remain unchanged.
- Existing source-language disclosures, manual learning checks, saved guides, OSEY seal portrait and responsive image bytes are retained.

## Verification

`npm run build:release` passes: 247 unit tests, TypeScript, five foreign-language catalogs (1,199 source strings each), six-locale static build, and 1,576-file export validation. Release validation checks the approved OSEY image bytes and excludes private sources from public assets.

Focused browser checks are in `scripts/verify-ep51-release.mjs`; raw browser reports and screenshots are written under ignored `test-results/ep51-release/`. The browser fixtures set DNT/GPC before app code and do not send synthetic production usage/presence events. Chrome passed the 42-case PC/mobile matrix; after the final two-line focus correction, its affected Korean390 cases passed7/7. Automated media transport is isolated; a separate Chrome check confirmed the real embedded EP.05-1 thumbnail and YouTube controls load with the site referrer.

A keyboard cross-route probe reproduced focus remaining on the shared main landmark after a supplement jump. `AcademyReadingEntry` now handles the explicitly rendered supplement fragment as well as the existing reading-summary fragment, retaining location guards, header clearance and cancellation/cleanup behavior. The fixed cross-route probe passes. A separate same-path keyboard probe reproduced focus staying on the EP.05 next-video link because Next changes its hash through history without a native hashchange event. The click handoff now supplies the destination hash to the existing deferred focus guard. Chrome’s affected cross-route and same-path probes pass. The WebKit matrix then exposed an intermittent es320 same-path router timing race (41/42 passed; its raw failed run is retained separately). Both directions of video navigation on the current path and identical query now use native anchors, including returning from the supplement to the primary player. This keeps URL settlement and fragment navigation together without mixing native hash entry and a stale Next router hash on return. Cross-route and query-changing links retain Next routing.

Historical video-discovery, publication, topic-continuity and Academy/policy-layout browser scripts were updated for the sixth video and two players on guide06; syntax checks pass. Their full historical matrices were not rerun for this scoped update.

Final local browser evidence after the native navigation correction:

- WebKit27.2:15/15 checks pass (all six locales at320/390 plus catalog/privacy/runtime gates).
- Chromium155:7/7 affected checks pass (Korean/Spanish at320/390 plus gates).
- The earlier broader Chrome matrix passed42/42 across PC1440 and mobile320/390, with all six locales covered through full and smoke cases. WebKit's earlier broad matrix covered the same PC/mobile geometry; its single focus failure was reproduced and addressed as described above.
- Current final reports have zero runtime or first-party HTTP errors and no usage/presence or authored-text transport. Prior failed reports remain separate under ignored test-results, including the intermediate one-direction native return failure; they were not relabeled as passing.

## Release

Continue the authorized `feat/odyssey-osey-community-mvp` branch and existing Cloudflare automatic deployment. No new dependency, domain, credential, paid plan or service binding is required. Confirm the pushed commit's Cloudflare success and rerun focused checks against `https://osey.app` before reporting publication complete.

# Academy entry refinement — 2026-10-31

## Scope

User approved simplifying Academy's crowded introductory actions and checking mobile video journeys. The existing reading selector, topic context, completion destinations, independent recent-video store, published episode order and approved portrait bytes remain unchanged.

- The hub exposes its primary reading action and one video shortcut. Fresh visitors receive EP.01; returning visitors receive their actual most recently opened video.
- A native, initially collapsed `전체 목록 보기` disclosure groups existing restart actions, reading/video list anchors and the latest published video. The first-video alternative is omitted when it would duplicate a recent EP.01 entry.
- Existing list components are server-rendered children of the client entry component. No new preference storage, modal, library, service or paid resource was introduced.
- One disclosure label was added in English, Simplified Chinese, Japanese, Spanish, Indonesian and Vietnamese.
- Home remains unchanged, including the recently restored section rules. Home's recent-video link retains its previous no-fallback default.

## Build and source verification

- Focused existing reading/video/Home tests:38 passed.
- TypeScript check passed.
- Release build passed545 tests, six dictionaries with1889 strings each, approved-photo provenance, and2361 public static files.
- Independent internal source review found one duplicate EP.01 alternative; it was corrected before the release build. Final review reported no additional actionable findings.
- Evidence: ignored `test-results/academy-entry-2026-10-31/`.

## Verification boundaries

Chrome and WebKit each passed22 hub cases: fresh and returning state, recent EP.01, selected introductory completion, next story, all eight completed, storage unavailable, widths320/390/760/761/1440, light/dark modes and seven languages. Closed disclosure links are excluded from Tab navigation; Space opens the disclosure and a second Space closes it with focus retained. The first visibility fixture incorrectly counted native-details layout boxes as visible; it was corrected to account for closed ancestors, and the affected cases were rerun without changing product code.

Both engines passed the nine-video continuation chain and final action, and the video→summary→player journey (six flow checks). The filtered-list return check passed in each engine on an isolated rerun. The initial concurrent run had a Chrome RSC settle timeout and a WebKit teardown diagnostic. A test-server text MIME correction plus isolated execution did not reproduce these; the exact contribution of each factor is unproven, and the initial diagnostics are retained. No product change was made for those test-environment findings.

At390px the portrait and first learning title moved upward86.5px for fresh visitors and178.5px for the recorded returning state in both engines. Visible entry links were reduced to two plus the native disclosure. Root visually inspected the fresh and returning Chrome screenshots. All task-owned local servers and contexts were closed.

The publication receipt is retained separately in the ignored evidence after the exact Git commit becomes the Ready100 deployment.

One real EP.01 YouTube embed was opened in an anonymous temporary Chrome mobile viewport with site telemetry blocked. The actual poster, title and player controls appeared. One play-button click was attempted; during the bounded observation its media time stayed at0 with readyState0 despite paused=false and no video error. **Successful media playback was not established** under this restricted network policy. The test was stopped without retries, login, advertising clicks or bypasses.

Neither browser viewport emulation nor the desktop YouTube transport check constitutes physical-phone verification. The pending [phone checklist](usability/2026-10-31-phone-video-check.md) records this explicitly. No physical iPhone or Android was connected.

No external MCP proofreading or Claude Code review was performed, following the user's pause instructions.

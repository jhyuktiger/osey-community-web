# WebKit Prefetch Continuation Fix

**Goal:** Finish the confirmed A13 document-departure boundary without changing visible pages, navigation state, media, records or share previews.

**Cause:** Next16.4.3 can continue an already-running HEAD→RSC or tree→segment function after its Link task is cancelled. WebKit rejects the late native fetch through its Inspector security channel even when Next handles the promise. The unchanged ce3b662/4736 baseline reproduces it.

**Chosen integration:** Use the documented Turbopack browser/production loader rule only in static export. A version-and-source-hash-pinned build bridge changes one Next router fetch module to delegate to the app-owned transport. Original node_modules files and window.fetch remain untouched. Normal navigation GET and POST pass through; only HEAD and explicit Next prefetch GET use the departure guard and owned cancellation.

**Native caller boundary:** Requests with their own caller signal pass through with the exact original input, options, promise and body lifetime, without a cloned observer. The pinned static-export HEAD and `fetchPrefetchResponse` call sites omit caller signals, so the affected Next requests remain owned. An attempted signal-composition approach was rejected after actual WebKit unread-body comparison; its failed evidence is retained. This fix requires no `AbortSignal.any` browser support.

**Maintenance:** A Next version or exact fetch-module source change deliberately fails the build. Review the new router call sites and update the pins and native lifecycle proof together before upgrading. The build also asserts the bridge marker is emitted, so an unmatched loader cannot silently ship the original race.

**Constraints:** Preserve seven locales, supported Link behavior, search/FAQ/learning/game restoration, approved still/motion/game/audio bytes, Open Graph JPEG, existing service/bindings and no-transform headers. No MCP or Claude Code reviews, private Next runtime API calls, fake responses, error filters or permanent prefetch disabling.

- [x] Confirm native late-fetch failure and controlled abort/guard behavior.
- [x] Implement and test owned transport: original Response, request options and caller abort reason; hold cancellation through body EOF; release readers/listeners; restore on pageshow or cancelled departure interaction.
- [x] Implement and test exact Next16.4.3 CommonJS/ESM loader pins and original testing-lock behavior; fail closed on drift.
- [x] Wire only the exact framework module at browser production build; assert emitted static chunks include the bridge.
- [x] Run targeted and complete tests, typecheck, content check, seven-language static build and unchanged-asset checks.
- [x] Repeat the original strict native PC/mobile Chrome/WebKit regression, including actual hover/focus prefetch, native departure/Back and cancellation, without response substitution or error filtering.
- [x] Confirm deliberately delayed HEAD→RSC cannot start native fetch after departure. Confirm through pinned-source review that tree→segment shares the same guarded fetch; test its shared entry guard. Ordinary navigation and original failures remain observable.
- [x] Check representative search/FAQ/language/game flows, records and sharing on actual export. Search34 checks, locale4 cases, game4 cases, share37 checks passed;26 game asset hashes remain unchanged. Publish through the existing Git-connected service.
- [ ] Verify the new public bundle, repeat strict and representative public flows, archive earlier failed diagnostics and resolve the remaining item only after proof.

Local product proof:909 unit tests, type/content/export checks pass. The strict native Chrome/WebKit PC/mobile regression passes4/4; repeated WebKit passes2/2. The unchanged timing driver changes from baseline late-native-RSC/pageerror1 each to0 each on both WebKit widths. All original failed traces are retained under `test-results/webkit-prefetch-final-2026-11-10/`; public verification is recorded separately after publication.

# Academy card transition verification

Date: 2026-11-08. Baseline: `a3b2f54`.

## Cause

Academy cards intentionally open the reading section at `#lesson-summary`. The native shared-transition identities still belong to the page-intro number and h1, above the video. At the reading destination those elements are outside the viewport, more than800px above it in the recorded390/1440px cases. Native measurements show the destination names assigned and then removed, leaving the outgoing card number and title with200ms fades and no visible counterpart.

A private comparison that changed only the reading fragment kept the intro visible and produced two proper200ms shared groups. The real return link also brings the intro into view and produces both groups while restoring the saved list row. This distinguishes viewport geometry from the earlier Safari prefetch issue; restoring speculative prefetch or removing the reading fragment would not be an appropriate fix.

The [React ViewTransition reference](https://react.dev/reference/react/ViewTransition#animating-a-shared-element) describes visible shared elements; the [CSS View Transitions specification](https://www.w3.org/TR/css-view-transitions-1/) defines the old/new snapshot tree and missing-counterpart styling. The diagnosis above is also supported by the recorded native-browser measurements.

## Change

Only `src/app/academy/academy-motion.css` changes application behavior. Scoped `:only-child` rules stop animations on snapshots without an old/new counterpart. Old-only text is hidden; new-only text stays visible. Matched number/title pairs retain their existing200ms timing. The root page and approved photography remain live.

No component, route, heading, image, content, translation, storage format, reading fragment, validated return URL or prefetch policy was changed. Reduced-motion rules remain intact. There is no new dependency or browser detection.

## Regression contract

`scripts/verify-academy-motion.mjs` now checks the actual reading-entry contract: six entries (01/02/08 at390/1440px) retain the reading fragment, focus, context and offscreen-intro geometry without unmatched text animations. The six real reverse navigations still require both shared identities in one native transition lasting180–240ms and the original list-row offset within12px. The strict paired-transition assertion was retained.

The negative run against the old export failed on two outgoing200ms text fades after the hash/context/focus checks passed. Its raw failure remains in `test-results/academy-motion-reading-2026-11-08/red-chromium/`.

Several older test fixtures also needed correction against existing approved behavior: the current02 title;08 continuing to the first unread01 instead of an obsolete count in the next-action box; explicit progress isolation before07→08; a lesson-only FBAC search instead of a StockFi-update match; and opening the native reading disclosure before script-free pagination. The two test delay gates now fall through to lower-priority fixture handlers instead of bypassing them. No application behavior was reverted to satisfy those old assertions. Failed runs remain retained.

## Verification

- `npm run build:release` exited0:698/698 unit tests, typecheck, seven-language static export,3301 public files, approved source/optimized image bytes and dimensions, route/payload and private-file exclusion checks passed.
- Independent native CSS fixture: Chrome156 and WebKit27.2 each passed3/3. Incoming-only text is visible with no animation; outgoing-only text is hidden with no animation; matched number/title groups remain200ms. The fixture loaded the actual exported stylesheet, SHA256 `9c4529372f564d63d7d0b1db9ca219a44c3b9633f711459ac50c3326d823d03e`.
- Existing Safari-return regression:4/4 per engine at390/1440px, including fault isolation, repeated filtered returns, keyboard activation and native Back/Forward. Runtime, first-party HTTP and console errors:0. Read marks01/02 and saved guides remained intact.
- Seven-language320px smoke:7/7 per engine. Actual localized card destinations, reading focus below the header, no horizontal overflow or unmatched text animation, approved responsive portrait bytes/loading, read marks and saved guides passed. Runtime/HTTP/console errors:0. Chrome retained50 first-party `ERR_ABORTED` request events; WebKit had0. These are not represented as a universal zero-request-failure result.
- Full motion suite:10/10 Chrome and10/10 WebKit. Each engine recorded six actual reading entries without positive-duration orphan text and six real returns with both200ms groups. Cold navigation requested the actual02 payload25ms after the click in Chrome and8ms after the click in WebKit, then held it600/603ms; progress and subsequent navigation passed. Reduced motion, blocked storage, unsupported API, script-free routes and320/390/760/1440 light/dark layout passed.
- Final suite runtime and400+ HTTP errors:0; console errors:0. Chrome retained150 `ERR_ABORTED` requests and three script-CSP rejections in its explicitly JavaScript-disabled context; WebKit retained0 failed requests. Both retain CSS-preload warnings. Earlier full-run fixture timeouts remain saved: rapid iframe removal could leave Chrome's request tracker pending, and page-level delay gates initially bypassed context-level inert-video handlers. The test now preserves those handlers and uses the existing strict request-settling helper after destination readiness before immediate navigation. No timeout was enlarged and no error was filtered. The final suites requested no real YouTube script or stylesheet.

The private evidence is under `test-results/academy-card-transition-2026-11-08/` and `test-results/academy-motion-reading-2026-11-08/`. Checks use isolated profiles, DNT/GPC, blocked APIs/telemetry/media/external writes and inert video fixtures. Raw failed requests are retained and classified separately from runtime/HTTP errors. No actual playback, inquiry, email or clipboard action was performed. These are native-browser viewport tests, not physical iPhone or novice-user research. MCP wording review and Claude Code review were not used.

## Publication verification

The release requires a successful push, the actual Academy stylesheet on `osey.app` matching the exported fix bytes, and native public390/1440px reading-entry/paired-return checks in Chrome and WebKit. The final commit, public observation and result receipt are retained privately in `test-results/academy-card-transition-2026-11-08/release-receipt.json`; a local build alone is not publication evidence.

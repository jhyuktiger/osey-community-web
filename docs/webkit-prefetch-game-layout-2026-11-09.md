# WebKit prefetch departure and desktop game layout

Baseline: `e5d668a`. The user requested fixes for the remaining WebKit background-request errors and a desktop game screenshot showing two stacked ship backgrounds with the title card below the first screen. Existing media, languages, state and hosting remain in scope; no MCP or Claude Code review was used.

## Prefetch cause and change

In Next16.4.3 static export, a prefetch route-cache miss first issues a HEAD request, then fetches its route tree. During hard document departure, canceled in-flight responses can wake the old document's speculative queue and start new requests. WebKit rejects these late requests before network events and exposes the access-control messages as browser page errors. Timestamped routed/public and unrouted/local controls confirmed the sequence; this was not treated as a proven interceptor-only artifact or hidden with an error filter.

`src/i18n/document-link.tsx` uses the supported Next Link `prefetch` prop. At `beforeunload`, a shared lifecycle store synchronously commits `prefetch=false`, allowing Next's own ref cleanup to cancel its queued tasks before responses restart that queue. During normal operation every caller's original undefined/null/auto/true/false policy is preserved. `pageshow`, window focus and the first fresh input restore the normal policy after Back or a canceled departure; there is no timer that restarts speculation in a still-departing document.

Only38 existing source imports change to the shared adapter. Hrefs, refs, callbacks, attributes, children and server-rendered anchors stay intact. Nine false-only imports and the standalone game remain unchanged. No Next private API, vendor edit, global fetch shim, error suppression or permanent prefetch disable is introduced.

The same strict native regression failed on baseline WebKit with16 page errors, then passed with0 in Chrome/WebKit at1440px and390px. Positive hover/focus prefetch, canceled-departure recovery, native Back, search expansion/focus and learning records were checked. Native Back worked, but `pageshow.persisted` was false in this run; this is not evidence of an actual BFCache hit. Unit tests separately exercise the pageshow lifecycle.

## Game cause and change

The old aspect-ratio-only rule applied the narrow phone treatment to tall desktop windows. It selected two ship backgrounds, bottom alignment and smaller typography even at the screenshot's1437×2430 dimensions. The mobile mode now also requires width≤760px, matching the wrapper's existing breakpoint. Wide/tall PC windows use the original single-background, centered desktop card.

A second inherited case clipped the three revisit actions in short desktop windows. Only when the natural title-card height exceeds the available height, the existing introduction region becomes internally scrollable while the action row remains visible. Fonts, wording, button order and approved assets are retained; a later resize removes this mode when space returns.

Both native engines passed82 export cases each:11 viewport sizes ×7 languages, four live resize transitions and a CSS-before-script case. The164 cases use actual export responses with no player substitution. The original and changed narrow mobile geometry/records matched exactly across21 conditions per engine. Original45 embedded media and22 MP3 files are unchanged; only the distributed player hash/length and its provenance note change.

## Release checks and evidence

-878 unit tests, TypeScript, seven-language static compilation and3352 public export files verified.
- Actual unmodified local export: strict prefetch matrix4/4 with zero errors and positive prefetch retained; multilingual library/return matrix16/16; game layout164/164.
- Approved still/motion, search/learning state, normal and malformed game-record handling, no-transform/immutable headers and the existing service bindings are preserved.
- Native results are viewport emulation in installed Chrome and macOS WebKit MiniBrowser, not physical-device certification.
- Detailed RED/controls/GREEN, timing records, screenshots, raw diagnostic failures and publication receipts are kept outside Git/public assets under `test-results/webkit-game-layout-2026-11-09/` and `test-results/game-desktop-layout-2026-11-09/`.

The public release must additionally confirm the new player bytes, strict browser flows and representative tall/short PC/mobile screenshots before it is reported as published.

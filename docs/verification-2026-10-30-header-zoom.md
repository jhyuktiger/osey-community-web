# Header Zoom Overflow Verification

Baseline3763786. User authorized correcting the previously documented12px header overflow at200% CSS body zoom and publishing to the existing osey.app service. MCP content proofreading remains disabled; no content-review service was called.

## Reproduction and cause
The original `scripts/verify-term-help.mjs`200% case was rerun before editing and failed with `page fits viewport` (exit1). Both native engines independently reproduced document652px versus viewport640px on /nodes and /about. At this zoom the available inline layout shrinks while the viewport media-query width stays640; the logo's existing nonshrinking flex item pushes the tools beyond the viewport.

## Minimal change
Two product files change. Header markup adds a CSS-module class to the existing inner wrapper. Within the existing361–760px mobile range, its brand can shrink with `min-width:0`, while its tools do not shrink. The existing image maximum width and automatic height preserve the logo proportions. Normal compact layouts at360px and below retain their previous rules. No container containment, overflow hiding, new dependencies, text changes, JS logic, control removal, photo changes or analytics changes were introduced.

## Verification
- Release checks passed:480 tests, typecheck, all seven locales,1899-file static export and approved portrait assets.
- Fresh independent code review found no actionable Critical/Important/Minor issue.
- Baseline normal geometry was captured for all seven locales at320/390/768/1440 in Chromium and WebKit. The same normal geometry comparisons pass after the fix.
- The unchanged original glossary browser script now passes all5groups in each engine, including its original global page-width assertion at200%. Its test assertions were neither relaxed nor skipped; an ignored privacy-only wrapper blocks telemetry/APIs/external transports.
- Focused native acceptance passed54/54 in each engine. At640px and CSS zoom2 the document width changed652 to625px in Chromium and652 to640px in WebKit. Button targets remain44 CSS px (88 visual px at2x) and the logo keeps its4:1 ratio. Seven-language zoom/no-JavaScript language panels, keyboard controls, doubled text and unchanged home/Academy photo/order checks passed.
- Focused native/public results, screenshots, transport boundaries and exact publication identity are retained in ignored `test-results/header-zoom-refinement-2026-10-30/` after final acceptance and publication. Viewport/CSS zoom tests do not claim physical-device testing.

The special enlargement limitation recorded in the prior node-layout verification is resolved by this header change. Existing design, normal header positions, source facts, search/learning behavior and OSEY assets are preserved.

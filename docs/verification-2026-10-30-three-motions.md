# Three interaction motions — 2026-10-30

## Approved scope

The user requested the three previously proposed interaction refinements. Claude Code review is deferred until the user returns from Hong Kong and requests it. Human-proofreader/MCP copy review remains disabled by the user's earlier instruction.

- Fresh global search and mobile navigation enter in 160ms; the desktop theme popup enters in 140ms. Opacity starts at .82 and translation is at most 4px. Closing, focus and navigation never wait for an animation.
- Native FAQ and node disclosure bodies enter in 180ms with .82→1 opacity and a 2px translation. Node summary arrows now match the FAQ chevron treatment. Native details semantics, keyboard operation and source links remain.
- An explicit, different Academy topic choice fades the existing results node from .78 to1 in140ms. Query edits, resets, URL/history restoration, pagehide, unmount and reduced-motion changes cancel pending or active effects. Initial rendering, hydration, same-topic clicks and restored lists do not start this effect. An unavailable/failing Web Animations API leaves filtering usable.

All new effects respect reduced motion. No runtime dependency, business content, source facts, image bytes, learning keys, URLs or persistence format changed.

## Release checks

- `npm run build:release`: pass;480 unit tests, zero failures, typecheck and static export1906 public files.
- Six non-Korean locale builds cover1714 source strings each; percentages are preserved.
- Existing approved portrait/source hashes and proportional image dimensions pass the release checks.
- Focused read-only review of this diff found no actionable implementation issue. This was an ordinary implementation review, not the deferred Claude Code audit.

## Native evidence and limitations

Evidence is stored in `test-results/three-motions-2026-10-30/`. The pre-change static build was captured before rebuilding. Both engines recorded all six missing entry effects and preserved their baseline observations.

Final local runs: Chromium156.0.8078.76 and WebKit27.2 each pass32/32 checks with zero runtime errors. Both exit0. Results are in `green-final/{chromium,webkit}/results.json`. Verified durations are160ms search/menu,140ms theme/Academy and180ms FAQ/node body. Theme focus occurs on the existing next animation frame (12.9ms/17ms in these runs), before the140ms entry ends. Search focuses during the opening keyboard event. Native Back restores the search without entry motion; Academy query edits cancel in-flight topic motion and preserve the original input node and lesson-row return position.

Browser tests use isolated native Chromium and WebKit contexts at desktop and mobile viewport widths, with DNT/GPC and same-origin GET/HEAD requests only. External requests, APIs and mutations are blocked. These checks are responsive browser tests, not physical-device or novice participant studies; IME checks dispatch standard composition events rather than using an OS input-method session.

First-run failures and fixture corrections are retained separately from the final results. Build-generated CSS module names inside serialized noscript markup are not visible copy; no-JavaScript content is checked separately. Links used for return-state tests must match the current nine-video/eight-guide catalog.

Replacing the node native triangles with right-aligned SVG chevrons changes WebKit's native marker line boxes by .84375px and .640625px. The browser comparison accounts only for those measured summary heights and the corresponding downstream Y offset (1.484375px total). Other geometry still uses the original .51px tolerance; photographs, headings and readable copy compare exactly. This is a static change to the summary marker, not motion-induced layout shift. Chromium's settled geometry is unchanged.

The exact publication identity is stored with the public verification results under the evidence directory after checking the existing Cloudflare service's Ready/100% deployment entry. A local release build alone is not deployment proof.

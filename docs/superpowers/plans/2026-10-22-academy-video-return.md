# Academy video return and final summary

## Outcome

Continue the approved design with two small viewer-flow fixes: return to the exact published-video row after opening it from Academy, and offer a reading-summary action after the final published video.

## Scope and constraints

- Preserve six published videos, eight reading IDs, immediate embeds, original-language labels, all six locales, the approved OSEY photo, and existing search/reading/bookmark behavior.
- Store an optional validated video key alongside the existing tab-local Academy row position. Existing reading-only records remain valid. EP.05 and EP.05-1 retain distinct list origins while sharing reading ID06.
- Capture only genuine same-tab Academy-list navigation. Keep filtered return URLs, bounded coordinates, origin/continuation checks, blocked-storage memory fallback, and ordinary modified/new-tab links.
- Restore the selected published row before paint on explicit list return; browser Back and normal route navigation remain native/router behavior.
- The terminal video offers a native `#lesson-summary` link, retaining previous-video navigation and current query context. No fictional next episode or new player gate.

## Sequence

1. Reproduce current return behavior and retain a failing browser record; add failing validation/state tests.
2. Implement list-origin capture and exact-row restoration. Independently implement the terminal summary action using existing styles/translations.
3. Verify unit/type checks, static six-locale release build, PC/mobile Chrome and WebKit, blocked storage, reading return, query/learning context, and approved-image preservation. Review source changes.
4. Commit only task files on the existing development branch, push the authorized automatic deployment, confirm Cloudflare success and public behavior, and provide PC/mobile screenshots.

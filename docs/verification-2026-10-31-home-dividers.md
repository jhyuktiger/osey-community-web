# Home divider restoration — 2026-10-31

Baseline commit: `f6a8a1cd2dd0e9ee5cbf34e58971f374b805524a`.

The user's two mobile screenshots identify missing boundaries in Home's three quick navigation links and three ecosystem roles. History traces both border-removal overrides to `2540e1c` (2026-10-29), when repeated grids were reduced in favor of spacing. The line token and theme remained available; Home-specific styles suppressed the original rules.

## Scoped correction

`src/app/page.module.css` restores the quick-link group's top/bottom1px boundaries using the existing `--line`. Adjacent-item pseudo separators sit inside existing gutters: vertical at-16px on PC and-12px at761–1000px, then horizontal at the row boundary on mobile. Mobile keeps its existing zero row gap and16px row padding.

`src/app/home-ecosystem.module.css` restores the ecosystem group's top boundary. PC column separators use the existing32px gutter midpoint. Mobile replaces those with horizontal row separators at the midpoint of the existing8px gap. Empty, noninteractive pseudo elements preserve text/logo alignment and do not alter keyboard order. Existing item-border resets prevent doubled rules.

Photos, logo sources, typography, copy, links, padding/gaps, search, learning state and the blue/yellow theme roles are unchanged. Unrelated reading-links/next-action styling is outside the two reported areas. The design-quality document now records the user's preference to preserve these subtle boundaries during later Home refinements.

## Verification

Native baseline Chrome156.0.8078.76 at390 light,1440 light and390 dark reproduced zero group/item border widths and no rendered item pseudo separators. Existing tokens were light `#dcdfdc` on `rgb(248,247,243)` and dark `#354252` on `rgb(18,25,35)`. Links retained44px targets and no document overflow. Evidence is under `test-results/home-dividers-2026-10-31/`.

`npm run build:release` exited0: publication check,545 tests passed/zero failures, typecheck, six dictionaries covering1888 source strings each, approved portrait provenance,2361 static public files. `git diff --check` passed. Independent internal source review found no remaining issue after correcting the mobile separator position to match the existing zero-gap layout.

Final native Chrome156.0.8078.76 and WebKit27.2 each passed17 bounded checks:320/390/760/761/1440px in light/dark, six translated locale samples, and a navigation/search/course smoke check. Group boundaries and item pseudo separators use exactly1px and the existing theme line color, with no duplicated borders or document overflow. Source text edges, widths/wrapping, links, header and approved photo bytes/geometry match baseline. Intended group heights change only by their added outer boundaries. Root visually inspected the light390px quick links and ecosystem; the browser worker also inspected PC and dark variants. All owned native contexts, browsers and loopback servers closed with no browser errors.

A separate post-commit public check requires matching Cloudflare commit/version/Ready100% evidence; local build success alone is not described as a completed public deployment. Its gate, result and screenshots are saved in the same ignored evidence directory. Native viewport checks do not certify physical devices or actual novice comprehension. No proofreading MCP or Claude Code review was used.

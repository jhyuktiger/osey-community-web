# Third-party notices

## Lucian UX/UI

Interaction patterns adapted for guide bookmarks (#012), approved resource first-page enlargement (#061), and real-count empty-filter recovery (#092).

- Source: https://github.com/Seokwoooo/lucian-uxui
- Examples: https://lucianlabs.dev/uxui-prompt/#012, https://lucianlabs.dev/uxui-prompt/#061, https://lucianlabs.dev/uxui-prompt/#092
- License: MIT, Copyright (c) 2026 Seokwoooo. Full notice: `licenses/lucian-uxui-MIT.txt`.

These interactions use the existing ODYSSEY design tokens and approved local content. The example demo data, decorative bursts, demo counters, gallery viewer and motion libraries are not included.

## Lucian Icons

The theme switch, saved guides, successful copy feedback, mobile menu, and Academy entry use six Lucian Icons: sun, moon, bookmark, copy, menu, and book, with the shared browser runtime.

- Source: https://github.com/Seokwoooo/lucian-icons
- Pinned version: 2.0.13, commit `db039f677ea56905f3cbc320aec7fca5774e79a9`.
- License: MIT, Copyright (c) 2026 Lucian. Full notice distributed at [`/licenses/lucian-icons-MIT.txt`](public/licenses/lucian-icons-MIT.txt).
- Upstream files are copied verbatim into `src/vendor/lucian-icons/`; source URLs and SHA-256 hashes are recorded in `provenance.json` in that directory.

The local React wrapper uses the site's color tokens and a static fallback while the optional browser modules load. No external CDN or additional package is required.

## Three.js

The optional interactive learning illustration uses Three.js 0.183.2 (MIT). See the [full license](public/licenses/three-MIT.txt). The models and surface shaders for the learning illustration are authored in this repository.

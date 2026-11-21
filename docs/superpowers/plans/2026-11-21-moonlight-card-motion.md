# Moonlight card motion

User asks for the existing Moonlight home card illustration and entry arrow to move and attract attention. Keep the same card geometry, art, text, native /sea link, seven languages, approved portrait, search and saved state.

Use the original static SVG geometry inline with prefixed gradient/mask IDs; keep the shared public SVG file byte-identical. Animate a new outer boat group so its original placement transform is preserved. Use transform/opacity only: a small boat bob, quiet moon/reflection movement and two early arrow nudges. All parts share one finite 4.8-second timeline and end at the original static appearance.

A small client anchor observes half-visible card entry and foreground visibility. Start once per mounted card visit, pause outside the viewport or in the background, and resume the remaining time. Completion does not replay on scroll re-entry. Reduced motion, data saver, missing observer/animation support and no JavaScript keep a static native link. A reduced-motion/data-saver change cancels an active cue. Cleanup disconnects and cancels all animations/listeners; no storage/global navigation state or new dependencies.

- [x] Capture old static art/geometry and verify missing-motion native RED.
- [x] Implement isolated vector layers and finite lifecycle.
- [x] Verify actual frames, unchanged layout, finite completion, pause/resume, reduced motion, data saver, no-JS and all seven languages in PC/mobile light/dark.
- [x] Run relevant existing tests, type/content/static release checks and inspect the final diff.
- [ ] Publish through the existing branch and passively verify osey.app.

MCP proofreading and Claude Code review remain disabled. Three pre-existing modified StockFi/readability scripts remain excluded.

## Verification

- RED on the previous static output confirmed the missing moving paper-boat hook. Baseline: `/private/tmp/osey-moonlight-motion-baseline-{chrome,webkit}`.
- Native Chromium and WebKit: 21/21 cases each passed without runtime errors or overflow. All 12 layouts per engine matched prior card/copy/art geometry within 1px, with identical copy and href.
- Real frame samples confirmed movement on all four parts at 390px and 1440px. The 4.8-second single run settles to the static pose and does not restart on scroll re-entry. Viewport pause/resume and initial/mid-run reduced motion passed.
- Background-visibility coverage used an explicitly labeled getter/event fixture because both headless engines reported their tabs as visible; this is not a physical tab-switch claim.
- Keyboard focus, search return, seeded reading/Bitcoin/bookmark/game records and no-JavaScript native /sea navigation passed. Seven languages, narrow mobile and light/dark layouts remained unchanged.
- Source/spec review passed. A forced third animate() creation failure in both engines canceled already-created animations and retained the static /sea link without page errors or unhandled rejections.
- All 1,986 unit tests, final TypeScript, content inventory, approved-media and 3,544-file public static export checks passed. The shared original SVG and portrait/media files are unchanged.
- Reports: `/private/tmp/osey-moonlight-motion-release-{chrome,webkit}/report.json`.

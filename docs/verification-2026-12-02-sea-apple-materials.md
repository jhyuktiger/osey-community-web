# Sea Apple materials verification — 2026-12-02

## Scope

User authorized applying `dickwu/apple-design-skill` to the existing Sea experience. Kept brand blue, typography, content, responsive geometry and guest/game behavior. Read-only audit found the current entrance/sheet/layout handling already robust, so no layout redesign was added.

References: installed `apple-design` skill, `accessibility.md / Vision`, `materials.md / Liquid Glass`, `liquid-glass.md / Review checklist`, `color.md / Best practices`, and web cross-platform guidance. Refactoring UI rules §5.6 (contrast), §6.4 (material hierarchy) support the small refinements.

## Changes

- Light material alpha .70 → .92; sheet alpha .90 → .92. The existing blue remains unchanged and small blue labels now pass the controlled black/white-underlay contrast checks.
- Desktop mining reading card and nested sled waiting actions use solid existing surfaces with no extra backdrop filter. Standalone sled controls retain their glass.
- Reduced transparency and increased contrast share opaque material fallbacks. Independent joystick, sky controls and photo surfaces also become opaque/no-blur; increased contrast strengthens boundaries. Selected states stay intact.

## Evidence

- Before edits, `verify-sea-materials.mjs` reproduced small-label contrast failures (first-step button 2.668:1 against black), independent transparent/blurred controls under reduced transparency, and nested filters.
- After: Chromium158 material fixture PASS9 cases: normal/reduced-transparency/increased-contrast at1280×900,375×812,844×390. Checks use the complete shipped stylesheet cascade and computed colors composited against controlled black/white underlays. This is not a whole-site WCAG certification.
- WebKit27.2 material fixture PASS6 normal/increased-contrast cases. Reduced transparency emulation is unavailable in this engine and is explicitly skipped.
- Touch layout PASS11 shipped-cascade viewport/pointer combinations, including large touch tablets, portrait, landscape and fine-pointer desktop.
- Real local entry journey PASS4 viewport sizes, optional profile and dismissal, explicit dock composer, no automatic boat creation or page errors.
- Menu journey PASS3 viewports: category focus,44px targets, direct inbox, dock and deferred invitation flows.
- Manual ego-browser: desktop1280×900, portrait375×812, landscape844×390. Created a local position invite; landscape close44×44 and share/copy361×48, in viewport and unobstructed. Closing restored focus to invite. Mobile camera remains available through Menu → personal/settings. Actual photo heading/tray computed opaque/no-blur with reduced transparency.
- Independent read-only CSS/test review: no blocking findings.
- Release content check,2159 tests (0 failures), TypeScript PASS. The initial sandboxed static build could not bind a Turbopack process port; reran only the static stage with appropriate process permission and the release environment. Static export PASS3597 public files,86 Sea modules, presence isolation and source/export verification. No source change to work around the sandbox.
- `git diff --check` PASS.

Artifacts are in `/private/tmp/osey-apple-*` (logs/screenshots); no screenshot of user-private content was exported. The test uses synthetic local guests. Physical iPhone touch, browser-specific OS preference mapping, heat and sustained performance are not established by browser emulation.

## Publication

Pending authorized source push, Cloudflare build completion and public changed-CSS verification. Preserve untracked `DESIGN-IS-2026-11-24/`.

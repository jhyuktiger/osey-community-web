# Lucian state icons implementation plan

> For agentic workers: use subagent-driven-development for the independent wrapper, existing-control integration, and browser verification tasks.

**Goal:** Apply the approved five icon uses while preserving OSEY's design and real interaction state.

**Architecture:** Pin only sun, moon, menu, bookmark, copy and book plus their MIT runtime. A shared client wrapper reserves the existing icon dimensions, renders a meaningful Lucide fallback on the server, and imports custom elements only inside a client effect. Existing controls retain all behavior, labels, focus, data and ownership of state.

**Tech stack:** Next16.4 / React19.3 / TypeScript, CSS modules, current six-locale static export and Cloudflare Free deployment.

**Spec:** Approved icon shortlist in the conversation, 2026-10-22; existing design constraints in `.impeccable.md`.

## Constraints and review focus

- Keep photographs, logos, content, URLs, layout, six languages, search, native sharing and saved-reading formats unchanged.
- Use restrained line icons with existing foreground/blue variables, no new idle animation or third-party runtime requests.
- Clipboard success follows the settled write promise; pending and failure remain idle. Saved/menu states follow existing actual state.
- Import failure and delayed chunks leave a visible, accessible, correctly sized fallback; no duplicate icons or layout shift.
- Keep server export safe from `customElements` access. Share one original wrapper across generated locales and retain copyright/license/provenance.
- Keyboard, mobile menu dismissal, blocked storage and OS/reduced-motion preferences retain existing behavior.
- Reduced motion disables decorative/state/press animations. Button labels and ARIA remain owned by existing controls.

## Tasks

- [ ] Vendor exact pinned modules/runtime/license and implement shared wrapper; verify server-safe loading, allowed names/states, fallback and cleanup.
- [ ] Integrate header theme and mobile menu plus guide bookmarks, removing conflicting old icon fill/transform rules.
- [ ] Integrate email/page/inquiry-copy feedback and one home Academy book cue; retain the native-share icon and all copy messages/fallbacks.
- [ ] Adapt existing SVG-specific checks to the new decorative wrapper/Shadow DOM without weakening state or reduced-motion checks. Add meaningful browser acceptance for successful, delayed and failed loading/clipboard behavior.
- [ ] Run release checks and focused PC/mobile Chrome/WebKit checks in light, dark, reduced motion and affected languages. Preserve failed baselines and review source changes.
- [ ] Commit only task files on the existing branch; push the authorized automatic deployment and verify public behavior/screenshots with telemetry disabled.

# Search return, visible focus and contextual completion

**Goal:** Preserve a visitor's search and keyboard position through detail navigation, focus the explicitly requested Academy list heading, and show the selected learning path's next action near manual read completion.

**Baseline:** `fa97c49`; the approved new home portrait and subtle motion are already published. User explicitly authorized these three changes, native PC/mobile verification and publication; MCP wording review and Claude Code review remain paused.

**Architecture:** Use the existing Next/React/CSS Modules stack and local OSEY tokens. Keep library/project/checklist returns separate from a strictly validated full-page search origin. Restore only a matching chosen search result, without globally changing header route focus. Preserve Academy layout-phase row restoration for shared transitions; apply explicit-fragment heading focus after route main focus. Reuse existing learning-path context, localized labels and titles for the completion-adjacent next/finish action.

## Selected Jakub criteria

- [better-accessibility](https://github.com/jakubkrehel/skills/blob/main/skills/better-accessibility/SKILL.md): real links/buttons, visible focus, keyboard completion and deliberate route focus.
- [better-writing](https://github.com/jakubkrehel/skills/blob/main/skills/better-writing/SKILL.md): name a link's real destination, preserve established vocabulary and whole localized messages.
- [better-layout](https://github.com/jakubkrehel/skills/blob/main/skills/better-layout/SKILL.md): place related actions together, preserve reading order and room for translations.

These criteria are selected reference material, not permission to install/run the whole external collection, change fonts/colors/dividers, introduce a UI library or add decorative animation.

## Bounded tasks

- [x] Search flow: reproduce missing visible search return and Back→Tab jump; add tests for valid/invalid origins, selected result/action identity, exact query/opened batch, same-tab activation and stale-context rejection. Keep existing library/project/checklist validators and cold prefetch behavior intact. Implement the separate origin/restore path; add clear localized search return while retaining library access.
- [x] Academy focus: reproduce `#curriculum-title` arrival with main focus and offscreen next Tab. Preserve immediate saved-row scroll; add guarded explicit-fragment heading focus without stealing an input or reader interaction. Retain native Back, filters and valid200ms transition identities.
- [x] Read completion: demonstrate the contextual01→02→05 action missing near the read button. Reuse canonical next/finish URLs and existing seven-language labels/titles in that slot. Keep generic next-unread behavior and footer navigation. No automatic scroll/navigation or fixed bar.
- [x] Integration: targeted unit/SSR checks, release suite, then native Chrome/WebKit390/1440 (320px/long-locale layout where relevant). Cover click/Enter, next Tab visibility, direct/explicit/native Back, expanded search batches, invalid origins, early typing, storage failure, contextual next/finish, unmark and original library/StockFi/video/reading state.
- [ ] Preserve the home portrait's exact assets, playback/pause/protected-state behavior and existing Academy/Bitcoin sources. Commit/push only task files; verify new public code/assets and bounded public native flows. Retain raw failures and QA-only telemetry blocks separately from application errors.

## Evidence and limits

Baseline native evidence is under `test-results/ui-ux-followup-2026-11-08/search-library/` and `beginner/`. New evidence belongs under `test-results/jakub-first-three-2026-11-08/`. Tests use isolated profiles and DNT/GPC, block APIs/telemetry/external writes/email/clipboard, use inert external video fixtures, and permit only the already approved local home portrait media when testing motion. Browser viewport checks are not physical-device, screen-reader or novice-participant research.

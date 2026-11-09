# Five UX Follow-ups Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development. Independent changes are implemented in parallel, then integrated and verified by the root agent.

**Goal:** Resolve the five concrete usability findings accepted by the user after the 2026-11-09 PC/mobile audit and publish them to the existing osey.app service.

**Architecture:** Preserve existing components and public route contracts. Add narrowly scoped state translation/reset/compatibility behavior; extend existing standalone game controls without changing its media or rules.

**Tech Stack:** Next16.4.3 static export, React19.3, TypeScript, seven generated locales, standalone HTML game, Cloudflare Worker assets, native Chrome/WebKit checks.

**Spec:** User-approved numbered recommendations in the conversation; evidence in `test-results/site-game-share-audit-2026-11-09/novice-ux-findings.json` and `test-results/game-share-audit-2026-11-09/game-summary.json`.

## Global Constraints

- Preserve approved photos/motion, original45 embedded game media,22 MP3 files, game records, search restoration, learning state, seven languages and the newly published game share preview.
- Preserve existing layout, colors, typography and deployment bindings; no new service/dependency or external telemetry.
- Do not run MCP or Claude Code reviews.
- Root alone updates the distributed game manifest, builds, commits and publishes.
- Existing unrelated untracked directories remain untouched.

## Review Focus

- Category labels must map through source and destination locales, including nested return URLs; arbitrary categories must not become accepted.
- Explicit empty-search recovery must show all FAQ entries even when a stale FAQ filter is saved or the FAQ component is already mounted; normal FAQ restoration must survive.
- Previous search-history markers for removed duplicate links should restore the surviving identical destination, without accepting a different ID/href.
- Game setting semantics must match actual state after initialization, input and language changes; target sizes must work in narrow/short windows.
- Returning from the game's instructions must restore its title/language selection without losing records, leaking timers/audio or confusing website home with game home.

## Execution Rulings

- Continue in the established feature checkout with disjoint ownership, preserving the existing local preview/deployment configuration; no additional worktree, installation or approval round.
- The user's instruction to proceed approves all five previously described changes. Existing copy is preferred; no visual redesign.
- Reuse a shared mapping inside `src/i18n/` so generated locale modules cannot accidentally translate the mapping again.

### Task1: Preserve the Academy category across languages

Owner: locale implementer. Files: `src/i18n/locales.ts`, a focused shared category helper if needed, relevant locale tests.

- [x] Pin known category round-trips, nested `from`, query/hash/learning preservation and invalid categories.
- [x] Translate only known Academy categories into valid destination-language values; retain existing URL safety.
- [x] Verify actual generated routes and matching lesson IDs at PC/mobile widths.

### Task2 and Task5: Recover empty searches and remove duplicate actions

Owner: search implementer. Files: `search-empty-actions.tsx`, `search-page-content.tsx`, narrowly required FAQ handoff/search-return helpers and tests.

- [x] Reproduce fresh and retained FAQ zero-result recovery, including a modal opened on an already mounted support route.
- [x] Add an explicit, bounded all-FAQ entry only if required; preserve inquiry question/draft and ordinary FAQ restoration.
- [x] Keep the existing result-card destination and only its complementary reading/video action.
- [x] Preserve search IDs/from/window/focus, including safe compatibility for an earlier duplicate-action history marker.
- [x] Verify real PC/mobile navigation, native Back and keyboard order in both engines.

### Task3 and Task4: Improve game controls and instruction return

Owner: game implementer. Files: `public/game/player.html` and focused game tests; root owns `assets/games/osey-voyage.json`.

- [x] Add tests for actual pressed states and44px targets, using existing setting values.
- [x] Provide an internal instruction-to-title action using existing seven-language game-home wording and restore focus; handle Escape where appropriate.
- [x] Preserve first-run Start footer, settings, records, active-round safeguards and audio/timers.
- [x] Verify portrait/landscape/short desktop, both engines and seven-language labels without asset substitution in final checks.

### Integration and publication

- [x] Root reviews all changed code and targeted evidence; reconcile only genuine contract changes in existing tests.
- [x] Update player manifest bytes/hash and assert approved media, audio, still/motion and share preview remain intact.
- [x] Run content/tests/typecheck, seven-language static build and export checks; preview the actual integrated output.
- [x] Verify the five behaviors and search/learning/game return/privacy checks with native browsers; honor reduced motion and existing themes.
- [ ] Dry-run existing deployment, commit/push, wait for unique public bytes, then verify crawler preview and representative PC/mobile flows again.
- [ ] Record final evidence and report any actual limits. Publish no claims of physical-device or real beginner-user certification.

## Release verification finding

The original strict prefetch stress test reproduced an additional asynchronous RSC continuation boundary in both the current export and the unmodified4736c33 baseline. Five-feature acceptance, normal search/Back, settings, records and positive prefetch pass. The strict stress gate remains failed in its raw evidence; no global fetch shim, private Next API, runtime filter or permanent prefetch disabling is introduced. This existing A13 boundary is documented as a separate remaining issue, not a regression introduced by these five fixes.

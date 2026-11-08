# Catalog count and filter readiness implementation plan

**Goal:** Complete the remaining filter/state checks, correct stale catalog quantities and prevent unready desktop filters from appearing actionable.

**Architecture:** Keep the existing Next16/React19/static locale compiler and OSEY tokens. Derive the home catalog link and library metadata from the actual published guide data through whole seven-language labels. Apply `ready` to the real desktop filter buttons with scoped disabled styles; retain their ready-state behavior and native mobile select.

**Approved scope:** User requested current PC/mobile checks, prioritized next improvements and remaining Jakub items. `docs/osey-design-quality.md` governs preservation. No external skill installation, broad redesign, MCP wording review or Claude Code review. Use the existing dedicated branch with a clean tracked baseline `2bbff0f`; preserve unrelated untracked files.

## Tasks

- [x] Recheck current search return, Academy fragment focus and overview01→02→05→checklist on live PC/mobile. Confirm expected state/keyboard position; classify native fixture timing separately.
- [x] Verify saved/copy/portrait state feedback, including pending/failure/blocked storage/long labels. Keep working controls unchanged.
- [x] Reproduce home link `19` versus real catalog `20` at390/1440, and enabled desktop filters before app hydration despite `ready=false`.
- [x] Root: add a shared localized catalog label/description formatter, use `guides.length` in `src/app/page.tsx` and `src/app/guides/page.tsx`. Verify seven languages, singular/plural and a changed fixture count so a later content addition cannot leave stale quantities.
- [x] Filter owner: scope `disabled={!ready}` and disabled hover/press behavior to `GuideFilterChoice` desktop buttons. Retain the native select, labels, selected state and all ready interactions. Preserve meaningful delayed-script RED and verify GREEN after final export.
- [x] Integrate release tests/typecheck/locale/static-export/media guards once source is frozen. Inspect PC/mobile light/dark and narrow long-language labels; retain search/learning smoke without repeating unaffected full matrices.
- [ ] Commit/push only task files using the established branch deployment. Verify actual public quantity/metadata and delayed-hydration/ready controls. Keep raw audit/verification evidence and publication receipt private.

Private evidence: `test-results/ui-ux-followup-2026-11-08-post-jakub/`. Native tests use isolated profiles and DNT/GPC, block APIs/analytics/external writes/media, guard init scripts to the top-level origin, and wait for current requests and native scroll commits. These are browser viewport checks, not human comprehension or physical-device research.

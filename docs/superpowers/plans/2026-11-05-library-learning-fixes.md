# Library input, mobile tables and beginner continuation implementation plan

**Goal:** Carry out the three approved improvements while preserving OSEY design, photographs, search/filter and learning state.
**Architecture:** Keep the existing React/Next static export and translation pipeline. Preserve the initial native search draft during the first client reconciliation; distinguish compact two-column guide tables from wider comparisons; add one secondary localized Academy-list link at the final overview step.
**Spec:** User-approved priorities 1–3 from the 2026-11-05 read-only audit; evidence in test-results/post-staking-audit-2026-11-05/audit-summary.json.

## Constraints
- No human-proofreader MCP or Claude Code review.
- Preserve existing photographs, policy/numbers, seven locales, URL filter/history and reading status; no dependency or hosting changes.
- Do not run Next dev; release uses the existing isolated static build.

## Tasks
1. Reproduce the initial enabled search input losing its draft; preserve early native text while retaining URL filters, empty edits, IME composition, navigation and back restoration. Own guide-library.tsx and necessary focused helper/tests. Verify delayed-script boundary in Chrome/WebKit and normal URL/search return.
2. Reproduce two-column staking table hiding multiplier at 320px. Fit short two-column tables, preserving wide table scrolling/hints/accessibility and translations. Own guide-table.tsx/module CSS and relevant focused tests. Verify 320/390/1440 and seven locales.
3. Add a secondary full-eight Academy-list link only at the final overview step; preserve checklist primary action, 01→02→05, reads and all other paths. Localize seven labels and verify actual rendered hrefs and browser navigation.
4. Run build:release, then targeted native Chrome/WebKit PC/mobile/light/dark checks. Inspect screenshots; verify approved portraits via existing release checks.
5. Review final diff, commit/push through existing branch/deployment, observe production readiness and perform public smoke of all three behaviors. Report actual scope and limitations.

## Review focus
Initial draft vs existing URL q; React effect ordering and IME; simple vs genuinely wide translated tables; overview terminal vs nonterminal/other topics; locale-prefixed destination and preserved reading state.

## Local verification completed
- Release: content checks,661unit tests,typecheck,7locale static build,3268public files and approved-photo checks passed.
- Native Chrome156/WebKit27.2: each6initial-input cases plus25integrated table/footer/search-return cases passed.
- Existing wide/prose tables,URL filter/back state,read and saved marks preserved.
- Publication and public smoke remain the final task.

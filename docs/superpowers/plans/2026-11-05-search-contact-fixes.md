# Search input and inquiry round-trip fixes

Approved scope: the three priorities from test-results/next-work-audit-2026-11-05/audit-summary.json and the user's request to implement them on osey.app.

## Constraints
Preserve existing layout, approved portraits, colors, seven locales, search/filter/category and reading/bookmark state. No human-proofreader MCP or Claude Code review. No new services/dependencies or operational-policy edits. Use isolated release build, not Next dev.

## Tasks
1. Adopt early native Academy search drafts before first URL reconciliation. Share the verified native-draft helper with guides without changing guide behavior. Preserve clear, caret, topic URL, SSR node, client transition and Back restoration; prove red/green in real browsers.
2. Carry a bounded, unambiguous inquiry_q search reference from zero-result full/modal search. Display removable metadata and include it only in existing user-initiated email/copy actions. Keep editable subject/body/situation and draft binding intact. Reject malformed/ambiguous handoffs.
3. Carry only validated learning-topic and known section/summary identifiers into inquiry return navigation. Keep canonical sourceHref for email; build a separate same-content/current-locale returnHref. Preserve dirty-draft guard, reference removal, language changes and ordinary navigation.
4. Run meaningful helper/memory/render tests, release checks and native Chrome/WebKit focused PC/mobile/light/dark and seven-language cases. Inspect actual screenshots and retain approved asset checks.
5. Review/stage only scoped changes, commit/push to existing automatic deployment, observe the live version and confirm all three behaviors on production with analytics/API/media blocked.

## Review focus
Early native clear vs untouched URL query; client navigation params and router echoes; query reference vs user-authored fields and per-query memory; invalid topics/anchors or cross-content returns; translated handoffs and reference removal/history.

## Local validation
Release670/670unit tests,typecheck,7locale static build,3265public files and approvedportrait verification passed. Chrome156 and WebKit27.2 each passed9Academy+6Guide input cases and18search/inquiry/learning round-trip cases. Publication and public read-only smoke are the remaining final step.

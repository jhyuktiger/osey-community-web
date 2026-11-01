# Bitcoin clarity and source language implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans, with focused evidence and one fresh whole-change review. Steps use checkboxes for execution tracking.

**Goal:** Complete the user-approved first three priorities: group-return focus, easy prerequisite explanations and verified external-source language/purpose.
**Architecture:** Extend existing bounded Bitcoin entry behavior for the five existing group IDs; revise only three topic guides and their six translations; enrich existing source data and render the existing language-label component in the three source surfaces. No new navigation system, glossary widget or dependency.
**Tech Stack:** Next16.4.3 static export, React19.3, TypeScript7, CSS Modules, existing seven-locale dictionaries and native Chrome/WebKit checks.
**Spec:** User approval “진행해” after the first-three recommendation; precise evidence in DESIGN-IS-2026-11-01/01-evidence.md E1–E3.

## Global constraints

- Preserve approved photos, established layout/separators, blue/yellow branding, seven locales, search and all independent learning state.
- No human-proofreader/MCP wording review or Claude Code review; no new analytics, services, dependencies or financial/email actions.
- Current feature checkout/deployment branch is already authorized. Keep historical untracked DESIGN-IS folders untouched. Stage only task files.
- Priorities4–5 (source→teaching reverse links and deeper factual per-section audit) remain outside this batch.

## Review focus

- Group IDs must be constrained to the real five targets; unrelated hashes and stale routes/input must not steal focus.
- Same-page group selection, cross-route return, Back and localized URLs must retain correct target/focus; original summary/list behavior stays intact.
- Short definitions must preserve custody/security meaning, numerical examples and all six translated equivalents.
- Source language must follow observed destination content, not page locale/title inference. Missing evidence displays an honest unknown cue.
- All30sources remain linked with original IDs/URLs/rights/dates; descriptions specify reading purpose without implying endorsement or exhaustive review.

## Task1 — Group return

Files: src/components/bitcoin-reading-entry.tsx, bitcoin-study-index.tsx, bitcoin-study.module.css; tests/bitcoin-reading-entry.test.ts.
- [x] Add failing behavior tests for accepted group hash focus, same-page group change, unknown fragment and cancellation/cleanup.
- [x] Reuse existing measured-header logic for actual group targets, preserving summary/list and current-URL protections. Add visible group focus styling without layout change.
- [x] Focused tests green; native keyboard continuation remains within selected category rather than jumping to hub top.

## Task2 — Plain prerequisite explanations

Files: src/data/bitcoin-study-guides.json; six src/i18n/messages JSON files.
- [x] Rewrite only UTXO/privacy, upgrades/scaling and custody/backups introductory/technical paragraphs to define input/output, layer2, seed/passphrase/path/airgap/multisig in ordinary language. Short paragraphs, no new UI.
- [x] Update six translations for changed strings, retain prior data IDs/relationships/examples/facts. Existing source content/translation checks verify coverage; do not add tests mirroring prose.

## Task3 — Source language and purpose

Files: src/data/bitcoin-academy.ts, bitcoin-study.ts; Bitcoin starter/topic/resources templates and scoped styles if needed; six dictionaries; focused source-rendering/data test.
- [x] Observe actual30source destinations in primary/public documents; record language evidence and any inaccessible destination, never guess.
- [x] Add optional originalLanguage metadata compatible with existing MediaLanguageLabel; unknown remains explicit. Replace17generic descriptions with concise source-specific purposes.
- [x] Failing rendering test checks source language/purpose visible before click and distinct page/source language; implement using existing component. Display purpose consistently in sidebar/list, without duplicating existing descriptions.
- [x] Translate new purpose/unknown strings into six locales; check wrapped metadata at320px/light/dark.

## Integrate, verify and publish

- [x] Fresh internal Codex review of final changes; no external reviewers.
- [x] Focused tests, typecheck/content checks and existing build:release pass once final code is stable.
- [x] Native Chrome/WebKit group navigation across seven locales and desktop/narrow; source labels/purpose in starter/topic/catalogue; search, original state, noJS and approved portrait preservation checks.
- [ ] Commit only task code/tests/docs, push existing feature branch, observe exact commit Ready100 in existing Cloudflare service, verify public PC/mobile behavior and save publication receipt.

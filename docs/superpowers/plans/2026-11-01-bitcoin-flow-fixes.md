# Bitcoin learning flow fixes implementation plan

> Approved in chat after the read-only 2026-11-01 audit. Preserve current design, approved photos, seven languages, search/learning state and existing free deployment. MCP wording and Claude Code review remain paused.

**Goal:** Correct topic-search reading focus, connect completed starter readers to the18topic guides, and make linked source names discover their explanatory guides.

**Architecture:** Extend the existing Bitcoin reading-entry client component with a narrowly typed target ID, preserving the starter default. Reuse the current hub topic-list anchor for completion CTAs, retaining references as a secondary action. Resolve source metadata only from the search caller's existing resource argument; no new runtime catalogue import or service.

**Workspace:** Continue the authorized deployment feature branch `feat/odyssey-osey-community-mvp`, based on f765bb70efa3189033391c07f961b6e501a9ecdf. Only pre-existing untracked DESIGN-IS audit folders are present; leave them untouched. No main-branch or unrelated changes.

**Spec:** User-approved three-item recommendation; detailed reproduction is in private `test-results/next-audit-2026-11-01/recommendations.md` and `results.json` (four live Chrome/WebKit viewport cases).

- [x] Task1 RED→GREEN: extend reading-entry tests for topic target, same-page hash, query, cancellation and starter isolation; reuse entry on topic routes; verify native focus/Tab/search-back flow.
- [x] Task2 RED→GREEN: completed Home/hub/final starter continue to #bitcoin-topic-list; keep original8 progress and raw sources secondary; avoid duplicate topic shortcut when complete; update exactly needed six translations. Test fresh/partial/all-read/invalid/blocked state and all7localized links.
- [x] Task3 RED→GREEN (parallel isolated search files): include resolved source title/publisher/description in factual topic search; test BIP32 and Bank of England, missing references and unchanged video/episode identities.
- [x] Run focused tests, fresh full release, native PC/mobile/light/dark/seven-language checks and one independent internal Codex source review. Do not invoke paused external reviewers.
- [x] Prepare existing Git/Cloudflare publication with exact commit Ready100 gate and bounded live checks. Actual publication status is recorded afterward in the private completion receipt.

## Review focus

- Existing8 Bitcoin progress and ODYSSEY state never mix with18free-reading topics.
- Hash entry must not steal focus from later input or unrelated fragments/routes; Back restores search.
- Complete and partial readers get distinct valid continuation without duplicate locale prefixes.
- Linked metadata searches preserve strict episode queries and exclude reflection/quiz prompts as facts.
- Narrow translated CTA labels wrap without hiding raw-source access or moving images.

## Execution record

Task1/2: failing entry/completion tests captured before fixes, then14/14 green. Task3: linked-source and compact-BIP RED/GREEN captured by delegated implementer. Final release562/562 with typecheck and six dictionaries covering2062used strings; static3149files/471HTML. Native final receipt72cases,0failures,0runtime/HTTP errors. Core28 multilingual completion/search flows passed; measurement/opener-label fixture mistakes were corrected and rerun, with the original40-case report retained. Final CSS-only alignment rule is covered by28cross-language viewport checks. One independent internal Codex source review found no actionable issues; paused external reviewers were not used.

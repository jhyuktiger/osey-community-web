# Bitcoin flow corrections — 2026-11-01

## Approved change

1. Extend the existing `BitcoinReadingEntry` with exact target IDs for the new topic article and topic-list section. Preserve the starter default and answer alias, current-path/query/hash checks, deferred Header focus handling, input cancellation, cleanup and no-JavaScript reading. Search entry and repeated same-page search now focus the requested article; next Tab stays after its reading content. Topic-list continuation uses the same measured header clearance.
2. Complete readers keep their original8-lesson IDs, count and storage key. Home, hub completion and the last starter's next action lead to the existing18-topic index. The hub retains original resources as a secondary action and avoids duplicating the generic topic shortcut. The resources page also links directly to topic teaching. Fresh/partial/blocked readers retain their original beginner entry. Only one short completion label is added to each of six dictionaries. The complete CTA row uses a scoped margin override so the primary and secondary actions align on desktop and wrap on narrow screens.
3. Topic search resolves linked source title/publisher/description from the existing caller-supplied resource array. BIP32/BIP 32 and Bank of England now find explanatory teaching as well as the catalogue. Compact BIP spellings are search-only aliases derived from source titles; they are not quoted as original text. Global tokenizer/ranking/episode logic, factual-excerpt safeguards and optional/missing-resource behavior remain intact.

No photo, content-guide body, progress store, dependency, service, plan, API key, analytics collection, indexing allowlist or global header was changed. ODYSSEY/Bitcoin state and existing reference access remain independent.

## Evidence

- Before: live audit4 Chrome/WebKit viewport cases on production f765bb70 observed complete readers sent to resources, topic search focus at main-content/Tab back to top, and BIP32's source catalogue without its linked explanation. Private evidence: `test-results/next-audit-2026-11-01/`.
- RED/GREEN: entry/completion and source-search logs retained under `test-results/bitcoin-flow-fixes-2026-11-01/`.
- Final `npm run build:release`: exit0,562tests passed/0failed, typecheck and content checks passed, six foreign dictionaries cover2062used source strings; approved portrait bytes/hashes pass. Static export3149public files/471HTML. Log: `release-final.log`.
- Native local:72retained/follow-up cases passed,0failed,0runtime/same-origin HTTP errors. Chrome156.0.8078.76/WebKit27.2; seven languages at320/1440px, fresh/partial/complete/blocked progress, repeated same-page search, keyboard entry/Tab, Back query restoration, source-title/publisher searches, resource continuation, original8progress and independent ODYSSEY state, and no-JavaScript reading.
- Root visually inspected final Korean desktop and Spanish narrow completion screens. Final CTA alignment was measured across28engine/language/viewport combinations.
- One independent internal Codex review of the diff found no actionable findings. Reviewer did not rerun the full release/browser suites. External MCP wording and Claude Code review remain paused.

The initial browser harness used an incorrect opener label and sometimes sampled native hash focus before the existing two-frame correction. All six affected fixture checks were corrected and rerun, without product error suppression. The original40-case report (`qa/base-results.json`) remains separate from the final72-case receipt (`qa/final-results.json`).

All browser fixtures set DNT/GPC before navigation, use synthetic state in ephemeral contexts, and block mutations, off-origin content, API and telemetry. These are browser-engine viewports, not physical-device, native-speaker or recruited beginner tests.

## Publication

The exact commit, Cloudflare Ready100 gate and bounded public results are recorded after publication in the private `test-results/bitcoin-flow-fixes-2026-11-01/completion-receipt.json`. That receipt is the publication authority; this document records build-time checks.

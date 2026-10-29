# Node Layout Refinement Verification

Baseline2540e1c. User approved item4: fold supporting node information and reach comparison sooner while keeping important terms visible. The user also explicitly disabled MCP content proofreading until requested again; no such service was called.

## Scope
- /nodes opts into `foldSource`. Its two semantic policy rows,25% to20%,2026.11.01 new-node scope, unchanged-benefits statement and non-cash-rate qualification remain visible.
- The original policy applicability paragraph, original PNG link and announcement metadata are inside the existing native disclosure. Seven localized summary labels name the policy/source content.
- Existing vocabulary and V5 page39 source context are inside a separate native reference disclosure, initially closed. Existing source wording, metadata, PDF fragment and qualifications are retained.
- Spacing/type changes are scoped to this opt-in presentation. The shared update guide's normalized policy DOM remains identical. NodesPanel, brand/photo assets, source data, search/learning state, dependencies, infrastructure and analytics were not changed.
- Updated the existing glossary browser fixture to open the newly folded node references before exercising the glossary. Recorded the new proofreading preference in AGENTS.md.

## Checks
- Release checks passed: current content consistency,480 unit tests, typecheck, six foreign source compilations/seven locales and1899 public export files. Approved portrait asset checks passed.
- Focused native acceptance passed24/24 in Chromium156.0.8078.48 and24/24 in WebKit27.2. Covers KO1440/768/390/320, all seven locales390, dark1440/768/320, real doubled policy/reference text at320, keyboard/no-JavaScript disclosures, original-source facts and links, default3 to9 comparison rows, query/Back/hash focus and unchanged shared-guide markup.
- At390, KO selection moved from1483 to939px in Chromium and1459 to940px in WebKit. Across tested KO widths, selection moved384–695px earlier. Screenshots and geometry are retained as before/after evidence.
- Independent fresh-context code review found no Critical/Important product issue. Its minor stale glossary-fixture assumption was updated. `git diff --check` passed.

## Additional regression limitation
The existing glossary browser script passed4/5 groups. Its synthetic640px viewport with `body { zoom: 2 }` reports document width652 versus640. Diagnosis reproduced exactly the same12px overflow on the unchanged production baseline /nodes and /about, and on the new local page. Only the shared header tools/menu extend to652; policy/reference/glossary content remains within581. Unwrapping the new reference does not affect it. CSS body zoom leaves viewport media queries at640, so the existing360px compact-header rule does not activate. This is a pre-existing shared-header condition, not a new reference-layout failure, and was not hidden or marked passing. Focused doubled-text tests at320 passed both engines.

## Publication and evidence
Publish through the existing Git-connected service only; no token, plan, permission, domain, binding or migration changes. Exact commit/version identity and passive public results are recorded after deployment in ignored `test-results/node-layout-refinement-2026-10-30/`. Public checks use isolated contexts, same-origin GET/HEAD only and block APIs/telemetry/mutations/external media. No physical-device, real-person usability, external video playback or contact-submission claim is made.

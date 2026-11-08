# Safari reading return implementation plan

**Goal:** Make the approved StockFi reading returns independent of speculative route requests and reliably restore the requested reading fragment in PC/mobile browsers.

**Architecture:** Keep the validated structured origin builder and every existing href/label. Use ordinary browser navigation only for those explicit project-reading returns. Disable speculative fetching for footer, related-guide and inquiry reference links; even brief keyboard focus could start a request chain that outlives the departing document. The header retains its existing intent-based loading.

**Tech stack:** Next16.4.3, React19.3, seven-language static export, existing CSS/assets, native Chrome/WebKit. No dependency or service additions.

**Spec:** The user's request to diagnose/fix the published Safari return failure, preserve design/photos/search/learning, verify PC/mobile and deploy without MCP/Claude Code review.

## Evidence and limits

- Original published run: nested 08 return timeout and ten simultaneous HEAD-prefetch access-control errors. Original upstream request/lifecycle was not recorded, so its first network failure cannot be asserted.
- Controlled HEAD hold/rejection still returned correctly: a pending HEAD is not the navigation blocker.
- Controlled navigation RSC rejection reproduced the exact ten-error URL set/stack: RSC failure → browser fallback → unloading → speculative HEAD work rejected by WebKit. Native return alone still emitted five unrelated speculative HEAD errors, so that incomplete candidate was rejected.
- A separate exact-flow run committed the Academy URL/DOM but retained the guide's bottom-clamped scroll position through ten seconds. It had no transport errors. Avoiding this cached SPA-fragment path is part of the return fix.
- The first application candidate passed both degraded-request viewports, but fast Tab→Enter still reproduced one unload error through the preceding inquiry link's focus warming. Disable auxiliary warming as well. Chrome history restored the correct URL/filter/fragment geometry while focus was on body; respect browser-owned history focus rather than imposing the explicit-click focus contract on it.
- Architectural follow-up: guide-only suppression is insufficient for a complete round trip. Published16e007e passed the original return cases, but the extended WebKit native-Back case reproduced three errors from Academy automatic01/08/StockFi prefetch. The complete case had only four HEAD paths:01,03,08 and the StockFi guide. Apply the same cold default to participating Academy result/resume/default lesson links and the project-guide entry. Keep explicit intent opt-ins and shared-transition markup.

## Constraints and review focus

- Preserve validated paths, exact bounded query/category, nested list origin, seven languages, read/bookmark state, ordinary library/checklist/inquiry contracts and modified-click semantics.
- Keep existing classes, layout, portrait bytes, content, financial/source metadata and current deployment branch.
- Observe errors rather than filtering them; retain negative experiments and use the existing bounded timeouts.
- Verify idle work is absent while deliberate pointer/keyboard navigation still works. Native return must keep the actual fragment visible below the fixed header.
- MCP wording review and Claude Code review stay paused. Native browser emulation is not physical-device testing.

## One implementation task

- [ ] Create `scripts/verify-safari-reading-return.mjs`; observe the current release fail the degraded-request/error-free return contract before editing the application.
- [ ] In `src/components/guide-return-link.tsx`, render the accepted project-origin return as an ordinary anchor. Keep normal/checklist return handlers and fallback destinations, using `IntentLink` for their existing client navigation.
- [ ] Set `prefetch={false}` without changing hrefs/classes/handlers in `footer.tsx`, `related-guide-link.tsx` and `inquiry-context-link.tsx`. The header's existing intent loading remains unchanged. Do not add UA detection or global fetch/error interception.
- [ ] Disable automatic loading in `academy-result-link.tsx`, `academy-resume.tsx`, `project-guide-link.tsx` and the default branch of `academy-lesson-link.tsx`. Preserve explicit `prefetchPolicy="intent"`, IDs, labels, return callbacks, query handling and transition identities.
- [ ] Update the existing600ms motion check to delay a real post-click payload instead of waiting for intentionally removed hover prefetch. Retain its reading/navigation/frame assertions and verify the cached shared-title/number pairs.
- [ ] Confirm the controlled regression passes for desktop/mobile Chrome/WebKit, filtered list cycles, native history, keyboard activation, saved/read state and all established seven-language StockFi flows.
- [ ] Run `npm run build:release`; inspect changed navigation/screens and record actual results and causal limits.
- [ ] Commit only task files, push the existing deployment branch and verify fresh public PC/mobile normal and degraded-request flows. Preserve historical untracked folders.

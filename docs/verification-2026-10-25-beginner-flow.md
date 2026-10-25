# Beginner information flow — 2026-10-25

The user approved improving first-time visitor understanding while preserving the existing visual identity, OSEY photo, search, learning and all six languages. The future operator after acquisition remains undecided. No administration, accounts, hosting plan or paid service changes are included.

## Resulting behavior

- Home explains ODYSSEY as a proposed business concept and OSEY as video/text guidance, retaining the existing slogan, two actions and photo.
- `/start` answers three questions before the optional technical topic chooser: what the project is, what OneAI proposes and what conditions to check. A single main link enters the first explanation.
- The overview path uses existing stable lesson IDs01(project),02(OneAI plans),05(node/participation conditions), then the existing localized participation checklist. Other five topic paths retain their references.
- A valid overview context offers one primary next explanation and hides the competing public-video sequence. Direct EP links and specialist topic media sequences remain. Related detailed guides use native disclosure; sources and important conditions remain visible.
- The topic chooser defaults closed but valid explicit topic URLs reopen it, preserving selection, browser back/forward and contextual returns. Reading/bookmark storage IDs remain unchanged.
- Thirteen new source keys have five translated equivalents; beginner continuation labels are authored in all six locale records. Original photo bytes and media IDs remain unchanged.

## Verification

- `npm run build:release`: PASS; catalog7 public videos/8 guides,324 unit tests, TypeScript, all5 translation dictionaries, full6-language static export1612 public files. Packaging validates original assets and source/credential exclusions.
- `TEST_BASE_URL=http://127.0.0.1:7593 node scripts/verify-beginner-flow.mjs`: Chromium156 PASS16/16.
- Same command with `PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers TEST_BROWSER_ENGINE=webkit`: WebKit27.2 PASS16/16. Final reports in `test-results/beginner-flow/chromium-complete` and `webkit-complete`; both errors arrays empty, exits0.
- Matrix: all6 locales390px; KO1440 light/dark and390 dark; ES/ID320 light. Verified actual sequential entry/continuation/completion, optional topic/history/keyboard, raw media sequence, search/bookmark/read persistence, language-sheet geometry/context, mobile menu close and theme controls; no-JS initial native entry also checked.
- Eleven approved image hash checks per engine matched. Root inspected home/start/next/terminal screenshots, including KO390,KO1440dark,ES320.
- Browser baseline failed correctly against the previous export because the new first explanation did not exist. Behavioral unit tests also failed before overview sequence/finish changes, then passed.
- QA harness negative filter: unmatched TEST_CASE exits1 rather than passing an empty result set. Initial WebKit request-cancellation error was traced to reloading while new read-state prefetch remained pending; draining current requests before reload resolves it. Initial supplemental header selectors were corrected to use the actual Home nav and established theme-driver visible label interaction. Final full runs are clean; failed diagnostic runs are retained separately.
- Independent read-only whole-diff/task review: no blocking product findings. Optional empty-test-filter guard was implemented and re-reviewed. No full-safety or human-comprehension certification is implied.

## Boundaries and reproducibility

Active regression runs require loopback and block telemetry, real email actions, media embeds and non-GET network actions. Public acceptance is a separate passive GET/HEAD check after an exact-SHA Cloudflare deployment. Its receipts live in `test-results/beginner-flow/public`; this document records local verification, not a prospective deployment success.

`verify-beginner-flow.mjs` is the current scoped check. Older dated release fixtures, including `verify-learning-path-continuity.mjs`, retain the former overview path and visible chooser assumptions; indiscriminate historical browser collections are not an asserted release gate.

Mobile means viewport emulation, not a physical phone. No first-time adult or child comprehension study, viewing completion, email sending or commercial outcome was measured. Critical project facts, current service availability and rights remain source-qualified.

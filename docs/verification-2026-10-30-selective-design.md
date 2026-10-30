# Selective OSEY design criteria — 2026-10-30

Baseline commit: `195bdf67e4824f6c1a981b5bc59dda6b13c91ddb`.

The user approved adopting useful ideas from `elayadesign/ai-design-skills` while preserving the existing OSEY site. This is a small standards and interaction-state refinement, not a visual redesign.

## Scope

`docs/osey-design-quality.md` adapts the useful criteria into the site's existing context: clear next actions, readable multilingual text, consistent spacing, complete relevant states, and evidence-based iteration. `AGENTS.md` and the README link it for future UI work. The external skill is not installed, copied wholesale or added as a dependency.

Existing colors, fonts, icons, navigation, layout, images, source material, search/learning behavior, storage, seven languages and free hosting remain the reference. The document does not resume external proofreading MCP or Claude Code review. No public copy, numeric condition, translation or policy wording changes are planned.

A bounded source check found one actionable state inconsistency. The shared secondary-button hover selector has greater specificity than the disabled selector, so a disabled inquiry-copy button can acquire an enabled hover background and border. The primary hover selector also matches an `aria-disabled` email link. Two guarded hover selectors now exclude disabled cases while preserving existing selector specificity and every declaration value.

## Verification record

Evidence is recorded under `test-results/selective-design-2026-10-30/`.

Native baseline checks reproduced the hover inconsistency in all eight combinations of Chrome156/WebKit27.2, desktop1440/mobile390 and light/dark. The copy-pending case used a deferred local clipboard write on the real composer. The real email link's aria-disabled attribute and the inherited fieldset-disabled condition were explicit local fixtures. No email, system clipboard, video or API submission was used.

Final native checks passed all eight target combinations and42 bounded home/guides/support route views across the seven languages. Disabled hover backgrounds/borders now stay stable; enabled hover and focus, disabled base styling, copy-success state, inquiry focus and approved photo geometry/hash match baseline. The final eight home screenshot receipts match the baseline pixels. One strict initial comparison measured183 pixels with a maximum one-level RGB difference inside the unchanged header logo; its original failure and diagnostic remain recorded, and the one interrupted case passed on its sole targeted retry. No product change followed browser verification.

`npm run build:release` exited0: publication-content validation,539 tests passed/zero failures, typecheck, all six dictionaries covering1886 source strings each, approved portrait hashes and2360 static public files. Relative documentation links and `git diff --check` passed. Internal source review confirmed that the adapted criteria preserve the requested scope and that `:where(:not(:disabled):not([aria-disabled="true"]))` preserves both hover selector specificities. Product source changes are limited to those two guards in `globals.css`.

Page, HTTP and transport errors were zero. Successful HEAD probes cancelled after HTTP200 are retained separately in the native request log. All owned contexts, browsers and loopback servers were closed. The checks use native browser engines with emulated viewport sizes; they do not certify physical devices, native-language review or actual novice comprehension.

The post-commit Cloudflare version/commit/Ready100% gate and bounded public checks are recorded separately in the ignored evidence directory once observed. Local build success alone is not treated as production deployment success.

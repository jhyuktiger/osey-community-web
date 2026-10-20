# Language selection layout stability — 2026-10-21

## Cause and change

The mobile language sheet already locks background scrolling using `body.style.overflow = 'hidden'`. When classic scrollbars occupy space, hiding the bar expands the available page width. At 390/520px the original page's language/search/menu positions and home-search/journey widths changed by exactly 15px. The desktop language details menu does not lock scrolling and did not exhibit this shift. Ordinary headless Chrome hides scrollbars, so the earlier no-overflow checks did not detect this case.

The only application change is `html { scrollbar-gutter: stable; }` in `src/app/globals.css`, retaining the viewport's classic scrollbar space during a modal lock. Native overlay behavior, dialog lifecycle/focus, existing design, approved portrait, search and learning code are unchanged. No JavaScript width compensation, custom scrollbar styling or browser setting changes are added to production. A short non-overflowing page may also reserve a classic gutter; overlay scrollbars do not gain an extra gutter.

## Verification

- Behavioral RED: the new regression script failed on the old static build with `language.x moved 15px`, also recording the exact change in search/menu coordinates and journey-label edge. The corrected layout records **0px** x/right/width change for all tracked elements in the 32 main Chrome cases.
- Chrome: 34 cases confirmed across six editions at 390/1440, additional Korean 320/520/760/761 boundary widths, native/hidden and measurable 15px classic scrollbar fixtures, repeated open/close, scroll lock, focus/overflow restoration, scrolled open and desktop resize. The classic fixture removes Playwright's `--hide-scrollbars` default; native mode keeps the shared launch helper. The initial fixture-width failure and genuine application RED are retained separately.
- WebKit 27.2: 7 native-mode cases confirmed, KO/EN 320/520/1440 plus scrolled open/resize. Native mode has no classic gutter on this machine; classic-gutter removal was reproduced and verified in Chrome, not simulated as a Safari result.
- The initial two scrolled Chrome cases and one WebKit case exposed Playwright's locator auto-scroll of a sticky header before `pointerdown`. Instrumented real-coordinate clicks preserve 230px through pointerdown, modal opening and focus. Only those test actions were corrected to use a visible, hit-tested pointer location; exact scroll/geometry assertions remain. Those three scoped retries passed. Original reports remain intact; no application focus/scroll workaround was added.
- Existing language-choice/live route/manual read/bookmark scenario and JavaScript-free native language navigation: 2 groups PASS. Classic-scrollbar search and PDF-preview open/close on 390/1440: 4 groups PASS, including focus restoration.
- `npm run build:release`: PASS — 182 unit tests, TypeScript, all five translated builds, image provenance, 1,555-file static export. Log `/private/tmp/osey-language-layout-build.log`.
- Fresh independent review approved the minimal application change. `git diff --check` and regression-script syntax passed. Preexisting `DESIGN-IS-*` directories are excluded.

## Evidence and repeat commands

Ignored records: `test-results/language-layout-shift/` (instrumentation/cross-modal probes) and `test-results/language-layout-stability/` (RED, local matrices, scoped retries and screenshot pairs). KO 390/520/1440 before/open/after screenshots were inspected. Public rollout checks and screenshots are recorded separately after the Git build in `public-chromium/` and `public-actual/`.

```sh
TEST_BASE_URL=http://127.0.0.1:3003 TEST_REPORT_DIR=test-results/language-layout-stability/local-chromium node scripts/verify-language-layout-stability.mjs
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers TEST_BROWSER_ENGINE=webkit TEST_SCROLLBAR_MODES=native TEST_LOCALES=ko,en TEST_WIDTHS=320,520,1440 TEST_REPORT_DIR=test-results/language-layout-stability/local-webkit node scripts/verify-language-layout-stability.mjs
TEST_BASE_URL=https://osey.app TEST_LOCALES=ko,en TEST_WIDTHS=390,1440 TEST_REPORT_DIR=test-results/language-layout-stability/public-chromium node scripts/verify-language-layout-stability.mjs
```

These are real browser/viewport checks, not physical-device testing. The regression harness does not replace application logic or relax the shared five-second request deadline.

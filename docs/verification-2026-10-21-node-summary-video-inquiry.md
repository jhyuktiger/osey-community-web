# Node learning summary and video inquiry — 2026-10-21

## Delivered scope

- Academy guide 05 replaces its repeated point list and long paragraph with a short overview, two visible benefit-change rows, and separate conditions. Values, effective date and original notice come from `nodeBenefitPolicy`. Both changes remain **25% → 20% for nodes newly joining from 2026-11-01**; other benefits/rules remain unchanged according to the supplied notice. Computing percentages are distinguished from cash returns. The original notice and V5 page 39 remain separate sources.
- The two published video players link to the existing inquiry composer. A literal allowlisted `video-01` or `video-05` identifier resolves the trusted video title/episode, localized learning-page URL and YouTube URL. The prepared email and copy text include this reference; custom subject/body/situation remain editable and unchanged. Removing the reference preserves the draft. Pending guide 02 has no video inquiry CTA.
- Existing design, approved portrait, immediate no-autoplay video loading, episode search, learning order/Back state, read/bookmark IDs, inquiry validation/dirty-navigation protection, and FAQ/guide inquiry references are preserved. Five translated editions receive all new text. No email is sent by the site or verification scripts; no backend, hosting, token or billing change is introduced.

## Verified release candidate

- `npm run build:release`: PASS — 182/182 unit tests, TypeScript, five translated builds (1,197 source strings per edition), approved-image provenance and 1,555-file static export. Build log: `/private/tmp/osey-node-summary-inquiry-build.log`.
- Chrome: 39/39 focused groups PASS, errors 0, 32 layout measurements. Six editions at 320/390/1440 for the summary; 390/1440 for inquiry context. KO/EN also cover JavaScript-free fallback, keyboard summary focus, dirty-navigation cancellation/Escape, EP.02 discovery/Back, stable reading/video orders and manual read state. Pending/unknown video context is rejected; authored text is absent from network/storage. Portrait and original notice bytes match their SHA-256 records.
- WebKit 27.2: 12/12 groups PASS, errors 0, KO/ES 320/1440 plus KO fallback/navigation checks. The shared five-second browser settling deadline is unchanged.
- Original static output was checked first and lacked the new summary/CTA. A test initially compared the trusted Shorts source URL to the player's separate `watch` fallback URL; the harness was corrected to assert each exact address separately. Existing Academy `from` context was also preserved in navigation expectations. The interrupted run is retained separately. No product change was needed for those test expectations.
- Four screenshot refresh groups passed after excluding the offscreen fixed skip link from element captures only. Application CSS/keyboard behavior was unchanged.
- Fresh independent code/content review found no remaining actionable application defect. `git diff --check` and browser-script syntax checks passed.

## Evidence and repeat commands

Ignored evidence is under `test-results/node-summary-video-inquiry/`: `red/`, `local-chromium-interrupted/`, `local-chromium/`, `local-webkit/`, `screenshot-refresh/`. Summary and inquiry screenshots were visually inspected for the release candidate. The later public rollout is verified separately using `public-chromium/`, `public-deployment/` and `public-actual/`; these paths are intentionally outside Git.

```sh
TEST_BASE_URL=http://127.0.0.1:3003 TEST_REPORT_DIR=test-results/node-summary-video-inquiry/local-chromium node scripts/verify-node-summary-video-inquiry.mjs
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers TEST_BROWSER_ENGINE=webkit TEST_BASE_URL=http://127.0.0.1:3003 TEST_LOCALES=ko,es TEST_WIDTHS=320,1440 TEST_REPORT_DIR=test-results/node-summary-video-inquiry/local-webkit node scripts/verify-node-summary-video-inquiry.mjs
TEST_BASE_URL=https://osey.app TEST_LOCALES=ko,en TEST_WIDTHS=390,1440 TEST_REPORT_DIR=test-results/node-summary-video-inquiry/public-chromium node scripts/verify-node-summary-video-inquiry.mjs
TEST_BASE_URL=https://osey.app TEST_STATIC_EXPORT=1 TEST_SITE_INDEXING=public-guides TEST_REPORT_DIR=test-results/node-summary-video-inquiry/public-deployment node scripts/verify-deployment.mjs
```

Matrices fixture only YouTube transport; no email action is launched and no playback/audio/captions are asserted. Actual public-player captures are separate. WebKit/mobile viewport checks are browser-engine checks, not a physical iPhone test. Deployment uses the existing free Cloudflare Git build on `feat/odyssey-osey-community-mvp`. Preexisting audit directories are excluded from this change.

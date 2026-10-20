# Episode discovery and continuation — 2026-10-21

## Delivered scope

1. Explicit EP2/EP02/EP.02, fullwidth and native episode labels normalize to an exact episode token. Episode2 does not match episode20, dates2026 or `sep` in unrelated English words. Attached CJK topics preserve conjunction matching and original Unicode highlight ranges. Ordinary numeric/topic searches retain their earlier behavior.
2. Published global-search results lead with the actual video title and separately identify its stable learning guide. Home/Academy show the two released videos as compact rows, separate from the eight-guide reading curriculum. All six page editions are covered.
3. EP.01 at guide01 links directly to EP.02 at guide05; EP.02 links back to EP.01. The existing reading path remains01→02 and05→06 with explicit learning-guide labels. No pending video is invented, no autoplay/loading gate is added, and visiting/continuing a video does not mark a guide read.

The approved OSEY portrait, theme/palette, filters, local reading/bookmarks and original-language labels are preserved. New published entries carry the current validated Academy search/category; old reading-row scroll tickets are cleared only for this new entry path. Existing curriculum-result restoration is unchanged. No inquiry, policy-summary, hosting, token or billing changes were included.

## Verification

- `npm run build:release`: PASS —177 unit tests, TypeScript, five translated builds (1,186 authored strings per edition), approved-image provenance and1,547-file static export.
- Regression red→green: compact episode query; actual-title preview; exact episode/date boundaries; CJK compound and grapheme offsets; video sequence independent from guide IDs; filtered published entry; stale reading-row restore clearance.
- Chrome:51/51 groups PASS across six editions at390/1440, six320px narrow views, KO/EN JavaScript-free native links, modal/page/Academy search, origins/Back and manual learning state.24 exact browser-selected approved portrait SHA-256 checks. No runtime or first-party transport errors.
- WebKit27.2:21/21 groups PASS at KO/ES320/1440, native fallback, filters/Back/reading state and video continuation. No runtime or first-party transport errors.
- Five affected legacy assertion groups passed. A legacy next-step check initially stalled on YouTube's external logging request; its unchanged local behavior was rechecked with a YouTube-only transport fixture. Shared settling deadlines were not weakened.
- Fresh independent review found filtered-entry context loss and unspaced CJK-query gaps; both were fixed, retested and re-reviewed with no remaining actionable finding.
- `git diff --check`: PASS.

Browser matrices replace only YouTube transport and do not assert playback/audio/captions. Post-deployment real-player captures are separate. Viewport/WebKit checks are browser-engine tests, not physical iPhone testing.

## Evidence and repeat commands

- Ignored evidence: `test-results/episode-discovery/local-chrome/`, `local-webkit/`; baseline failures retained in dedicated red folders.
- Clear comparison screenshots: `local-chrome/ko-1440-academy-ordered-sections.png`, `local-chrome/en-390-academy-ordered-sections.png`.
- Public checks/captures are saved after rollout in `public-chrome/`, `public-deployment/`, `public-actual/`.

```sh
TEST_BASE_URL=http://127.0.0.1:3003 node scripts/verify-episode-discovery.mjs
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers TEST_BROWSER_ENGINE=webkit TEST_BASE_URL=http://127.0.0.1:3003 TEST_LOCALES=ko,es TEST_WIDTHS=320,1440 node scripts/verify-episode-discovery.mjs
```

Deployment uses the existing development branch and existing free Cloudflare Git build. Audit folders from prior work are excluded from the commit.

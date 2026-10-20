# EP.02 publication — 2026-10-21

## Verified source and placement

- User-provided Shorts: https://www.youtube.com/shorts/ZnJChR1Oc10
- YouTube player metadata and a real video frame confirmed the title `노드, 도대체 뭘 사는 걸까요? | EP.02`, 62-second portrait video, Korean source language. Korean automatic captions and burned-in Korean text were observed; translated audio or subtitles are not promised.
- The video explains nodes. It belongs with the existing node summary `/academy/05`, rather than the unrelated OneAI summary `/academy/02`. Existing guide IDs/order, bookmarks, reading marks and resume history are preserved. The page eyebrow now identifies the guide number separately from the video's actual episode title.
- Home Academy section and Academy hero link directly to the new video. Published-video count is now two. New title, shortcut and channel copy are translated into all five additional editions; the source-language label remains Korean.
- Immediate privacy-enhanced YouTube embed, no autoplay, manual reading checks, summary shortcut and external YouTube fallback use the unchanged shared player. Approved portrait assets are unchanged.

## Verification

- `npm run build:release`: PASS — 163 unit tests, TypeScript check, all five localization builds (1,186 source strings each), portrait provenance checks and static export (1,561 public files).
- `tests/global-search.test.ts`: new node-guide mapping regression verified red before data change, then 5/5 tests passed.
- Focused Chrome publication coverage: 17 unique groups passed across scoped runs — six editions at 390/1440px, source-language labels, exact iframe destination, translated-title search, manual read state, saved guides, home/Academy shortcuts and original portrait, plus Korean/English 320px JavaScript-free fallback.
- WebKit: 6 groups passed — Korean/Spanish at 320/1440px, Korean JavaScript-free fallback, no runtime/first-party transport errors.
- Existing EP.01 immediate-player and back/next learning regression: PASS.
- `git diff --check`: PASS.

Chrome's first run exposed two test assumptions (English `EP.02` can also match the existing OneAI guide's generic episode label; static export correctly uses optimized portrait variants). Assertions were corrected without changing search behavior or images. Initial failures and scoped passing reruns are retained separately under ignored `test-results/episode02/`.

Browser matrices replace only YouTube transport to isolate local layout/state. They do not assert playback, captions or audio. Real YouTube metadata/frame inspection was separate; post-deploy public captures use the real embed.

## Re-run

```sh
TEST_BASE_URL=http://127.0.0.1:3003 node scripts/verify-discovery-ep02.mjs
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/odyssey-webkit-browsers TEST_BROWSER_ENGINE=webkit TEST_BASE_URL=http://127.0.0.1:3003 TEST_LOCALES=ko,es TEST_WIDTHS=320,1440 node scripts/verify-discovery-ep02.mjs
```

Deployment uses the existing development branch and free Cloudflare Git build. No service, token scope or billing setting was added or changed.

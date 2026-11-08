# OSEY voyage game integration

Install the user's finished “출항! 오세이호” package and make it discoverable without replacing existing photos, motion, search or learning. Preserve ODYSSEY blue/Bitcoin yellow and seven locales. No MCP wording or Claude Code reviews. Prior post-notice recommendations remain outside this implementation.

## Integration choices

- Launch one standalone canonical `/game?lang=…` document with ordinary anchors. Map site `zh-CN` to game `zh`; keep one game package instead of seven copies. Never prefetch game code/audio on the home page.
- Add a localized header/mobile-menu link, a compact home entry after StockFi and a secondary Academy card after the published videos. The fruit/world-voyage game is a separate leisure activity; existing learning order and completion are unaffected.
- Include a single game search result. Game pointer/Enter navigation loads a document while existing search results retain Next navigation and query/selection/Back state.
- The standalone wrapper has a safe-area return strip linking to the selected-language home and Academy. Its iframe fills the remaining viewport, preserving the original canvas coordinates. Fetch only the trusted same-origin `player.html` into `srcdoc`; retain existing global `X-Frame-Options: DENY`. Validate bridge origin/source and allowlisted languages. Provide loading, failure/retry and no-JavaScript guidance.
- Copy the supplied original without overwriting it. Keep the 22 MP3 files byte-identical. Minimal player patches cover base/metadata, initial language and language bridge, localized Academy exit, Escape pause, and reproduced narrow toggle/landscape instruction overflow. Original art, sprites, scoring, city progression and sounds remain.
- Preserve the current Cloudflare drop-trailing-slash policy. `<base href="/game/">` resolves assets. Add a canonical directory noindex alias in header generation; no expansion of public indexing or browser permissions.

## Ownership and checks

1. Package: `public/game/**`, runtime tests and private source/distribution manifest. Test bridge validation, language mapping, assets, loading and direct routes. Native original preview established 320px English toggle and landscape Start clipping before fixing.
2. Site: shared typed game labels/links/card, header, home, Academy and search handling, focused render/navigation tests. Preserve no-game-asset requests before activation, inquiry exit guards, native modifiers and existing reading/search restore.
3. Infrastructure: canonical game header test, exported byte/route metadata guards, isolated build and existing release/push workflow. No new dependencies, API, account, analytics or paid service.
4. Native pre-release: actual local Cloudflare canonical routes/headers/audio, seven languages and Chinese mapping, PC/mobile/landscape, keyboard pause and navigation, local progress/storage denial, postcard download/share contract, header breakpoints, dark/light, reduced motion, existing photos/search/learning.
5. Freeze product sources before `build:release`; validate the fresh export. Stage only task files, publish the existing branch, wait for actual deployment, then verify public game, discovery links and assets. Keep browser-emulation limits explicit; do not claim physical-device or native-speaker review.

# Manual Home walkthrough and language-specific media

**Goal:** Replace the conditional automatic Home popup with a dependable visible tutorial launcher, and allow future localized source videos to follow page language.

**Approved design:** User approved the chat recommendation: a compact thumbnail and “사이트 이용법 · 22초” above the Academy feature on desktop and below the first-start actions on mobile, opening the existing manual player without autoplay. Keep the original portraits, hero actions, search, learning, blue/yellow branding and seven locales.

**Architecture:** Reuse one native dialog/controller across two responsive Home launcher locations; exactly one launcher is visible at a time. A provider wraps server-rendered Home children without moving or rebuilding hero content. Start and wallet guide continue using the default manual launcher. Shared media catalogue chooses the requested page language or explicitly labeled Korean fallback; only verified existing Korean media is registered.

## Work

- [x] Confirm the current auto-open/dismissal conditions and approved placements.
- [x] Add a small typed shared media resolver and meaningful language/fallback tests; preserve original asset bytes.
- [x] Remove automatic opening/dismissal code. Add the compact thumbnail launcher and shared manual dialog context, with same-page CTA state preservation.
- [x] Place visible entry points responsively; keep one player and keyboard access, and handle viewport changes without trapping focus.
- [x] Update generated locale call sites/short launcher labels and existing Home test boundaries.
- [x] Run required release checks plus native PC/mobile, themes, seven languages, manual playback/lifecycle, storage/URL, responsive positioning and preserved state checks.
- [x] Inspect the final implementation independently within Codex; external MCP proofreading and Claude Code remain paused.
- [ ] Commit/publish through the existing Git/Cloudflare service, verify exact Ready100 version and bounded public checks. Store completion receipts in ignored test-results.

## Edges

No automatic playback/audio or modal opening on first, repeat, hash/query or storage-blocked visits. The retired dismissal record cannot hide manual access. Both responsive Home buttons control the same dialog; on close after a breakpoint change, focus must reach the currently visible launcher. Read/video/bookmark state stays independent. Future translated media must use its own poster, duration and source-language label, never mislabel the Korean fallback. No new hosting service, dependency or charge.

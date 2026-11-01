# Site usage video series implementation plan

> **For agentic workers:** Use executing-plans with bounded parallel implementation. Keep the existing approved feature branch and deployment workflow.

**Goal:** Place the seven supplied Korean feature tutorials where their actual content is useful, with an accessible ordered viewing path independent from Academy lecture episodes.

**Architecture:** Extend the existing manual `SiteHelpVideo` dialog and language-aware media catalogue. Add one compact contextual launcher on relevant existing pages and a seven-topic list on Support. Reuse the current player; explicit previous/next selections change the video without autoplay. Existing walkthrough and wallet-safety files, Home layout, Academy YouTube IDs, learning stores and Bitcoin content remain unchanged.

**Scope authority:** User requested content inspection and appropriate insertion after receiving all seven files; the seventh attachment completes delivery. Existing publish and PC/mobile validation authorization remains in effect.

## Constraints and decisions
- Input EP01..07 are site usage tutorials, not public Academy lecture episodes. Do not replace or renumber lectures.
- Use accurate KO recording labels on every page language, retaining future locale-specific media selection.
- Keep original attachments unchanged. Publish optimized 720x1280 H.264/AAC derived copies with fast-start and extracted posters, recording original and derived hashes, full decode and durations.
- No external wording MCP, Claude Code, new paid hosting, new dependency, or new analytics.
- Preserve approved photos, separators, colors, existing walkthrough and wallet-safety media bytes, search, progress, and bookmark state.
- Local Whisper transcripts and sampled frames establish content; generated transcripts have ASR limitations and are not claimed as certified captions.
- EP07 describes responsive screens, not cross-device learning-state synchronization. Describe it without implying account sync.

## Review focus
- Previous/next changing clip must pause old audio, reset playback and failures, update title/language/duration/poster/guide target together, and never autoplay.
- Closing, Escape, route changes and unmount stop playback and return focus where appropriate. No nested dialogs.
- A selected guide on the same route with a fragment must navigate to the actual section rather than silently swallow the jump.
- Existing tutorial launchers keep their original labels and media after a user browses the new series. Reopening starts the launcher's own clip.
- Small screens and long translations must not overflow; only opened videos request media. Source language remains Korean for all current uploads.

## Task 1: Inspect and prepare seven verified media assets
- [x] Verify exact seven paths, duration, codec, resolution, local speech and frames; record content mapping.
- [x] Encode web copies and extract content-representative posters; record provenance and verify full decode, duration, aspect, size and fast-start.
- [x] Extend approved media manifest without changing existing entries.

## Task 2: Add typed content and localized metadata
- [x] Add seven distinct feature kinds and deterministic seven-item order, honest descriptions and related guide targets.
- [x] Add per-locale-selection records for supplied KO media; preserve the two previous entries and fallback rules.
- [x] Add six translations for all new source copy; no changes to previous dictionary entries.
- [x] Add meaningful tests for seven distinct media mappings, ordered boundaries, language fallback and unchanged old recordings. Observe failure before implementation.

## Task 3: Extend the existing player and integrate contextual links
- [x] Add explicit previous/next viewing within the existing dialog with clean playback, close/focus and same-page guide behavior.
- [x] Add compact Support list with an anchor and task-nav entry. Add contextual launchers for source-check guide, About terminology, Nodes, Staking, Academy and Search.
- [x] Add a link from the existing general walkthrough dialog to the feature tutorial list; keep Home markup/placement unchanged.
- [x] Test real rendered output/localization and native dialog interactions rather than source-pattern-only assertions.

## Task 4: Verify, review and publish
- [x] Run focused tests, content/type checks, full release build and fresh internal code review.
- [x] Native Chrome/WebKit at mobile/desktop, light/dark and all seven locales; real local video decode/play/pause/switch/end/close, keyboard, focus, hash jump, media failure, no early video requests, retained search/learning state.
- [ ] Explicit task-only commit and existing branch push; verify exact Cloudflare commit Ready and traffic100.
- [ ] Verify actual public pages/assets and a live browser playback sample, capture published screenshot and completion receipt.

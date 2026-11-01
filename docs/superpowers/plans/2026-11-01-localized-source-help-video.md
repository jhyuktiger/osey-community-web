# Localized source-check help video implementation plan

**Goal:** Select the actual supplied language recording for source-check usage video 1 on each of the seven site languages.

**Authority:** User supplied all seven files and asked to connect each to its matching site language. Sampled frames and offline speech language detection confirm each is the source-check tutorial, not an Academy lecture or the general walkthrough.

**Scope:** Replace only source-check media selection with seven versioned recordings/posters/durations. Keep the two older help kinds and six other usage kinds, all content copy, layout, photos, published lecture IDs, search/learning state, dependencies, hosting and payment settings unchanged. No external wording MCP or Claude Code review.

- [x] Copy all seven existing fast-start H.264/AAC1080x1920 input files byte-for-byte to `/media/usage-source-check-{locale}-v2.mp4`, extract representative posters and record original/public/poster hashes, actual durations, full decode and reviewed topic/language. Retain existing media for rollback.
- [x] Register seven source-check language records with rounded seconds ko23/en22/zh-CN22/ja24/es23/id23/vi20, corresponding posters and true audio language. Existing generic KO fallback stays for tutorial kinds without localized recordings.
- [x] Meaningful RED→GREEN media tests prove unique real per-language selection, corresponding poster/duration/source labels, unchanged unrelated tutorial fallback and future language additions remaining isolated. Update rendered library tests to expect one localized clip plus six KO clips for foreign pages.
- [x] Fresh internal source review, focused tests, full release (including portrait/content/type/localization/export checks); native Chrome/WebKit desktop/mobile, all7locales real playback/close/navigation/reopen, actual language-switch flow, unchanged search and independent learning state. No upfront video requests.
- [ ] Commit task-only changes and push existing auto-deploy branch. Verify exact Cloudflare commit Ready100, then public7localeHTML metadata/selected actual recording bytes+hash and actualnative playback samples. Preserve known native Chrome seek limitation of existing static hosting; no hosting rewrite or claim of new seek support.

Publication receipt is written after deployment under ignored test-results/ep01-localized-2026-11-01; avoid a second deployment solely to commit its own receipt.

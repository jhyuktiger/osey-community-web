# Manual Home tutorial and localized media readiness — 2026-11-01

Baseline: `e9b8b0147badbeea51dcc87a61b5e7e09aca5237`.

## Behavior and preservation

The user approved replacing the conditional first-visit popup with a persistent compact thumbnail launcher. Desktop shows it above the existing Academy feature; mobile shows it between the first-start actions and Home search. Responsive buttons share one provider/native dialog, so the visible control can change at 760px without creating a second player. Closing restores focus to the current visible launcher when the original opener has become hidden.

Automatic opening and dismissal/session code are removed. Existing browser dismissal records are left untouched and no longer affect access. Native playback remains manual; media is mounted only after the user opens it. Close, Escape, backdrop, navigation and unmount stop playback. Start/wallet manual launchers remain, including the existing close-only CTA on the current page so query/hash/history are preserved.

The server-rendered Home content remains children of the controller rather than a rewritten client hero. Approved OSEY photos, primary actions, search, original MP4/poster bytes, Academy video catalogue and independent reading/video/bookmark state are retained. No dependency, new service, hosting plan or credential was added. Short Home launcher text is available in all seven locales.

## Language-specific video structure

`src/i18n/site-help-video-media.ts` is a shared, typed media catalogue. Each walkthrough or wallet-safety clip can register `ko`, `en`, `zh-CN`, `ja`, `es`, `id` and `vi`. Selection uses the current page locale; an unregistered language explicitly falls back to the existing Korean source. File, poster, duration and actual source language are selected together. UI translation never relabels the recording as another spoken language.

To add a real language version later: place the verified MP4 and its poster under public/media, register their paths/duration/sourceLanguage under the appropriate kind and locale, record original-byte hashes in assets/video/site-help-videos.json, then run the normal release/native checks. No untranslated-language placeholder video is registered today.

## Verification

- Focused source/media/Home tests: 12 passed. Media tests exercise all seven Korean fallbacks and an injected English-only future asset without cross-kind/locale leakage or mutating production data.
- Required `npm run build:release`: 547 tests, typecheck, six dictionaries with 1898 used source strings each, approved media/portrait hashes, and 2373 exported public files passed.
- Native Chrome/WebKit: 42 cases passed, zero runtime/HTTP errors. Includes 28 seven-language Home screens at 320px light/1440px dark plus 14 URL/storage/lifecycle/breakpoint/Start/wallet flows. No automatic dialog, exactly one visible responsive launcher and one dialog, correct source language/poster, advancing native muted playback, pause/unmount on close, keyboard/backdrop/focus/scroll recovery, search input and independent state were verified. Same-page CTAs preserve complete URL and history. All contexts and server closed.
- Root visually inspected desktop dark and narrow mobile light screenshots; card placement matches the approved positions and original portrait/search remain visible and intact. A separate internal Codex source review found no actionable issue.
- Browser-engine/viewport checks are not physical iPhone/Android, native-speaker or full audio-listening review. External MCP proofreading and Claude Code remain paused at the user's request.

Exact deployment and bounded public verification receipts follow publication under ignored test-results/manual-help-video-2026-11-01/.

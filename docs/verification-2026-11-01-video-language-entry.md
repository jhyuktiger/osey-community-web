# Site help entry follows the selected language

Date: 2026-11-01. Baseline: `cc5623a95cfa19b8b45152efbcf3cdea0bc5b745`.

## Reproduced problem

On public Chrome at 390px and 1440px, selecting English in the actual Home header correctly navigated to `/en`, but the Home help button opened the older Korean walkthrough. The supplied English source-check recording played correctly only after following the dialog's library link into Support. This was an entry-point omission, not a broken language selector or incorrectly encoded recording. The preceding tests verified the localized source-check inside Support and missed the Home entry expectation.

## Scoped correction

Home and Start request the dedicated `entry` prop. Before rendering launcher or dialog metadata, the shared resolver selects a real walkthrough in the page language, then a real source-check recording in that language, then the existing Korean overview when neither exists. Currently Korean retains its original overview and the six foreign locales open their supplied source-check tutorial. The actual topic supplies the title, description, poster, duration, audio label, guide destination and series position; a source-check recording is never relabeled as a translated general overview or Academy lecture.

The media catalog records, uploaded bytes, dictionaries, CSS, approved portraits, header, other contextual help topics, lecture sources and independent learning/bookmark state are unchanged. Six other usage topics and Academy lectures still have their original Korean audio. No new language recordings, paid hosting services, dependencies or tracking were introduced.

## Verification

- Four intended RED failures preceded implementation; 13 focused media/render tests passed after the correction.
- Independent internal review found no actionable issue. Its 15 media/render/navigation tests and the real static localizer's six foreign Home/Start bindings passed.
- `npm run build:release` passed: 597 tests, zero failures, content/type checks, unchanged 2,118 source strings per foreign locale and 3,177 exported public files.
- Local native verification passed 32 cases with no runtime/HTTP errors: all seven locales at 320px/1440px in Chrome 156.0.8078.76 and WebKit 27.2, plus four actual Home header language-selector flows. Home and Start decode/play the expected recording; title/poster/audio/guide labels, no upfront media/autoplay, next/previous, close/reopen, focus, stable header geometry and four independent storage values are verified. Representative BIP32 search passed. English mobile and Chinese desktop screenshots show real natural playback past 8.2 seconds.

Publication is pending at commit time; the exact deployed commit, traffic and focused public verification receipts are recorded after release under ignored `test-results/locale-video-entry-fix-2026-11-01/`, avoiding a second deployment solely for bookkeeping. Browser viewport tests do not represent physical-phone or native-speaker testing. External wording MCP and Claude Code review remain paused. Existing Static Assets delivery and native Chrome quick-seek limitations are outside this change.

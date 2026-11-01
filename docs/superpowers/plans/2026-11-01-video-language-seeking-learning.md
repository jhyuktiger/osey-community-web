# Video language, seeking and learning entry implementation plan

> **For agentic workers:** Use the existing scoped parallel assignments and verification-before-completion. Each task has its own failing regression and minimal implementation; root reviews and publishes their combined result.

**Goal:** Complete the three recommendations approved by the user: disclose target audio before video navigation, make native Chrome seeking work within existing free hosting, and link the source-reading guide directly to beginner learning.

**Architecture:** Reuse the existing seven-language media labels and established reading destination. Correct binary delivery only for local MP4 assets through the existing Cloudflare Worker; unrelated static files continue to bypass it. Keep asset URLs and bytes intact rather than replacing native video controls.

**Tech stack:** Existing Next.js 16.4.3 static export, React/CSS Modules, Workers/ASSETS and native browser controls. No new dependency or paid service.

**Spec:** The three recommendations immediately preceding the user's supplied postponement notice; explicitly approved by “1-3 해야할꺼 해”. Current baseline is `fe2f8ec04d2c31a0995fb15c2906eec5a0161d29`.

## Constraints and review focus

- Preserve layout, approved OSEY photos, blue/yellow brands, all seven languages, video identities, search, bookmarks and independent learning stores.
- Preserve the November 8 postponement and original November 1/October 16 history.
- Keep external wording MCP and Claude Code review paused. Internal source review and native browser verification remain authorized.
- Continue the established feature/deployment branch with tracked-clean baseline; publish once after verification.
- Target-language disclosure must describe actual audio, including Korean fallback; translated interface copy never relabels audio.
- Target labels must remain accessible and wrap at 320px without adding duplicate headers or changing destinations.
- Binary responses must contain the requested bytes, not only an Accept-Ranges header; validate range boundaries, conditional handling, cancellation and unsupported representations.
- The deployment gate must allow only the reviewed MP4 exception while rejecting broad Worker-first routes. Existing static pages/images and presence/usage privacy behavior stay unchanged.
- Matching video requests use the existing Workers Free request allowance; do not change the plan, enable billing, add bindings, or promise unlimited requests.
- The beginner action must enter lesson 01 at its reading summary with `learning=overview`, preserving the 01→02→05 sequence.

## Task 1: Audio language before video entry

**Files:** `src/components/site-help-video.tsx` and its module; Academy first/recent/latest shortcut components and their modules; `tests/video-language-cues.test.ts`.

- [x] Run meaningful RED render/localization cases for the missing target labels.
- [x] Reuse `MediaLanguageLabel` for help previous/next targets and first/recent/latest lecture shortcuts. Use their actual media record, not the page locale as the source language.
- [x] Preserve link generation and keyboard/touch behavior; allow text wrapping using existing tokens.
- [x] Pass focused tests and verify seven-language narrow/desktop layout in the combined native run.

## Task 2: Native MP4 seeking

**Files:** `worker/media-range.ts`, `worker/index.ts`, `wrangler.jsonc`, `scripts/check-presence-config.mjs`, `tests/media-range.test.ts`, `tests/presence-deployment.test.ts`.

- [x] Independently reproduce the current full-200 response and unusable Chrome seekable range. Inspect primary Cloudflare documentation/local runtime before fixing.
- [x] Prove the narrow `/media/*.mp4` route and free-quota behavior. Keep broad route configurations rejected.
- [x] Write failing tests for actual partial-body bytes, closed/open/suffix ranges, bounds, malformed/multiple ranges, HEAD, If-Range, representation validation and stream lifecycle.
- [x] Implement bounded streaming against the ASSETS binding only. Preserve full responses and unrelated requests, never fetch an arbitrary origin or buffer an unbounded file.
- [x] Prove actual Wrangler binding delivery and native Chrome forward/backward seeking; retain WebKit playback. No production success claim before the post-publication probe.

## Task 3: Source guide to beginner reading

**Files:** `src/app/guides/[id]/page.tsx`, `tests/source-to-beginner-entry.test.ts`.

- [x] Run RED on the missing action in `reading-sources` section 2.
- [x] Add one existing translated “입문 3편 시작하기” link after that section's explanation, using `/academy/01?learning=overview#lesson-summary` and the existing text-link style.
- [x] Prove all locale prefixes, exact reading destination and absence on unrelated guides. Retain guide/list/source links.

## Integration and publication

- [x] Fresh internal review, focused tests and `npm run build:release`; preservation checks for media, photos, policy dates, dependencies and learning state.
- [x] Native Chrome/WebKit desktop/mobile: actual label transitions, native scrub position/frame progression, previous/next/close behavior, guide→lesson focus and beginner continuation, seven locales and both themes.
- [x] Use actual local Wrangler routing for range verification; a permissive substitute static server is insufficient proof.
- [ ] Commit only task files, push the established automatic deployment branch, verify exact-commit Cloudflare Ready100, then public range/body/native playback and navigation checks.
- [ ] Save receipts and actual public screenshots privately; report completed behavior and any remaining measured limit without a second documentation-only deployment.

Pre-publication acceptance: release-final.log passes 620 tests, typecheck and 3,184 exported files. Native acceptance combines 36 passing cases on the unchanged final build with bounded fixture-readiness retries; original cancellation/SSR timing diagnostics remain preserved in qa/local-combined-receipt.json. Four narrowly scoped text-wrapping rules also correct the reproduced 320px enlargement overflow without changing ordinary layout. Publication gates below remain mandatory and are recorded privately after the exact commit becomes active.

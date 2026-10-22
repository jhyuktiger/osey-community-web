# Inquiry and Mobile Input Polish Implementation Plan

> **For agentic workers:** Use the existing inline workflow with independent QA/source review. Continue the authorized deployment branch; no new worktree, account or dependency is needed.

**Goal:** Complete the two remaining approved refinements: explicit email-app review step and readable mobile Academy search/Guides sort text.
**Architecture:** Reuse the existing six-locale string `이메일 앱에서 확인`; limit font overrides to Academy search on its scoped page≤760px and Guides sort≤600px. Existing desktop styles, metadata,footer,FAQ and data behavior remain unchanged.
**Tech Stack:** Next16.4/React19.3 static export,CSS modules,six-locales,CloudflareFree.
**Spec:** User's‘다음할꺼 진행해’following completed priorities1–3 and prior recommendations4–5; first commentary states the inferred remaining scope.

## Constraints / review focus

- Preserve design/photo/seal,all6locales,search,reading/bookmarks,return context and mailto/copy/dirty-guard behavior. No server submission,new claims or dependencies.
- Longer email-app step translations wrap within all three columns without clipping or overlap at320px; use existing localized wording.
- Mobile fonts use1rem(16px default), retain44px targets and safe long-query/option wrapping; no global search/FAQ/font-size changes.
- Desktop1440 Academy input and Guides sort retain their prior styles. Previous first-result spacing and summary anchor stay intact.
- Public QA opts out DNT/GPC before appcode, blocks counters/RUM and isolates media. No public data fixtures, email sends or physical-device/playback claims.

## Steps

- [ ] Record current public mobile fonts and step wording. No permanent unit tests that merely duplicate reversible CSS/copy changes; inspect real layout and interaction instead.
- [ ] Modify only src/components/inquiry-composer.tsx,src/app/academy/page.module.css,src/components/library.css and the existing Spanish message entry in src/i18n/messages/es.json. Reuse existing messagekey; Spanish wording explicitly names the email app, with no new keys. If existing step CSS wraps correctly, leave it alone.
- [ ] Independent source review for style scoping/locale reuse, then npm run build:release. Verify all unit/type/locale/static/photo checks.
- [ ] Bounded Chrome/WebKit local layout/behavior checks across6locales,320/390,light/dark and PC1440,plus meaningful existing local inquiry-writing regression. Inspect screenshots; correct only proven issues.
- [ ] Commit only task files+records,push existing branch,confirm exact-SHA Cloudflare success,run bounded public checks and save receipt/previews. Stop ownlocalpreviewserver.

## Verification ruling

The existing local writing-flow regression predates multi-ID aria-describedby and opt-out metrics. Its first run exposed stale error-ID selection and wrongly counted local usage/presence POSTs as draft submissions. Preserve the failed raw report; correct the test to check whitespace-separated description IDs and the actual visible error, apply DNT/GPC before page code, block/assert zero telemetry attempts and restrict clipboard/mailto fixtures to local origins. This changes verification code, not product behavior or its submission assertions.

# Vietnamese locale implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development for the bounded tasks below.

**Goal:** Add complete, readable Vietnamese to the existing OSEY site and publish it to the existing free Cloudflare service.

**Architecture:** Add `vi`/`Tiếng Việt`/`VI` and `/vi` to the existing statically generated locale pipeline. Reuse authored Korean content, existing source conversion and shared device-local learning IDs; do not duplicate hand-maintained pages or add translation services.

**Tech Stack:** Existing Next16.4.3/React19.3, JSON dictionaries, shared i18n label helpers, static Cloudflare export.

**Spec:** The user's explicit request is to add Vietnamese to the existing multilingual site. Established constraints remain: preserve design, OSEY portrait, search and learning, verify PC/mobile and publish through the existing Git branch. Vietnamese source media is not requested; videos/PDFs retain truthful original-language labels.

## Global constraints

- Baseline `742cfb383220c37ab5b050953052fde2f96dead7`; existing authorized feature branch and free deployment. Preserve historical DESIGN directories and all existing language dictionary entries.
- New dictionary preserves the same 1450 baseline Korean keys/order as the existing English dictionary, plus an appended active seven-language metadata key (1451 total). Values are natural Vietnamese, with brands, URLs, IDs, dates, numerical conditions, percentages and non-guarantee wording preserved.
- Locale name `Tiếng Việt`, code `vi`, compact label `VI`, OG locale `vi_VN`. Preserve route/query/fragment/validated return context and source-media language.
- All shared dynamic labels must have Vietnamese support, including counts, reading/video times, saved/read/resume states, topic guidance, inquiry validation/mail body, analytics controls, node policy and original-language notes.
- Retain existing content identities, learning/save/recent-video keys, eight video destinations and native first/supplement/next navigation. No translation API, new dependencies, paid services, telemetry or hosting changes.
- Keep visual design intact. Use existing translated typography, with narrowly scoped Vietnamese adjustments only if measured necessary for diacritics, line length or table readability.

## Task 1: Translation dictionary

**Files:** Two ignored translation shards under this plan's workspace, merged by root to `src/i18n/messages/vi.json`.

- [x] Translate ordered entries0–724 and725–1449 independently using Korean source keys plus existing English context. Shared terminology: ODYSSEY/OSEY/OneAI/ODS/BOT unchanged; node as `node` or explanatory `nút mạng`; staking as `staking`; guide as `bài hướng dẫn`; reading as `đọc`; opened video must not imply watched/completed status.
- [x] Validate exact key set/order, nonempty values, no Korean residue, preserved percentage/date/number conditions and no fallback copies. Independently review the combined Vietnamese language, especially public-policy/financial limits, beginner flow and compact UI strings. Root merges only after both owned shards are ready; existing dictionaries remain byte-identical.

## Task 2: Locale integration

**Files:** Existing locale runtime/shared label helpers, locale-aware library/worker validation, localization/build/content/static scripts, focused unit tests and necessary scoped typography. Excludes dictionaries, root-owned new browser verifier, package.json and plan.

- [x] Read relevant installed Next docs. Add behavior tests proving Vietnamese locale routing/context, seven-language metadata, diacritic-aware search and dynamic Vietnamese labels before implementing their integration.
- [x] Register Vietnamese throughout the existing build and runtime. Inspect exhaustive maps and fallback-to-English branches, regex route allowlists, OG mapping, public hreflang/sitemap/header rules, source-language labels, search aliases and plain-language query intent. Preserve original security boundaries.
- [x] Confirm explicit language choice and full-document language change retain valid device-local reading/saved/recent keys; avoid new state migrations. Vietnamese accent-insensitive search should work for common questions including `node là gì` / `node la gi`, ODS, staking and cost questions.
- [x] Verify focused tests and typecheck, then self-review and commit owned source/script/test paths only. No build or deploy; root integrates dictionary and runs the full release.

## Task 3: Verification and publication

**Files:** Root-owned Vietnamese browser verifier/package command, local ignored evidence and plan status; independent review report.

- [x] Run one full release after integration/dictionary settle: all unit/content/type/locale/image/static gates. Validate `/vi` pages, canonical/hreflang/sitemap and compressed Cloudflare header count under100 rules. Existing indexing policy has ten approved source paths (70 URLs across seven languages); derive the count from the registry rather than a fixed six-language value. Preserve source media URLs and portrait hashes.
- [x] Loopback Chromium/WebKit PC1440/mobile320+390 light/dark, trusted touch language-sheet selection, all major routes and all eight reading/video entries. Check no overflow/clipped Vietnamese diacritics, menu/picker seventh option, search with/without accents, filters, read/save/recent-video/EP05-1 and inquiry validation/mailto/draft-only flow. Disable media/telemetry/API/mutations and use local fixtures only.
- [x] Check the original six locales for regression with existing focused verifier and shared-language controls. Review complete source/dictionary diff independently, inspect representative screenshots, fix important findings.
- [ ] Commit only authorized files, push existing branch, wait for exact-SHA Cloudflare success and run fresh public Vietnamese PC/mobile/native-link/no-JS smoke. No injected public state or active forms/read-save/media. Final post-commit deployment/version/public receipts are recorded in ignored `test-results/vietnamese-locale/`.

## Review focus

Adding `vi` to a union is insufficient: shared i18n files are not generated translations, fallback branches can silently leak English, and hand-written route regexes can reject Vietnamese links. Verify safe query/hash/return contexts and reading/recent state without changing identity. Vietnamese combining accents require NFC-safe display and accent-insensitive search (including đ/Đ), normal word wrapping and adequate line height. The new seventh language must remain reachable in a small bottom sheet. Preserve financial condition numbers and truthful Korean video/PDF labels rather than inventing Vietnamese media. The plan is the pre-publication snapshot; completed deployment evidence is written after the final commit.

## Pre-publication result

Integration2de728d and translations28f6a82 preserve content/video/state identities. Final release passes408unit tests, type/content checks, six dictionaries covering1307source strings, approved portrait checks and1888-file export. Seven-language sitemap has70URLs and92Cloudflare header rules (below100). Independent reviews read all1451Vietnamese entries and corrected five semantic details; source/QA review has no open defect. All previous1450entries per older dictionary are unchanged, with one7-language metadata key appended each.

Final Chromium/WebKit Vietnamese acceptance is42/42PASS (60screenshots), including all reading/video entries, native eight-step continuation, accented/plain search, inquiry draft, canonical device state and trusted seventh-option touch. Existing six-language regression is28/28PASS (68screenshots). Runtime/HTTP/API/mutation errors are zero. A vi-only32px home title at<=360px keeps its short article and emphasized phrase together, proven by a pre-fix RED and both-engine final measurements. Actual playback and physical-device user studies are outside these UI fixtures.

Original static-check and browser-fixture failures are preserved. The stale fixed60 sitemap expectation now derives path and locale counts; same-document video fragments are verified without inventing a document response. Final public-only GET search verification reuses the proven URL-search flow and returns before any input manipulation. Publication is the remaining post-commit gate; exact-SHA Cloudflare/version and fresh public results will be recorded in ignored test-results/vietnamese-locale/.

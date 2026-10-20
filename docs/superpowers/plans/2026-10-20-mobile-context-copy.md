# Mobile stability and contextual inquiry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Apply the user's approved priorities1–3 and deploy the checked static site to osey.app.

**Architecture:** Keep the current Next static-export/localization pipeline. Align first-render mobile filters with the enhanced closed layout using semantic progressive enhancement. Carry only allowlisted FAQ/guide identifiers into a removable inquiry reference; resolve titles/topics from the current locale's content, not arbitrary URL text. Use concise localized navigation copy without shrinking type.

**Tech Stack:** Next16.4, React19, TypeScript, CSS Modules, existing six-locale compile and Playwright Chrome/WebKit harness.

**Spec:** User approval of DESIGN-IS-2026-10-20/03-verdict.md priorities1–3 in chat. No priority4/media-language change.

## Global Constraints

- Reuse feat/odyssey-osey-community-mvp as previously requested; baseline5d67eb8. Preserve pre-existing untracked audit folders and user changes. No new worktree or branch needed for this continuation.
- Preserve warm ivory/blue design, approved gesture portrait bytes, typography scale/footer12px, search ranking/return/reset scope and local learning/bookmark storage.
- No new dependency, paid service, form backend, personal-data storage, real email/clipboard sending, generated photo or video load gate.
- Existing inquiry manual sending, clean empty body, subject editing and unsent draft protection remain. Reference metadata is removable, previewed before send and included in composed/copy message only while selected.
- New context input accepts only a bounded known guide/FAQ identifier. Derive labels and internal source URL from trusted content. Never reflect arbitrary text/URL or leak incoming query/search parameters into email.
- Mobile initial filter layout must be stable before JavaScript and after hydration; keep keyboard/no-JS access, desktop sidebar and responsive focus transitions.
- Six locales KO/EN/ZH-CN/JA/ES/ID. Concise guide-library title/lead and consistent inquiry address; preserve business conditions and percentages.
- Read installed Next guides before editing. User explicitly authorized verification and public deployment; commit/push only the reviewed task files.

## Review Focus

1. No-JS/cold or delayed JS: filters remain discoverable and results do not jump on enhancement. Test geometry before/after scripts plus no-JS keyboard disclosure.
2. Dirty inquiry receives a second context or changes locale/query: cancel preserves subject/body/context; explicit discard proceeds once. Test existing guard and source removal.
3. Invalid/oversized/encoded context IDs or arbitrary URLs: ignored; no reflected external source or extra personal query content. Unit-test resolver and message composition.
4. Same-page FAQ context/Back/Forward: source and subject follow valid navigation without overwriting authored body; focus and FAQ restoration remain. Browser-test source changes and removal.
5. Long translated labels/200%text at320px: no clipping; source reference/removal touch target≥44px, current light/dark contrast and image dimensions preserved.

## Task1 — Stable mobile filter disclosure

Files: src/components/guide-filters-panel.tsx and .module.css; scoped browser verification script.

- [x] Reproduce existing first-render jump using audit/weight-probe evidence and record failing geometry assertion against baseline.
- [x] Use an initially closed native mobile disclosure (or equally semantic CSS-first solution) independent of hydration timing; keep desktop full sidebar and no-JS fallback. Preserve toggle/results focus targets or update affected fixtures for equivalent behavior.
- [x] Test open/apply/results,900px responsive transition, Back/filter return, no-JS and delayed scripts; preserve keyboard focus and aria semantics.

## Task2 — Contextual inquiry handoff

Files: new src/lib/inquiry-context.ts; inquiry-composer.tsx/.module.css; faq-panel.tsx; guides/[id]/page.tsx; needed five locale dictionaries; unit/browser tests.

- [x] Add meaningful failing resolver/composition tests first: known FAQ20, known node/update guide, unknown IDs, external URL/encoded/oversized input, removal omits reference. Reuse trusted content for localized labels/topics.
- [x] Add one compact article-ending text action and replace existing FAQ inquiry destination. Use a dedicated bounded identifier query parameter and #inquiry; preserve original guide/FAQ return paths.
- [x] Show a compact removable reference in composer; empty user body stays empty. Include source title/canonical internal page in prepared email/copy. Context alone should not count as an authored draft.
- [x] Preserve custom subject/body and existing dirty-navigation guard. Clean context may set mapped inquiry topic; pending/invalid context must not silently overwrite edits. Query/hash/history navigation must update correctly in static/localized routes.
- [x] Test clean/default/body/customsubject/changecontext/Back/remove/cancel/discard, mailto/copy with stubs only, six locales and existing inquiry guard.

## Task3 — Concise localized copy

Files: src/i18n/messages/{en,zh-CN,ja,es,id}.json; src/app/guides/page.tsx only if a distinct concise Korean title/lead is beneficial; src/i18n/inquiry-navigation-guard.tsx if its Spanish address needs matching.

- [x] Shorten library navigation title/intro, retaining scope in search/topic controls and metadata. Example direction EN Guide library / Start in order or explore by topic; ID Pustaka panduan / Mulai berurutan atau pilih topik. Final wording should be natural, not mechanically truncated.
- [x] Normalize ES inquiry to existing formal su/Escriba, including new placeholder/manual-send helper and dirty-dialog copy if necessary; no broad business-copy rewrite.
- [x] Compile locale catalog/dictionaries; check all six320/390/1440 viewport samples and same font sizes. Compare first-guide positions to baseline KO743/EN876/ES876/ID957px at390.

## Integrated review and release

- [x] Run meaningful unit/type/locale/build release checks and scoped browser Chrome/WebKit (cold layout, context, search return, learning, language sheet, noJS, light/dark and200% text).
- [x] Fresh independent code/spec review; fix findings before deployment. Polish via actual screenshots, without changing approved photos or unrelated content.
- [x] Record verification and screenshots in test-results/mobile-context-copy/ and docs/verification-2026-10-20-mobile-context-copy.md.
- [ ] Commit only task files, push existing authorized development branch and inspect Cloudflare auto-build status. Confirm public osey.app new markup/assets, real PC/mobile flow and screenshots before reporting complete.

# Search, inquiry and participation action clarity

> Use subagent-driven implementation, then independent review and verification.

**Goal:** Apply approved audit items 1–3 and publish to osey.app without changing its established design, approved photos, search ranking or learning storage.
**Architecture:** Update existing search page registry, shorten existing client inquiry composer with optional situation details, and replace two pending service buttons with static status plus a valid internal official-resource link. Keep current Next/React/CSS boundaries and static Cloudflare hosting.
**Spec:** User approval of 1–3 and DESIGN-IS-2026-10-17/04-post-polish-review/03-verdict.md items1–3.

## Constraints

Continue user-selected feat/odyssey-osey-community-mvp in current checkout. Preserve untracked audit reports. No new dependencies, assets, motion, paid services, accounts, external messages, API/transaction activation or platform permission changes. Do not implement optional audit items4–5. Inquiry drafts stay memory-only; do not auto-send or collect data.

## Task 1 — Search registry (root)

- Add 자료·가이드→/guides and unify /support as 도움말·문의.
- Preserve aliases, kind groups and ranking. Update existing count/ranking expectations only where the added real page legitimately changes results.
- Verify modal/full-page search, empty/clear, keyboard navigation and destinations at PC/mobile widths.

## Task 2 — Inquiry composer (delegated)

- Default subject/topic continues existing categories, but first generic project topic rather than 가입·구독.
- Default body only 문의 주제 / 문의한 페이지 / 궁금한 내용, around6 textarea rows.
- Optional native details with editable detailed situation text, appended to email/copy only when actually entered; collapsed text still retained and included. Do not mutate default/custom body when toggled.
- Retain custom drafts on topic and FAQ changes, validation, UTF-8 encoding, copy pending/success/failure, email fallback, JS-disabled path, privacy and private-key note.
- Existing preparation checklist remains optional; adapt copy only if necessary to match simple question context.
- Verify custom drafts, details open/close and email payload inclusion, no draft storage/network, keyboard, enlarged text, PC1440/mobile390/320, WebKit native controls.

## Task 3 — Node/staking endings (delegated)

- Preserve left-hand guide links and all source/business/policy content.
- Replace disabled transaction button only on two ending sections with modest plain status (service connection not enabled) and existing styled link: 공식 사이트·자료 확인→/support#official-links.
- Do not change shared PendingAction used by dashboard or activate unverified service URLs.
- Verify current link focus/history/hash and no overflow at1440/390/320 and dark theme.

## Task 4 — Review, release and public verification (root)

- Independent review of each task and combined diff; address material findings.
- Run npm run build:release (unit/type/static), relevant focused Chrome and WebKit checks, existing public search/learning and inquiry checks.
- Save PC/mobile screenshots under ignored test-results/action-clarity.
- Commit only approved changed files plus release documentation; push existing branch to configured private repository to trigger Cloudflare Git Builds.
- Confirm live content/static assets, original photo hash, mobile interactions and no regression. No new approval needed for expressly requested release.

## Review focus

- User-written question survives all topic/FAQ toggles and optional-details collapse.
- Email recipient stays fixed; details special characters cannot create extra mail headers, no submission or persistence.
- Added guide page can legitimately change ranked search results; use behavioral consistency checks, not stale ordinal assumptions.
- Internal official-resource action lands on visible focused destination and browser Back works.
- Short/mobile text enlargement and WebKit native select remain usable; private-key note is brief and not prefilled as a long warning.

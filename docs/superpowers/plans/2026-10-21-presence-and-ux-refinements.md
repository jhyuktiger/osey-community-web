# Real presence and approved UI refinements

User authorizes implementing actual free-tier presence plus recommendations1–5 and deployment. Continue feat/odyssey-osey-community-mvp from687126a; preserve existing untracked audit directories.

## Scope and decisions
- Presence: small reserved-height status between hero actions and search; subtle green glow/pulse only while visible, reduced-motion respected. Fewer than100 active browsers: neutral '함께 둘러보고 있어요';100+ show actual count. Never invent 'many' when traffic is low. Clearly state recent5-minute activity basis. No count if backend unavailable. No autoplay or loading gate.
- Hosting: retain static Next export/free Cloudflare service. Investigate a minimal same-origin Worker API + single SQLite-backed Durable Object on Workers Free, assets routed without unnecessary Worker invocations. Verify official free limits and actual account plan; never enable Paid/billing. Quota/errors fail closed to hidden status; site assets remain independent. No IP/contact/page/query history stored, ephemeral anonymous deduplicated browser token only. No credentials in source/output.
- (1) Compact mobile inquiry intro/steps/reference before body; preserve content/removal/drafts/guards/email/copy and desktop layout.
- (2) Tighten mobile guide intro/search/filter/count/sort/view while preserving16px inputs/44px controls/all functions.
- (3) Expose existing per-guide reading recovery quietly in the library. Preserve old records/section restoration/start-over/query/Back/bookmarks.
- (4) Extend trusted content inquiry context to valid selected node IDs and staking period; never accept arbitrary URL/title/body or imply actual holdings/transaction.
- (5) Consolidate Academy latest-EP shortcut into the existing latest published row; approved portrait and distinct video/8-guide reading paths remain.

## Ownership
- Root: presence server/client/i18n/config/deploy guard, focused unit/integration tests, fee/account review, integration/build/review/rollout.
- Inquiry agent: inquiry context/composer/tests + node/staking contextual links; sole owner of all5 message dictionaries. Receive exact keys from other agents.
- Library agent: guide library density, reading-position discovery helper/hook and relevant tests/styles; send translation keys to inquiry agent.
- Academy/browser agent: latest-video consolidation and focused browser harness; send translations to inquiry agent; no app files outside ownership.

## Verification
- Meaningful failing tests first for new logic/API/context/restoration; baseline geometry screenshots for refinements. No implementation-mirroring layout tests.
- Free-tier API: same-origin POST validation, ephemeral identity deduplication, expiry, no invented count, bounds/rate/quota/error fallback; static assets/404/headers still work.
- Six-edition strings/long labels and100 threshold/reduced-motion/hidden page behavior; preserve language-sheet0px movement.
- Inquiry drafts/reference remove/copy/no sends; filtered library/Back/bookmarks/recovery; actual photo hash.
- Single build:release after owners ready, relevant Chrome/WebKit PC/mobile checks, fresh independent code/privacy/cost review.
- Explicit-stage task files, Git commit/push to existing Cloudflare build; live API/PC/mobile and representative screenshots; report actual limits and any remaining block precisely.

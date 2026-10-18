# Home mobile composition polish

**Goal:** Apply approved homepage recommendations1–3 and deploy to osey.app while preserving the approved brand/photos/search/learning.
**Baseline:** 2f3e8eb, user-selected feat/odyssey-osey-community-mvp. Existing untracked audit folders preserved.
**Spec:** DESIGN-IS-2026-10-18/home/03-verdict.md items1–3 and user's explicit implementation+public release request.

## Task 1 — Hero and Academy card (root)

- Keep main slogan/type, primary CTA, actions→search→journey→Academy order, existing recent-learning and search behavior.
- Shorten introductory copy into two compact lines, shorten secondary introduction link, and use16px home search input with a short placeholder. Targets at least44px, default320×568 search fully visible (baseline y570.7/height56). No fixed height that clips enlarged text.
- Remove duplicate first-story kicker from representative card; retain OSEY Academy,01/08,title,subtitle,reading action,video unavailable status. Align metadata and reduce selected internal padding. Keep existing whole-card destination/accessible label, approved photo source/frame aspect ratio/contain/fallback. Desktop retains two-column composition; no new animation or unrelated style change.

## Task 2 — Mobile ecosystem rows (delegated)

- New narrowly scoped src/app/home-ecosystem.module.css applied by root to existing ecosystem section, no new component or global-token change.
- <=760px: align logos/roles/descriptions/statuses into compact consistent rows, reduce waste from45px+15px number column and accumulated internal margins. Preserve all text/logo sizes/source statuses, document order, three roles, OneAI footnote/link. KeepPC3columns and its dimensions unchanged.
- Root owns page.tsx; agent owns only new CSSmodule to avoid overlapping edits. Targets balanced mobile height noticeably below old975–1051px without tiny text/hiding content.

## Task 3 — Review, verify, release

- Independent review of final markup/CSS cascade, widths/large text/dark/accessibility and scope.
- Existing release build96unit/type/static+original image checks; relevant existing home-search, home-recent-learning and public search/learning scenarios. Fresh Chrome/WebKit1440/390/320, enlarged text/short landscape as needed, keyboard, no-JS fallback. Save actual screenshots+before/after measurements to ignored test-results/home-composition.
- No new unit tests mirroring reversible spacing/copy. Existing browser checks or ignored evidence capture must test real search/learning/navigation/photo behavior, not merely implementation.
- Commit only approved source+release notes/plan; push same branch for existing Cloudflare Git Builds. Confirm actual public newcopy+metadata/layout/screens+images. No newtoken/permissions/paidresource.

## Constraints / review focus

Preserve official logos and OSEY front photo exactly, background/colors, metadata/business/policy/source text, search index/ranking/GET fallback, learning/bookmark/storage IDs, footer, other pages. Do not implement audititem4 or legacy guide Back32px/RSC fixes. Record prior legacy limitations without re-running unrelated known-failing suites. No new dependencies, generated image, floating action, motion, auth, wallet/payment/API integration. Static free hosting stays unchanged.

Check CSS cascade against mobile-readability.css (cardstatus already13px). Main/smallscreen line wrapping must remain natural at200% text. Do not make both page and inner card clip/scroll; no forced height/hidden overflowing copy. Keep portrait height/ratio and originalfallback.

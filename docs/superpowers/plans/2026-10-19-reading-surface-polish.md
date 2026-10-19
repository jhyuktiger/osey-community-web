# Video, staking and inquiry polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Implement the three explicitly approved recommendations while preserving current design, approved photo, search and local learning.
**Architecture:** Scoped CSS/markup changes in existing components, no new dependency or backend. Root owns video; two independent agents own staking and inquiry. Current user-requested feature branch feat/odyssey-osey-community-mvp continues from c389d74; unrelated audit directories stay untouched.
**Tech Stack:** Next16.4/React19.3/TypeScript/CSS Modules, static Cloudflare.
**Spec:** User: “셋 다 진행시켜” referring to Shorts frame with bounded height, compact selected staking result preserving conditions, and inquiry heading focus plus one primary email action.

## Global Constraints
- Immediate YouTube iframe remains; do not restore a loading button or enable autoplay.
- Confirm actual EP01 video ratio before choosing the portrait variant; other videos keep appropriate generic default.
- Staking period values/descriptions/fees/warnings/source and URL/Back behavior unchanged. No automatic scroll or transaction action.
- Inquiry hash URLs remain #inquiry; focus should be local to heading, keyboard reachable and not steal focus from subsequent user input. Preserve FAQ state/return and other support anchors.
- Recipient remains visible/selectable; populated mailto primary action, validation/copy/noJS/manual send/privacy behavior unchanged.
- No changes to photo/logo/OG/search indexes/bookmark/reading stores, pricing plans, tokens, infrastructure, or unconfirmed channels.

## Review Focus
- Bounded portrait height in landscape phones/tablets and320px, exact ratio and no horizontal overflow.
- Video remains immediate server HTML and unstarted/paused; summaries stay reachable.
- Every period and invalid/back/direct URL retains selected ratio and complete warning text.
- Same/repeated hash and rapid heading→input navigation retains user focus and text; FAQ return remains.
- Clipboard denied/pending, empty subject/body and special characters keep correct draft validation/privacy.

### Task1 — Video frame (root)
- [x] Read actual public video dimensions; add explicit aspect hint for EP01 if portrait confirmed; bounded responsive frame and sensible desktop width with reserved dimensions.
- [x] Update relevant ratio check and verify direct embed/noautoplay/keyboard/noJS/learning across320/390/1440 and landscape viewport.

### Task2 — Compact staking (agent)
- [x] Retain current selected-value/copy selectors; make repeated result a compact line with selected-period and ratio, conditions nearby, scoped styles.
- [x] Add/run focused browser coverage all periods/URL/Back/radio keyboard/cautions and before/after mobile geometry; no content rewrite.

### Task3 — Inquiry focus/actions (agent)
- [x] Focus inquiry title for #inquiry, keep native anchors/noJS usable and focus indicator local. Guard delayed focus against user movement and stale hash.
- [x] Make recipient address plain selectable text; primary email CTA remains the one populated mailto action; preserve copy and noJS fallback.
- [x] Verify320/390/1440 keyboard/hash/validation/draft/copy/FAQ/privacy; adapt existing actual-section-focus expectations narrowly.

### Integration/release (root)
- [x] Build:release unit/type/static; focused Chrome/WebKit and existing relevant learning/search/contact regressions.
- [x] Fresh read-only review, fix material issues with regression evidence; inspect normal-size PC/mobile screenshots.
- [ ] Commit scoped files, push existing automatic Cloudflare deployment; verify public HTML/assets and flows; report live links and screens.

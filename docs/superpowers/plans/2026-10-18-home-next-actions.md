# Home next actions implementation plan

> **For agentic workers:** Execute the approved small change inline with independent source review; preserve the user's current branch and worktree.

**Goal:** Remove repeated lower onboarding steps while keeping the upper journey and finishing with participation conditions, official links and inquiry access.
**Architecture:** Keep the existing server-rendered homepage and global styles; use the existing page CSS module for only the lower action list.
**Tech Stack:** Installed Next.js 16.4, React 19.3, TypeScript, CSS Modules; static Cloudflare Git deployment.
**Spec:** User's explicit implementation/deployment request and `DESIGN-IS-2026-10-18/home/03-verdict.md` item 4.

## Constraints and review focus

- Keep the approved upper hero, journey links/motion, OSEY photo, Academy card, ecosystem, search, learning and footer unchanged.
- Lower section: `다음으로 확인할 내용`, `BEFORE YOU BEGIN`, two unnumbered choices with the original labels/descriptions and destinations `/start` and `/support#official-links`. Remove repeated `/about` and `/academy` tiles and the duplicate heading `/start` link; their upper navigation remains.
- Preserve all three participation guide links and the full library link below. Preserve the existing `.journey-grid` selector used by the public UX check.
- PC two columns, <=760px full-width rows. Keep existing typography/colors/arrows; make the complete action row a link. No new dependency or animation.
- Check keyboard focus, 44px touch targets, dark theme, 320px and 200% text; no clipped or hidden copy. This reversible layout change needs no new unit test mirroring the markup.

## Implementation and verification

- [x] Save unchanged lower-block screenshots/geometry, then edit only `src/app/page.tsx` and `src/app/page.module.css`.
- [x] Independent frozen-diff review; `npm run build:release` must pass unit/type/static/original-image checks.
- [x] Existing journey and public UX checks, Chrome/WebKit PC/mobile screenshots and real action/guide navigation. Keep unchanged search and recent-learning coverage.
- [ ] Record actual results in `docs/44-home-next-actions.md`, commit only task files and push the existing branch. Confirm new public content and repeat affected flow/screens on osey.app.

Baseline `74e1340`; preexisting untracked design audit folders are preserved. The legacy guide Back/RSC limitations remain outside this approved homepage change.

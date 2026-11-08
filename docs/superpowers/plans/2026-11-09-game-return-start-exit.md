# Game return, mobile start and exit protection

> **For agentic workers:** Use superpowers:subagent-driven-development to implement the three independently owned boundaries below. User has approved implementation and publication; do not add another approval gate.

**Goal:** Let visitors return to their reading position, reach Start immediately on phones, and avoid accidentally discarding an unfinished round.

**Architecture:** Keep the trusted standalone game and existing native anchors. A small site bridge captures accepted same-tab game departures in tab-local storage, preserving Next history and the existing search recovery. The standalone shell validates this context and offers return, and receives strictly validated player state to guard active-round exits. The original copied player receives a bounded how-to layout change and navigation state bridge.

**Tech stack:** Existing Next16.4.3/React19.3/TypeScript, CSS Modules and standalone HTML/JavaScript. No dependency, API, analytics or paid service.

**Spec:** User request in this conversation and reproduced evidence in `test-results/post-game-hero-audit-2026-11-08/`. Preserve `docs/osey-design-quality.md`.

## Constraints and interfaces

- Original supplied game package, approved OSEY images/embedded media/audio, gameplay and completed-city/star storage remain unchanged. No full-round save feature.
- Site capture `osey-game-return-v1`: version1, random token, same-origin allowlisted `from`, canonical `game`, bounded `scrollY`, optional bounded `focusId`, creation time. Preserve origin history fields and add `oseyGameOriginV1`.
- Context expires after30minutes; accepting a new pending departure requires age≤60seconds and matching referrer. Fallback-only intent uses separate `osey-game-return-intent-v1`. No arbitrary external return URL or URL query propagation.
- Return goes to the original source URL and language. Home/Academy exits follow the current game language. Direct/new-tab visits have safe ordinary exits.
- Parent accepts state only from its player and origin, with an actual boolean `active`. Child accepts pause/resume requests only from its parent and origin. Paused unfinished rounds remain protected; initial/help/completed/failure scenes do not prompt.
- Seven languages, keyboard focus/Escape, reduced motion, 320/390px, landscape and desktop are required. Browser-specific native reload/close prompts are verified and their limits reported honestly.
- MCP wording review and Claude Code review remain paused.

## Tasks

- [x] Site capture and one-shot origin restore: write meaningful failing tests for accepted clicks, rejected URLs/stale/forged records, history preservation, modified clicks and early-reader cancellation; implement the small shared module/bridge/layout hook. Defer existing modal/full-search restoration to their established hooks.
- [x] Game shell return/exit: test origin validation and active/inactive transitions; add localized return link and accessible leave dialog, retain loading/retry exits and history/state through language changes. Browser Back must not add an extra back step after a finished round.
- [x] Player layout/protocol: keep all five rules and settings, provide a visible Start footer without hiding scrollable settings; report truthful active state and preserve pause/resume behavior while deciding to leave. Route in-player Academy exits through the shell.
- [x] Integrate: inspect changes, refresh only the distribution hashes in the private game manifest while retaining original provenance. Run related tests, type/locale checks and the existing release gate.
- [x] Native verify: Chrome/WebKit PC/mobile; Academy card→game→explicit return restores scroll; deep lesson/hash/query preserved; modal/full-search Back preserved; no-context/modified clicks; all7languages/long labels; active leave Keep/Escape/Leave; inactive exits; native Back; loading failure/storage denied; mobile first-howto Start and settings reachability.
- [ ] Publish through the existing Git deployment, then verify the public site and save receipts. Never claim real-device or native-speaker validation from browser emulation.

## Additional user steering before publication

- Move the localized Game caption inside the existing blue circle, retaining its size, animation, accessible name and original introduction pairing.
- Simplify the loose home content links: primary reading continuation, a quiet new-content group, secondary recent-video disclosure with latest-video duplicates omitted. Preserve all destinations, saved state, seven languages and media-language labels.
- Rebuild the final combined source and verify home state variants/long-language layout before publishing; the already verified game protocol/art remain frozen.

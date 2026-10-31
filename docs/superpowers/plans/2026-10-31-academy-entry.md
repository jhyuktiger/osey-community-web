# Academy entry refinement implementation plan

> **For agentic workers:** Use inline execution for the small component change; an independent internal reviewer and browser worker check the result.

**Goal:** Keep reading and video entry immediately available while grouping the Academy hub's supplementary links.

**Architecture:** Preserve the existing reading selection and independent video store. Use a native details disclosure around restart links, the existing full-list anchors and latest-video link. Compose the server-rendered list shortcuts as children of the existing client entry component.

**Tech stack:** Existing Next.js, React, CSS Modules and source-generated locales. No dependencies.

**Spec:** User approved recommendation 1 (Academy entry simplification) and 2 (phone video journey check) in chat on 2026-10-31.

## Constraints and review focus

- Preserve approved photos, Home dividers, colors, seven locales, search, independent reading/video records and intro01→02→05.
- No MCP proofreading, Claude Code review, paid service or credential changes.
- Fresh users see first reading and first video; returning users see selected reading and recent video. The full lists remain reachable with one disclosure.
- Completion, specialist-path context, storage failure and cross-tab updates retain existing destinations.
- The disclosure is keyboard/touch operable and must not introduce overflow at320px or enlarged text.
- Phone-shaped browser viewports and actual YouTube transport do not prove physical iPhone/Android behavior. Report this boundary explicitly.

## Tasks

- [x] Record baseline fresh/returning Academy hub in Chrome and WebKit.
- [x] Group supplementary actions in `academy-resume.tsx` and its CSS. Compose existing list/latest children from `academy/page.tsx`.
- [x] Extend existing video shortcut props to choose one immediate video and avoid a duplicate first-video alternative.
- [x] Add one disclosure label in each of the six foreign dictionaries; verify source translation coverage.
- [x] Run existing reading/video/Home regression tests and typecheck.
- [x] Inspect source review and final native browser state/locale/theme/keyboard checks; run bounded video→next→summary→list journeys.
- [x] Check one real YouTube embed in an anonymous temporary browser with site telemetry blocked; record any external playback restriction without bypassing it.
- [ ] Run the required release build; publish the reviewed commit through the existing branch and confirm exact active version before passive public verification.
- [x] Record actual results and a short physical-device handoff checklist for the unconnected phone environments.

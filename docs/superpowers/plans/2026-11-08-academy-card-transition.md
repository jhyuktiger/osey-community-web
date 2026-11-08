# Academy card transition implementation plan

**Goal:** Remove orphan card text during reading entry while preserving real visible number/title transitions and every existing reading destination.

**Architecture:** Keep the current React identity boundaries, native shared200ms timing, reading fragments and Safari-safe prefetch policy. Add narrowly scoped CSS for a view-transition snapshot with no old/new counterpart: old-only snapshots are hidden without animation; new-only snapshots remain immediately visible without animation. Correct the browser test's geometry contract rather than forcing offscreen elements to morph.

**Stack:** Existing Next16.4.3/React19.3, CSS View Transitions, seven-language static export and native Chrome/WebKit. No service or dependency additions.

**Spec:** User asks to diagnose/fix the remaining card transition error, preserve design/photos/search/learning and publish after PC/mobile verification, without MCP or Claude Code review.

## Evidence

- Cards navigate to `#lesson-summary`; named destination number/h1 remain above the video.
- Native snapshots show the detail h1 more than800px above390/1440 viewports, with summary scroll1029/1033. Destination names are assigned then removed when React measures them outside the viewport.
- A private hash-only comparison leaves the intro visible and produces both200ms groups. Actual back-link navigation also produces both valid groups.
- Private scoped orphan CSS suppresses forward old-only fades and preserves those real return groups at200ms. Reading URL/hash was retained in that comparison.

## Constraints and review focus

- Preserve all href/query/filter/hash/reading position, marks, saved guides, shared IDs, content, seven locales, approved portraits and source metadata.
- Do not re-enable speculative prefetch, remove the reading fragment, move headings or add duplicate number/title text.
- Incoming unmatched snapshots must remain readable; matched pairs retain their existing timing. Reduced-motion and unsupported-API paths remain functional.
- New tests must fail on the old positive-duration orphan fades and still fail if genuine return pairs lose either identity. Do not claim twelve pairs when the real flow is six reading entries and six return pairs.
- Retain errors, negative evidence and original timeouts. Native viewport checks do not claim physical-device testing. MCP/Claude Code review remains paused.

## One implementation task

- [x] Update `scripts/verify-academy-motion.mjs`: actual reading forward entries assert correct fragment/focus/context and no orphan animation; six visible reverse cases retain strict number/title group and200ms assertions. Record RED against existing export before CSS changes.
- [x] Modify only `src/app/academy/academy-motion.css` for the missing-counterpart selectors. Keep existing paired and reduced-motion rules.
- [x] Run release checks and native Chrome/WebKit PC/mobile, cold600ms, reduced-motion, native Back/Forward, unsupported/script-free and seven-language return regressions as appropriate.
- [ ] Inspect frames and geometry, record results, commit only task files, push the existing branch and verify the public stylesheet plus the same native flows. Leave historical untracked folders untouched.

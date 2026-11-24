# Sea Experience Priorities Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Make the first minute, invitations and return journey clear, then improve the park composition and initial resource cost.
**Architecture:** Existing vanilla ES modules, common sheet and authoritative room API remain. Small pure entry/menu/return view helpers support behavioral tests; no new server data model is required. Build-only module minification and pixel-identical GLB recompression are verified separately.
**Tech Stack:** JavaScript ES modules, DOM/CSS, Three.js, Cloudflare Worker, Node test runner, Playwright, existing sharp/build tools.
**Spec:** docs/superpowers/specs/2026-11-24-sea-experience-priorities-design.md

## Global Constraints

- OSEY blue/moon identity, current fonts/assets, anonymous identity, private letters and recovery remain.
- Reply tokens64hex, challenge tokens32hex and meet UUIDv4, single valid room UUID; server room match wins.
- Common sheet/action IDs and one invitation dispatcher; snapshot/visibility/IME guards remain.
- Native reachable44px touch controls, mobile portrait/landscape and PC keyboard support.
- No external tracking, public matchmaking, new currency/game or private metadata exposure.
- Independent phase commits, one verified publication after all five tasks; preserve untracked audit artifacts.

## Review Focus

- New profile plus meet/sled/reply invitation must never show the generic dock card or open two panels (Task1/2).
- Invalid/duplicate query or room mismatch must not start travel or expose a token (Task1/2).
- Switching menu category while an invitation is queued must preserve sheet/close/ownership behavior (Task3).
- Delayed/unavailable news, live result updates, dismissal and backgrounding must not resurrect a card or silently acknowledge results (Task4).
- Transformed modules and recompressed models must preserve imports/licenses/texture pixels/rig data, and the park fit must account for portrait/landscape HUD (Task5).

### Task 1: First-minute guidance and authoritative entry classification

**Files:** Create public/sea/entry-intent.js and .d.ts; tests/sea-entry-intent.test.ts. Modify public/sea/app.js, harbor-journey.js/.d.ts, sea.html, entrance.css and relevant journey/app tests. Add a true compressed scene preview under public/sea/assets/brand/.
**Interfaces:** readSeaEntryIntent({search,hash}) returns requestedRoom, invitationKind, meetToken, replyToken, sledToken, skippingToken, greeting; resolveSeaArrival({intent,roomId,profileChosen,recovered}) returns kind, invitationKind,showFirstStep. Kinds invitation/first-visit/returning/recovered. Tokens never persisted.
- [x] Write tests for valid purposes/priority,64hex reply fragment, malformed/duplicate parameters, accepted/mismatched room, invitation+new profile/recovery, normal return and one-shot guidance; observe RED.
- [x] Implement the pure helper, integrate accepted arrival state before guidance, and preserve incoming dispatcher; refine static copy/first-step card and actual scene preview.
- [x] Run focused tests and actual new/unsaved-profile/invited flow; verify no automatic boat save/travel from generic guidance.
- [x] Run npm test, inspect output, update ledger and commit the task.

### Task 2: Contextual invitation landing and safe share metadata

**Files:** Modify public/sea/entrance.js/.css, sea.html and entry-copy.js/.d.ts helper; create tests/sea-entry-copy.test.ts plus integration regression; reuse true preview image.
**Interfaces:** entry copy resolver consumes Task1 intent and produces safe plain strings/line arrays. Existing openIncomingExperience owns all automatic navigation.
- [x] Write behavioral regressions for meet,reply,sled,skip,hello,unknown/duplicates and fallback; observe RED.
- [x] Render purpose-specific headings/CTA without echoing tokens, names or private content; update generic product OG metadata only.
- [x] Check invalid/expired invitation error path, initial profile and duplicate-open prevention; keep existing authenticated card fetch after entry.
- [x] Run npm test and focused browser checks, record evidence and commit.

### Task 3: Group menu without adding a step to result access

**Files:** Create public/sea/explore-menu.js/.d.ts/.css and tests/sea-explore-menu.test.ts; modify app.js, sea.html and relevant browser scripts.
**Interfaces:** one render helper consumes category plus existing callbacks/count labels and produces the common sheet contents; category values places/play/settings. Existing action IDs remain the contract.
- [x] Write tests proving all former actions are present in the union of categories, direct fleet/inbox access, valid selected category, disabled/conditional states and keyboard focus; observe RED.
- [x] Integrate category rendering into the same explore panel. Retain no-close-before-travel regressions and invitation waiting behavior.
- [x] Inspect all categories portrait/landscape/PC, long labels, and restored close/focus behavior.
- [x] Run npm test, update ledger and commit.

### Task 4: Nonblocking returning-user news

**Files:** Create public/sea/return-summary.js/.d.ts/.css and tests/sea-return-summary.test.ts plus app regressions; modify app.js and sea.html.
**Interfaces:** a pure/controller view state consumes arrival kind, readiness/locks, confirmed reply/result counts and dismissal. Existing refreshReplyNotice and sledInbox onChange update it. No new server polling or persisted private copy.
- [x] Write tests for new/invited/recovered suppression, count-confirmation/failure, same-page dismissal, late/live updates, active overlays/games/background, no acknowledgement and direct existing actions; observe RED.
- [x] Render the small dismissible card with direct reply/inbox or record actions; keep all existing privacy and ownership guards.
- [x] Run real two-guest offline-return/reply/counter scenarios and rotate while pending; verify44px controls/focus.
- [x] Run npm test, update ledger and commit.

### Task 5: Park framing and measured export/model optimization

**Files:** Modify park-camera.js and tests/sea-park-camera.test.ts; create a deterministic GLB image-only recompression utility/test; update3 companion GLBs only after pixel/non-image validation. If verified, add export-only ES module minifier/build integration and tests with exact licensed minification dependency.
**Interfaces:** exported files retain original URLs and ESM imports; source bytes never changed by build. GLB positions/indices/materials/rig/animation and decoded texture pixels stay identical. Camera fit exposes existing interface with revised HUD-aware fit.
- [x] Confirm current geometry/resource measurements and write regressions for camera safe fit, GLB non-image/pixel preservation and exported-module syntax/license/import/source immutability; observe RED where behavior changes.
- [x] Implement smallest verified fit and compression/minification changes; retain original model fallback and disposal safety.
- [ ] Run full release plus offline/local two-guest journey/menu/return/race checks, compare resource totals with original sample, inspect images and console.
- [ ] Request one fresh whole-branch review; fix material findings with RED/GREEN regressions, verify final Korean copy once, commit.
- [ ] Push authorized branch, wait for CI and compare public export bytes, authentication and homepage routes; verify actual public portrait/landscape UI.

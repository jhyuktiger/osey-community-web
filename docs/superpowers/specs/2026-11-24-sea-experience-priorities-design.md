# Sea experience priorities — approved direction

The user authorized sequential work on the audit priorities: first minute, contextual invitation entry, grouped menu, return summary, then scene/model optimization. Existing deployment authorization persists. Implementation details below are engineering calls, not additional user-specified requirements. Work in the existing dedicated sea feature checkout; preserve the untracked DESIGN-IS-2026-11-24 audit.

## Design context supplied in the conversation

Audience: mobile-first visitors and pairs of friends, with PC/keyboard support. Goal: organic discovery/sharing and a reason to return, without signup. Tone: a quiet, playful small beach with cute avatars, OSEY blue/moon branding and readable translucent UI. Preserve existing fonts, logos, current game mechanics, anonymous identity, private messages, recovery, IME and accessibility behavior. Apply frontend-design/ui-ux-pro-max/polish selectively under docs/osey-design-quality.md; no wholesale palette/font/framework change.

## Approach

Improve the existing interaction sequence and reveal existing activities in context. Keep the common sheet and established action identifiers. This avoids adding another onboarding modal, mandatory account or public lobby. Do not introduce tracking to a new external service, a new game, coin economy, or expose private letter text in public metadata. Changes are committed by phase and published together after verification.

## 1 — First minute

Explain before entry that this is a personal beach and friends join via the invite link. Use a truthful still of the actual beach as preview alongside the established moon identity. First use keeps the existing editable default profile and one explicit save; the optional first-step card leads to the dock and existing composer. Dismissal and free exploration remain possible. Invitations suppress the generic dock guide, including meet-only and sled-only links. Generic guidance never starts travel or saves a boat automatically.

A small pure entry-intent module parses single valid room/invitation parameters. Match room UUID validation and existing UUIDv4 meet tokens and32-hex sled/skip tokens; reply is64-hex and remains fragment-only. Recognized greeting values are rest/work/quiet. Priority is meet > reply > sled > skip > hello. Repeated/invalid invitation values cannot choose a token arbitrarily. Server-returned room matching is authoritative. A valid invitation wins over new-user/recovery/return guidance; a mismatch becomes ordinary first/return arrival. Do not persist tokens or duplicate private state.

## 2 — Contextual invitations

The lightweight entrance and main app consume the same intent classification. Each valid invitation purpose gets a specific heading, explanation and Enter label; exact record and private content are fetched only through existing authenticated flows after entry. Expired/full/invalid invites retain existing retry/back/new-beach behavior. Preserve dispatcher ownership and snapshot/profile gating; no second automatic opener. Use a product-specific safe share image and descriptive generic metadata, with no private content or token text. Do not broadly remove noindex from private invitation pages.

## 3 — Grouped menu

Retain one explore sheet. Group controls with three accessible native category buttons: places, playing together, personal/settings. Keep personal boats and challenge inbox directly discoverable from the menu so the counter path does not gain a step. Each action remains reachable; current action IDs, map, return-home and close-before-travel logic remain. Category changes keep focus on the selected category and reset scroll without advancing the panel ownership epoch. Do not use new nested modal names for destinations.

## 4 — Return summary

A small dismissible HUD card gives normal returning visitors confirmed unread replies and sled results, with direct actions and a records fallback. Reuse existing private counts and requests; do not add a second polling loop or mark results read by viewing. Show once per page session, only after profile/room readiness, and never cover an incoming invitation, first visit, recovery, active game, photo, stars or an open sheet. Preserve the user's explicit dismissal while live counts update. Invalid/failing counts do not masquerade as confirmed zero. Keep keyboard focus and mobile landscape geometry stable. No external analytics introduced; document any remaining business-measurement limitation.

## 5 — Composition and resources

Tighten park overview framing around existing architecture with enough HUD-safe space, avoiding new object collisions. Preserve the beach palette and existing models/rigs. Use measured, reproducible image-byte optimizations that preserve texture pixels and non-image GLB data. If safe in the existing build, minify exported sea ES modules with licenses and module paths preserved; keep authored public source readable and unchanged by build tools. Verify transformed-module syntax, source immutability, offline/local browser behavior, rendering and release checks. Loading changes must retain fallback creatures and avoid late callbacks mutating a destroyed world.

## Acceptance

New solo visitor -> clear private-beach expectation -> profile -> optional dock action -> boat composer. Invited first visitor -> profile -> intended invitation exactly once, without generic guide. Returning visitor -> confirmed news -> direct existing reply/counter -> fresh result, no auto-read. All menu functions remain reachable in390x844,844x390,568x320 and PC1440x900; touch targets44px+, no horizontal overflow or blocked close. Keyboard/IME/late-response guards and same-beach persistence remain. Full suite, release build, real two-guest local flow, independent review, Korean final-copy readability/proofread/compare, then authorized deployment and public file/API/page verification. Browser emulation must not be described as physical device testing.

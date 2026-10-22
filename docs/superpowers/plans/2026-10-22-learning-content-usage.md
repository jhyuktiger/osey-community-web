# Learning paths, source comparison and five-video alignment

> **For agentic workers:** Use superpowers:subagent-driven-development for isolated frontend/content/usage modules. Root integrates, independently reviews, verifies and deploys.

**Goal:** Turn existing OSEY learning content into topic-guided routes, show source policy changes clearly, align public episodes 1–5, and let the owner inspect actual aggregate usage.

**Architecture:** Preserve the existing static six-locale Next export and approved image. Shared localized components provide the topic picker and before/after comparison. Canonical video episode metadata drives titles, counts, search and sequential video links. A narrow fail-open /api/usage adds daily aggregate counts to the existing SQLite Durable Object; authenticated Cloudflare Data Studio is the owner reporting surface.

**Tech Stack:** Existing Next16.4/React19.3/TypeScript/CSS modules, Cloudflare Workers Free + existing SQLite DO; no new dependencies or credentials.

**Spec:** User explicitly approved the preceding recommendations (interest-based guide, source comparison, actual performance measurement), deployment to osey.app, and aligning the website to the five public Shorts on channel UCJJLwe0HspZLyAvL_Dnmyjg. This approved chat is the implementation specification; no extra approval gate is needed for its routine design choices.

## Global constraints

- Continue feat/odyssey-osey-community-mvp, preserve unrelated DESIGN-IS folders and existing photo/search/learning storage schemas.
- Preserve warm ivory/blue editorial design; no generated photos, extra decorative animations or excessive new cards.
- Existing lesson IDs stay stable; video EP numbers are separate. Five public videos map EP1→lesson01, EP2→05, EP3→03, EP4→04, EP5→06. Remaining lessons stay readable without invented videos.
- Exact titles and summaries follow official public video descriptions, with source-backed project-model caveats. No actual purchase, staking, payout or profit guarantee.
- Six locales and keyboard/touch access; 320/390/1440px Chrome and WebKit; reduced motion and dark theme.
- Telemetry only stores server UTC day + fixed event/content/locale + count for 90 days. No identity, query, email, form content, referrer or IP stored by the application. Honor DNT/GPC, bound input/rate/storage, fail open on quota/error. No public stats API/new secrets/paid plan.
- Action counts are not unique people, video watch completion, or email delivery. Production verification must not seed synthetic usage or presence totals.

## Review focus

1. Existing bookarks/progress/return links survive topic selection and video reorder; locales keep correct route prefixes.
2. EP2 is lesson05, not lesson02. EP5 is lesson06; next published video follows metadata rather than summary order.
3. Policy applies to new nodes from 2026-11-01, two computing-power rates25→20, other benefits/rules unchanged; no clock-based entitlement inference.
4. Anonymous collector rejects unknown IDs, body overflow, cross-origin and privacy opt-out requests; failures cannot prevent reading, navigation or static asset delivery.
5. Long titles/translations and errors/empty choices fit narrow screens; no false video or email-success metrics.

## Tasks

### 1 — Topic learning and source comparison
- [x] Read established design context/Next docs and write pure topic mapping tests before implementation.
- [x] Create shared TopicLearningGuide(locale, lessons, guides) with 6 interest choices, curated existing links/checklist; no new persistent progress schema.
- [x] Create shared NodePolicyComparison(locale,id?) from existing nodeBenefitPolicy, source link and explicit before/after/date/target.
- [x] Root integrates into existing /start and node policy notice/related guide, reusing existing entry links and avoiding duplicate notices.

### 2 — Five public Shorts/content alignment
- [x] Verify official channel URLs/titles/descriptions; preserve distinction between video episode and summary ID.
- [x] Update academy metadata, focused source summaries and five locale dictionaries; expand search/sequential published links tests through EP5.
- [x] Root derives home/Academy counts and public-video entries from canonical data; maintain 8 readable summaries and portrait.

### 3 — Actual usage aggregates
- [x] Confirm current Free/API/Data Studio capabilities from official docs; implement pure validation tests first.
- [x] Add /api/usage fixed-schema collection and daily SQL counters to existing DO, explicit retention/day cap and error isolation; update exact deployment guards.
- [x] Add memory-only client dedupe/delegated tracking with DNT/GPC, omitted credentials/referrer; root mounts once and updates closed site-use notice.
- [x] Document owner Data Studio queries; check owner read access through existing authenticated account. No public statistics endpoint.

### 4 — Integration, verification, release
- [x] Unit/type/localization/static build and independent review; fix material findings before release.
- [x] Local Chrome/WebKit six languages mobile/PC, dark keyboard/privacy/error cases; source/video/learning/search preservation screenshots.
- [ ] Commit scoped files and push existing branch; wait for Cloudflare success (allow asynchronous webhook delay; do not expand auth merely for a pending build).
- [ ] Public UI checks with usage collection opt-out; screenshots and owner reporting instructions. Keep synthetic tests local only.

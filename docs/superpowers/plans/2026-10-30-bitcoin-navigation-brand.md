# Bitcoin navigation and yellow branding implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development for scoped implementation and verification. Execute the approved request continuously.

**Goal:** Make Bitcoin learning directly discoverable and visually distinct with accessible yellow accents.

**Architecture:** Keep existing course URLs, content, portrait bytes, and separate progress stores. Give Bitcoin a dedicated header entry and two compact course choices in the existing home learning area. A server-rendered Bitcoin layout scopes semantic brand colors to its ten pages; reusable yellow tokens support the menu and home link without recoloring ODYSSEY.

**Tech Stack:** Next.js 16.4.3 static export, React 19.3, CSS Modules, seven source-compiled locales, native Chrome and WebKit.

**Spec:** User request on 2026-10-30: separate Bitcoin menu and yellow branding; prior accepted PC/mobile navigation recommendation in test-results/bitcoin-navigation-review-2026-10-30/recommendation.json.

## Global constraints

- Preserve existing neutral design, ODYSSEY blue, all photographs, search, bookmarks and both learning stores.
- No external proofreading or Claude Code review. No new dependency, paid hosting, credential, or infrastructure.
- PC retains seven primary text entries by using the existing logo as Home. Mobile retains Home and pairs Academy and Bitcoin in the two-column menu.
- Labels are short in Korean, English, simplified Chinese, Japanese, Spanish, Indonesian and Vietnamese.
- Yellow controls use dark text. Normal text contrast >=4.5:1 and control/focus contrast >=3:1.
- Publish through the authorized existing Git/Cloudflare integration after verification.

## Review focus

- Nested /academy/bitcoin routes must activate only Bitcoin, including localized paths and route boundaries.
- Menus and home links must fit 320px mobile and desktop breakpoints, without disturbing language/theme controls or 200% zoom.
- Theme scope must disappear on leaving Bitcoin and apply before JavaScript; outside course pages retain blue.
- Yellow buttons, progress, focus, radio selections and inline links need distinct readable colors in both themes.
- Course entry changes must not mix progress, break search return, or change approved portrait bytes.

## Task 1: Header navigation

**Files:** src/components/header.tsx, header.module.css; a small active-route helper and focused tests if needed.

- [x] Add short Bitcoin entry immediately after Academy; omit text Home only on desktop.
- [x] Implement and test exact longest route match, locale paths and false prefix boundaries.
- [x] Preserve mobile closing/focus and apply semantic yellow only to Bitcoin's active/hover entry.

## Task 2: Bitcoin yellow theme

**Files:** new src/app/academy/bitcoin/layout.tsx and scoped CSS; src/app/globals.css tokens; Bitcoin component styles as required.

**Interface:** Global --bitcoin-accent, --bitcoin-ink, --bitcoin-link, --bitcoin-soft, --bitcoin-focus, --bitcoin-border; content wrapper data-bitcoin-brand.

- [x] Introduce initial-render scoped palette across hub, eight lessons and sources.
- [x] Separate bright fill from readable link text and selected/focus treatment.
- [x] Calculate contrast and inspect existing component states without changing content or photographs.

## Task 3: Home course discovery and translations

**Files:** src/app/page.tsx, page.module.css, six src/i18n/messages/*.json dictionaries.

- [x] Replace the existing Academy-band single entry with compact ODYSSEY and Bitcoin course links.
- [x] Scope eight-lesson description to ODYSSEY and label Bitcoin basics as eight reading lessons.
- [x] Add short menu and course labels to all six dictionaries and verify complete coverage.

## Task 4: Verification and release

- [x] Capture baseline before replacing out; run build:release and focused source review.
- [x] Verify native Chrome/WebKit desktop and mobile, all seven locales, both themes, menu focus, 200% zoom, no-JS and separate search/progress behavior.
- [ ] Inspect screenshots, correct concrete defects, then commit and push explicit task files.
- [ ] Verify matching Cloudflare commit and Ready deployment with 100% traffic, then check public PC/mobile routes.
- [ ] Record evidence, stop owned local server and close task-owned deployment tab.

Publication and server cleanup receipts are generated after the release commit in test-results/bitcoin-navigation-brand-2026-10-30/.

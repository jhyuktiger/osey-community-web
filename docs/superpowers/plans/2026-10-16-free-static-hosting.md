# Free Cloudflare Static Hosting Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Keep osey.app available with the Mac web/tunnel services stopped, using free Cloudflare static assets and preserving the approved UI, images, search and learning.

**Architecture:** Export the existing Next application to static HTML/RSC/JS/CSS. Move the full search route to its existing browser search engine; serve images as static files. Validate an independent Cloudflare preview before changing the two dedicated tunnel hostnames.

**Tech Stack:** Next16.4, React19.3, TypeScript, Cloudflare Workers Static Assets; no Worker script, paid runtime or backend.

**Spec:** `docs/superpowers/specs/2026-10-16-free-static-hosting-design.md`

## Global Constraints

- Continue `feat/odyssey-osey-community-mvp`, clean baseline c12a5bc, 82 unit tests passing. User's existing-branch preference governs working in place; build in a separate output directory so the running legacy service stays usable.
- Hosting remains free; no paid plan or account-wide credential expansion. Use the existing authorized account session to upload only exported public output.
- Preserve original image bytes, static approved OG JPEG, UI, local storage keys, validated URL destinations, reduced motion and disabled finance features.
- Preserve HTTPS osey.app origin; Cloudflare preview URLs are temporary validation targets. Do not change noindex.

## Review Focus

- Direct search URL, submit, Back/Forward, duplicate/long q and no-JS fallback.
- Static RSC payload MIME and clean routes, trailing slash normalization, stale cache and private-path 404.
- Image source/srcset/fallback without `/_next/image` runtime or altered master assets.
- Existing learning progress/return/reading position across the same HTTPS origin.
- Actual Mac independence, reversible DNS cutover and free/no-script deployment configuration.

### Task 1: Static search

**Files:** `src/app/search/page.tsx`, new focused search components in that folder, `scripts/verify-static-search.mjs`.

- [x] Write browser coverage for direct q, submit, Back/Forward, long/repeated q, empty results, keyboard and static fallback.
- [x] Reuse existing index and searchContent in a static shell with Suspense-wrapped client query handling. Keep UI/CSS unchanged and explain no-JS behavior truthfully.
- [x] Run search unit tests/typecheck and verify browser behavior against the exported app. Chrome7/7; WebKit functional/geometry/axe passed, aggregate pageerror guard6/7 with an existing prefetch diagnostic retained and compared to the legacy server.

### Task 2: Export and hosting configuration

**Files:** `next.config.ts`, `package.json`/lockfile if necessary, `.gitignore`, static image loader/build preparation script if needed, `public/_headers`, `wrangler.jsonc`, deployment/browser checks.

- [x] Add static build mode with isolated build output and real exported assets. Keep the running legacy Next server intact.
- [x] Replace runtime image optimization with static assets; keep portrait contain/fallback and original photo/JPEG hashes.
- [x] Add static security headers/noindex/cache configuration and clean-route/404 behavior, no Worker main or paid bindings.
- [x] Build with SITE_URL=https://osey.app, locally serve with Cloudflare tooling and validate routes, static search, navigation, Academy motion, assets, sharing and mobile.
- [x] Independently review changed source and export contents before publication.

### Task 3: Publish and verify Mac-independent domain

**Files:** `docs/26-free-static-hosting.md`, screenshots and machine-readable verification results.

- [x] Create/upload the dedicated free static app through the authorized session and verify its preview URL before DNS changes. App `osey-community-web`, observed version `071bc92c`; preview HTTP7/share7/search7/Academy-return11 passed. Motion timing failures and successful focused repros retained separately.
- [x] Replace only apex/www dedicated tunnel mappings with the new Cloudflare-hosted app; preserve a documented rollback.
- [x] Stop only this site's Mac web and tunnel LaunchAgents, then validate public HTTPS, image bytes, direct paths, search, learning, 404 and mobile/PC. All three disabled/unloaded; port3000 closed; actual domain HTTP7/core10/search7/share7 passed afterward. No physical power-off test claimed.
- [x] Record real plan/billing boundaries, deployment ID, known limitations and update procedure. Commit only this task's files on the existing branch after verification. See `docs/26-free-static-hosting.md` and `screenshots/free-static-hosting/verification-summary.json`; successful checks and remaining WebKit/motion diagnostics are separated.

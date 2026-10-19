# Six-language static localization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Preserve Korean and add English, Simplified Chinese, Japanese, neutral Spanish and Indonesian with localized content, navigation and search.
**Architecture:** Keep the existing Korean sources as the single component/layout source. Versioned translation dictionaries cover exact source literals and data. A build-time Babel AST compiler creates isolated localized route-group copies and shared locale helpers in the existing checked build copy. Every language is statically rendered in the same Next build; no runtime translation API, DOM rewriting, proxy, or paid service. Korean URLs remain unchanged; translations live at /en /zh-CN /ja /es /id. Identical stable content IDs preserve reading/bookmarks across language switches.
**Tech Stack:** Existing Next16.4/React19.3/TypeScript/CSS Modules/static Cloudflare. Next's bundled Babel parser; no new dependency.
**Spec:** User approved all five languages after the described English-first structure, native-language wording, shared progress/search, original video/PDF distinction. Existing branch continues from6683789; old audit dirs remain untouched.

## Global Constraints
- Preserve approved photos/logos/OG bytes, existing Korean functionality, stable content IDs, numeric financial terms, explicit conditions and lack of execution/data collection.
- No unreviewed runtime translation, no invented native-review endorsement, no automatic language redirect. Native-name language selector preserves safe path/query/hash; invalid locale has real404.
- All source literals must have a nonempty dictionary value before localized export. Source changes invalidate coverage rather than silently shipping mixed Korean pages.
- Keep search aliases for English/project names and add local terminology; each locale searches its translated catalog and results remain inside that locale.
- Keep permitted informational SEO scope, prefix canonical/hreflang/sitemap, and excluded pages noindex. Preserve root static assets and private file protections.

## Review Focus
- Templates/JSX strings/imports/route regexes must compile without translating IDs, storage keys, URLs or numeric values; test AST behavior and dictionary coverage.
- Language links must preserve current route/hash, handle from-return query safely and not expose protocol-relative/open redirects.
- New language words must fit320/390/1440 layouts; keyboard/escape/focus and noJS native links remain usable.
- Completion/bookmarks share IDs, while pixel-specific reading positions must not be mistakenly reused across language versions.
- Financial percentages/dates/fee values must retain meaning across every locale, and original videos/documents must be labeled.

### Task1 — Dictionaries (three independent agents)
- [x] Extract visible literal/data catalog and author English; Chinese/Japanese; Spanish/Indonesian in separate files. Keep exact1193 keys and source facts. Validate JSON, complete key sets and no empty entries. Native review not claimed.

### Task2 — Static compiler and locale selector (root)
- [x] Add failing unit tests for AST literal/data translation, route-prefix handling/import mapping/regex and missing-key rejection; implement isolated locale generation and re-run.
- [x] Add restrained accessible native-name selector to existing header, preserve route/query/hash and progress; show original-language note on translated video/resources.
- [x] Integrate with build-static packaging, headers, permitted canonical/alternate/sitemap. Only generated source copies change route layout; authored Korean page components stay in place.

### Task3 — English integration then remaining locales
- [x] Build English preview first with full translations; verify HTML lang/meta, guide body, own-language search, Back, email, manual progress and language switch320/390/1440.
- [x] Enable all five catalogs, run unit/type/static build, verify full coverage and source numeric/source assets integrity.

### Task4 — Review, public release
- [x] Fresh read-only implementation review, fix material findings. Run focused Chrome/WebKit multilingual flows, layout overflow, accessibility and preserved Korean regressions. Inspect PC/mobile screenshots.
- [ ] Commit scoped files, push existing authorized Git automatic Cloudflare deployment, verify actual six-language public routes/assets/search/learning and report live previews with limitations.

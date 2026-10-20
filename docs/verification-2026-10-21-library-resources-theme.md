# Library, source cards and system theme — 2026-10-21

Implements all four approved recommendations from the public UI audit, based on d06fdbe, on the existing development branch.

## Changes

1. Move the single recent-30-days control into the existing native filter disclosure at every width. Keep query, selected filters, reset scope, sorting/view state, browser history and resize focus behavior. Mobile result tools now reserve room for complete selected sort labels alongside list/grid controls.
2. Add one compact, localized, data-derived source-document count link above the Guides search. It opens the existing localized Support resources section. Align the global search destination description; no new resource page, duplicate cards or search-ranking change.
3. Preserve ordinary mobile/desktop card sizing. At360px and narrower, use the full width for metadata/source/actions, with72px previews and the title alongside. Keep language text13px and action/cover touch targets44px. Images and original-language metadata remain unchanged. English320 cards reduce from326.8/304.7px to239.0/251.7px; Spanish320 to239.0/274.4px.
4. Resolve an initial theme before hydration from a valid explicit saved light/dark choice, otherwise the OS color preference. Follow OS changes while automatic. A manual toggle becomes authoritative, including for the current page if storage writes fail. Preserve current controls, labels and logo assets. Seven behavior tests cover resolver/controller/bootstrap paths. With all JavaScript disabled, existing light fallback remains; a failed storage write cannot persist across a full reload.

No approved OSEY image/logo bytes, numerical conditions, original PDF/video paths, learning/bookmark keys, backend, billing, permissions or infrastructure changed. Installed Next16.4 Server/Client, CSS, layout/static-export guidance was consulted. Independent review found no blocking product issues after the44px thumbnail target fix.

## Verification

- `npm run build:release` passed:162/162 unit tests, TypeScript, five foreign dictionaries covering1184 source keys, approved-image checks, static export1561 public files without a server script.
- Final typecheck, localization verification and `git diff --check` passed. Twelve authored product sources match the isolated build after normal locale/import rewriting.
- Guide library discovery:12/12 Chrome and12/12 WebKit. All six languages; selected values fit at320/390, sort/view row, one recent filter, reset scope/focus, localized count jump and Back/query/view restoration.
- System theme:61/61 Chrome and61/61 WebKit. Six locales at320/390/1440, OS changes, manual choice/reload, invalid/blocked storage, failed writes, hydration-blocked prepaint theme, matching logos and synchronized control labels/icons. Separate Korean dev run11/11 passed. Full static results govern release.
- Source card layout:36/36 Chrome and36/36 WebKit. Six locales across320/360/361/390/768/1440, complete language metadata, correct PDF paths, contain/aspect ratio,44px controls and compact narrow action rows.
- Existing compact filters13/13, filter scopes20/20, learning/library polish8/8, enlarged metadata13/13, and resource lightbox8/8 passed in Chrome. Include six languages,200% text, dark mode, bookmarks/completed learning, keyboard preview/focus restoration, failures and no-JS originals.
- Existing media-language matrix25/25 passed in WebKit, retaining immediate video, pending states, correct language descriptions, source navigation and no-JS behavior.
- Additional accessibility checks:8/8, KO/ES mobile/PC and light/dark, open filters included, zero confirmed axe violations.

Evidence is under `test-results/library-resources-theme/`, including final source-card and theme/discovery screenshots. Initial source-card fixture incorrectly required13px for unchanged desktop metadata, which remains12px by design; the fixture now retains desktop12px/mobile13px and separately checks13px original-language text. Initial results are retained; both corrected full matrices pass. The first source-copy identity check used the wrong generated layout location; the corrected normal `(ko)` path check passes without changing product code.

## Deployment

Use the already authorized Git-triggered free Cloudflare deployment from `feat/odyssey-osey-community-mvp`. Public checks, rollout markers and PC/mobile screenshots belong under `test-results/library-resources-theme/live/`. Read-only audit folders remain outside this implementation commit.

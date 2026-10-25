# Beginner reading continuity — 2026-10-25

The user approved priorities1–3 and publication. Existing ivory/blue/navy design, OSEY portrait, source/video identities, search, bookmarks, reading checks and six languages are preserved. The future operator after acquisition remains undecided; this change adds no administration, account, paid plan or infrastructure feature.

## Resulting behavior

- Home's first reading card and a fresh Academy first-story action enter the existing overview01→02→05 sequence. Home/Academy re-entry preserves a valid selected path; read-marked02 advances to05 rather than ordinary03. Completion of those three readings links to the existing participation checklist and never claims all eight guides are read.
- The legacy last-lesson key remains a raw01…08 ID. A separate strict matching `{id,topic}` key stores only supported path membership, never arbitrary URLs. Corrupt, duplicate, mismatched and extra-field values fall back to legacy behavior. Direct media visits clear older selected intent. Denied/partial storage writes, cross-tab changes, queued events and missed clears during remount are covered by behavioral tests.
- Actual lesson01/02/05 reading content starts with a plain answer and concrete source-grounded task/comparison example. Original technical text remains in native closed details. Node policy, its two separate25%→20% changes, effective date/source and rights/cash-rate cautions stay visible. OneAI pricing/dates and availability qualifications remain accessible in the original detail text.
- The stable `header#lesson-summary` is a concise actual topic heading available during SSR/no-JavaScript. Its enhanced stage line identifies valid topic and step after hydration, without replacing the focus target or drawing a focus frame around the long article.
- Seventeen source strings were added to each of five translation dictionaries; all previous1,342 keys/values remain intact. Existing six-language progress formatters are reused.

## Verification

- Meaningful RED evidence: natural02overview→Home previously lost `learning=overview`; context, storage and rendered-action tests failed before implementation, then passed. Final focused worker suite47/47.
- Final `npm run build:release`: PASS345 unit tests, catalog, TypeScript, five dictionary validations, six-language static output1612 public files, approved image hashes and deployment exclusions. Initial integrated build passed344 tests; final build includes the additional missed-clear/remount regression and matching final hook bytes.
- `scripts/verify-beginner-reading.mjs`: Chromium156 and WebKit27.2 each PASS17/17, errors empty. Matrix: six locales390px, KO1440 light/dark and390 dark, ES/ID320. Actual first-card/Academy entry, topic headers/focus/clearance, native details, policy visibility, natural resume/reload/next/completion, ordinary media vs specialist paths, legacy/corrupt contexts, search/bookmarks, language-sheet geometry and theme controls; no-JavaScript KO/ES also checked.
- After the final small storage-remount fix, affected five KO integration scenarios were repeated on both engines. Release snapshots were checked against final source. No source/copy/layout change followed the full visual matrix.
- Eleven approved OSEY image hashes matched per engine. Root visually inspected KO390, KO1440dark and ES320 reading captures. Independent read-only whole-diff review found no material product issue.

Evidence is retained under ignored `test-results/beginner-reading/`, including release logs, browser reports/screenshots and the independent/worker review record. Public deployment acceptance is separately recorded there after an exact-SHA Cloudflare check succeeds; this document records local verification rather than a prospective deployment claim.

## Boundaries

Active tests require loopback and block telemetry, media embeds and non-GET actions. Public verification uses passive GET/HEAD with DNT/GPC, no seeded learning state or form/email/clipboard actions. Old browser fixtures that expect the entire article under `#lesson-summary` have historical assumptions; the current focused suite checks the approved concise header and original details separately.

Mobile means browser viewport emulation. No physical phone, native-speaker certification, unassisted beginner comprehension study or commercial outcome is claimed. Original project plans remain qualified as supplied plans; this UI change does not establish live service availability or acquired rights.

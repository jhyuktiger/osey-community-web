# Bitcoin learning continuity — 2026-10-31

Baseline: `0f55850c1d0bb8b17f3873c85f36728b0191f2f9`. The user approved the three recommendations from the preceding PC/mobile review. Implementation scope is recorded in `docs/superpowers/plans/2026-10-31-bitcoin-learning-continuity.md`.

## Chapter completion and sources

The single existing Bitcoin chapter navigation now follows the read control inside the article. Its scoped top margin is24px on PC and20px on mobile. The original first/previous/next/last destinations and ARIA label are retained. Original references remain alongside the article on PC and follow it on mobile.

The local Chrome390 baseline reproduced the public observation: read-button bottom1469.84375 to next-chapter-link top2102.78125 gives632.9375px. A separate wrapper-to-navigation measurement is495.9375px. Final comparisons must use the same endpoints; neither measurement is described as a removed reference block.

## Home continuation and counts

Only the existing Home Bitcoin course link becomes progress-aware. Fresh server HTML, no-JavaScript and invalid/empty records keep the original course-hub link and description. Returning readers see the existing independent store's selected valid chapter and an explicit continuation/title, opening its supported summary fragment. All-read readers receive the resources destination and corresponding visible description. No record is written by rendering Home, and the ODYSSEY Home feature/resume selection is untouched.

The existing eight-summary label now explicitly identifies ODYSSEY, including the accessible group name. Counts still use their original catalog sources and keep their original destinations. Six dictionaries add only three finalized labels; existing translations are unchanged. No combined course count or new storage key is introduced.

## Verification

The Home implementation's initial six-case behavioral/render suite recorded four expected failures for absent returning/completed destinations before implementation. The focused combined run then passed23 tests covering Home rendering, all seven locale prefixes/titles, independent stores, Bitcoin selection and catalog behavior.

`npm run build:release` exited0: publication catalog check,545 tests passed/zero failures, typecheck, six dictionaries covering1888 source strings each, approved portrait provenance and2361 static public files. Internal source review found no actionable issue in the combined approved scope. `git diff --check` passed. Local native browser evidence, protected post-commit publication checks and cleanup receipts are stored under `test-results/bitcoin-continuity-2026-10-31/`; pending checks are not inferred from build success.

Local Chrome156.0.8078.76 and WebKit27.2 each passed53 unique bounded checks. Coverage includes seven locales at320/390/1440px with alternating light/dark themes, all eight chapter destinations, a single navigation before references, keyboard order, translated Home continuation, completion/invalid/blocked-storage/cross-tab/no-JavaScript states, independent ODYSSEY progress, original Home feature/portrait geometry and hashes, and a search smoke check. Runtime, HTTP, cleanup and unclassified transport errors were zero. Initial fixture assumptions about lazy image loading, generated class/static asset paths and an unseeded overview-context query were corrected; their first receipts and targeted reruns remain in `harness-diagnostics.md` and the summary.

Both engines measured the first chapter at390px with the same baseline endpoints: read-button→next-link distance is now157px, reduced by475.9375px; read-wrapper→navigation is20px. Original references follow the navigation on mobile and retain their URLs. Representative Spanish320px navigation and Home layouts were visually inspected. The owned preview server and native browsers were closed. These are native browser engine/viewport checks, not physical-device, native-speaker or actual novice testing.

Public verification uses a separate read-only driver that refuses to launch without the root-observed matching full commit, Cloudflare Ready100%, active-version identity and approved service/origin. Its final gate and result receipts are recorded after this document's commit in the ignored evidence directory.

No image bytes, underlying lesson content, source URLs, financial conditions, ODYSSEY progress logic, dependency, paid service, hosting setting, credential, proofreading MCP or Claude Code review was changed or added.

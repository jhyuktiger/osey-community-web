# Search and beginner reading — verification2026-10-30

## Scope and implementation

The user approved four improvements after the motion follow-up review. Source baseline:19a0d13ae7a0c8924c78795a306e58b9c4410600. No Claude Code or MCP review/proofreading is used.

- Existing Academy search identities, filters/ranking/count limits and previews are retained. Body-only results derive their primary target from the reading summary; explicit episode/video and visible video-title searches retain the published player target. Separate reading/video links remain ordinary sibling anchors, outside the modal listbox. EP.05-1 stays video-only. No matching reading counterpart is invented.
- Search display categories become shorter without changing internal kinds. Academy metadata names the destination and omits the duplicate description; the complete authored description stays in the index. Coarse-pointer use hides keyboard-only help until non-composing keyboard navigation; opening resets that display state. Existing active-descendant, primary Enter, IME safeguards, focus and history mechanisms remain.
- Intro01 has a short answer and two plain role lines. Its original everyday example stays visible. The exact A2 sentence and original full dated/source qualification move into the existing detail disclosure; current official availability checking remains visible. Optional roles/detail notes are indexed so their facts remain searchable.
- The shared beginner link now says `ODYSSEY 공식 홈페이지` and retains its original official root URL and new-tab behavior. Six dictionaries cover the new split strings and search labels; no other lesson summary is rewritten.

No runtime dependency, artwork/media bytes, source document, policy fact, progress/bookmark identity, beginner01→02→05 sequence, video ordering or existing motion is changed.

## Automated release evidence

`npm run build:release` exits0:486 tests, zero failures; typecheck; six foreign-locale coverage checks(1721 source strings each), percentages and AST/data compilation; approved source/portrait hashes and proportional image sizes; static export1906 public files. The legacy `.next` build remains untouched. Logs: `test-results/search-intro-refinement-2026-10-30/build-release.log`.

Routing tests first fail for body-only video destinations/missing paired targets, then pass. New field checks ensure moved details and role copy remain in the corpus. A pre-existing everyday-question assertion checked JavaScript object reference identity; query-derived destinations now require immutable result copies. The replacement assertion verifies an existing stable ID, compares every indexed field except the derived href, requires the original href for non-Academy results and accepts only authored reading/video destinations for Academy results. This preserves the original no-synthetic-content requirement.

## Native and publication evidence

The actual pre-change static export was captured in native Chrome/WebKit before rebuilding. Baseline source/version is known; home geometry/artwork and seven-language original examples, dated scopes, sources and branding are archived. Evidence directory: `test-results/search-intro-refinement-2026-10-30/`.

First fixture failures are retained. Existing YouTube iframe mounting is intentional; blocked off-origin playback is not a product defect or a requirement for zero iframes. Locale home paths use `/en` etc., without adding a nonexistent local-export trailing-slash route. Unspaced previously unmatched search text is recorded separately and does not expand this change's recall scope.

Browser contexts are disposable, with DNT/GPC and same-origin GET/HEAD only. API/telemetry, off-origin requests and mutations are blocked. IME checks simulate composition-event flags, not an OS input-method session. Physical devices, actual video playback, real user comprehension, clipboard/email delivery and external official-site availability are not certified by these tests.

Native acceptance summary:30 distinct cases pass(15 per engine), no unresolved failures. This combines preserved passing cases and corrected reruns without deleting their first fixture failures; see `native-green-summary.json`. Protected home geometry/photos match at1440/390/320; seven-language original examples/scopes/source URLs/branding and mobile action pairs pass. The exact Cloudflare Ready100% commit/version is recorded in the public evidence receipt after verification. A local successful build alone is not proof of a public deployment.

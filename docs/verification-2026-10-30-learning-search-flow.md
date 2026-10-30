# Learning and search flow refinement — 2026-10-30

Baseline: `a6fc418fbbefa3e9153be5e431ff7d521f8b452e`. The user approved the four recommendations from the preceding live PC/mobile review.

## Guide results and FAQ handoff

The reproduced desktop filter problem left the count at y=-298 and the first result at y=-178 after selecting the initial stage and Nodes topic. A bounded viewport helper now reveals obscured results only after an explicit desktop filter action. Typing, URL restoration and mobile filtering retain their existing behavior. Keyboard focus remains visible; when focus and count cannot both fit, the existing results action becomes available on desktop for deliberate navigation.

A guide search with a nonempty query and zero results offers the same question in Help. The `faq_q` parameter is encoded and bounded to 160 characters; duplicate parameters, control characters and oversized URLs are rejected. Explicit FAQ hashes take precedence. The consumed-query marker preserves edited FAQ search/category/open-state through Back and prevents hydration/router echoes from overwriting a draft; fresh same-page question changes still apply.

## Home continuation

The large Academy card and compact continuation now share a validated selector. A fresh server-rendered page still offers introductory lesson 01, while a returning reader sees the selected next/resume lesson, guide, completion checklist or full library. The introductory order remains 01→02→05. The displayed video episode comes from the selected lesson's publication metadata; for example, introductory step 2 correctly identifies its EP.06 video. No storage key or Bitcoin progress behavior changes.

Visual verification removed a first implementation's unnecessary hidden sizing copies, restoring the original natural caption/status frame. A final refinement groups the book icon and action text so long translations cannot strand the icon on a separate line. The supplied OSEY portrait and its frame remain unchanged.

## Staking source context

Beside period selection, a compact explanation distinguishes gradual principal release from terminating the entire position. The supplied headquarters Q&A, October 2026 edition, pp.12–13 was checked directly: question 3 describes principal release over the selected term; question 6 gives the 360-day no-early-termination example. New copy explicitly identifies these as supplied material, retains official confirmation for current application and flexible conditions, and links the detailed guide and PDF page12. Existing M multipliers, period selection and inquiry handoff remain unchanged. This does not verify present service execution or recommend participation.

## Verification

`npm run build:release` exits0 with 539 tests passing, zero failures, typecheck, six dictionaries covering 1886 source strings, approved portrait provenance and 2360 static public files. After the two visual-only card refinements, 17 focused tests/typecheck pass and final static builds pass; no unrelated full-suite repetition was needed. Independent internal source review and the final icon/aria review report no actionable finding.

Native evidence under `test-results/learning-search-flow-2026-10-30/` covers the reproduced filter issue, keyboard fallback, mobile disclosure/typing, guide return/Back, encoded FAQ handoff/draft/history/specific hash, fresh/returning/completed/blocked-storage home states, staking links/inquiry, and seven-language PC/mobile layouts. Initial fixture failures and corrective receipts are retained. Cloudflare publication identity, bounded public checks and owned-process cleanup are recorded after this document's commit. Native viewport checks do not certify physical devices or actual novice comprehension.

Local native acceptance is complete in Chrome156 and WebKit27.2: 14 focused checks and 68 bounded layout views per engine pass, followed by 10/10 final home-icon checks per engine. Runtime errors are zero. The natural fresh desktop card is539.297px tall with its original528×330 portrait frame. Representative filtered desktop results, Spanish320 staking/source explanation, and Japanese/Spanish returning cards were visually inspected. The owned7614 preview server was stopped with its PID verified; the port is free. Public verification still requires the matching post-commit Cloudflare Ready100% gate.

No dependency, paid service, hosting configuration, credential, source PDF, image bytes, external proofreading MCP or Claude Code review was added or changed.

# Episode discovery implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Execute continuously within the user's approved1–3 scope.

**Goal:** Make episode searches precise, separate published videos from stable learning guides, and connect EP.01→EP.02.
**Architecture:** Explicit `videoEpisode` publication metadata plus a small shared published-video selector; existing static server-rendered links/rows and existing search pipelines. Preserve guide IDs and client learning storage.
**Tech Stack:** Next16.4 static export, React19, TypeScript, CSS Modules, existing Cloudflare Git deploy.
**Spec:** Approved user request and preceding audit recommendations1–3; DESIGN-IS-2026-10-21/post-ep02/01-evidence.md E1–E3.

## Global constraints
- Continue feat/odyssey-osey-community-mvp; do not stage preexisting audit folders.
- Preserve approved portrait bytes, layout palette, all six locales, search aliases/filter/Back state, reading/bookmark/resume IDs.
- Guide01 is EP.01; guide05 is EP.02. Guide02 remains OneAI with no video. Do not renumber or invent unpublished video URLs.
- No new dependency/backend, autoplay, click-to-load gate, tracking or billing changes. User authorizes final deploy.
- Task owners edit disjoint files. Root owns data/helper, video continuation and integration. UI agent owns dictionaries and Home/Academy published-list composition. Search agent owns search internals/tests.

## Review focus
- EP2 versus EP20 and dates2026; punctuation/fullwidth and complete multilingual labels; aliases and highlight offsets stay aligned.
- Published rows only include validated URLs with positive episode metadata, sort by episode without mutating lesson order; unknown/pending IDs have no video continuation.
- Published-video query route and ordinary topic query both reach stable guide05; results do not lose the meaningful video title after a question mark.
- Video continuation preserves Academy `from` filter/origin context, and never marks a guide read; existing guide01→02 and05→06 pagination remains separate.
- Long EN/ES text fits320/390/1440, focus/touch targets, no-JS useful links and photo remain intact.

### Task1 — Publication model and video continuation (root)
Files: src/data/academy.ts, new src/lib/academy-videos.ts, new src/components/academy-video-navigation.tsx/.module.css; lesson template/progress labels; tests/academy-videos.test.ts.
Interfaces: `Lesson.videoEpisode?: number`; `getPublishedLessons(lessons: readonly Lesson[]): Lesson[]`; `getVideoNeighbors(lessons: readonly Lesson[], id: string): {previous: Lesson|null; next: Lesson|null}`.
- [ ] Add meaningful failing selector/order/pending/invalid-ID tests and observe red.
- [ ] Add explicit1/2 metadata, pure selectors and server-rendered continuation through existing AcademyLessonLink.
- [ ] Distinguish reading pagination labels; retain read/storage semantics.
- [ ] Verify focused units; later browser verifies01→05 and guide01→02 independently.

### Task2 — Episode search (search agent)
Files: src/lib/search.ts, global-search.ts, search-preview.ts only if needed; relevant unit tests.
- [ ] Reproduce EP02/EP2 miss, English false date/substring matches, and preview/title issue with failing tests.
- [ ] Normalize explicit episode queries safely and keep offset normalization equivalent; make episode intent resolve only matching published metadata while preserving other conjunctive words.
- [ ] Use actual video title for published search results and explicit learning-guide metadata; keep kind/IDs/routes/Back contract unchanged.
- [ ] Verify search/offset/preview and full unit suite; send new source translation keys to UI owner.

### Task3 — Published-list presentation and locales (UI agent)
Files: new published-video-list component/module, Home/Academy pages/CSS, academy-library presentation labels, five message dictionaries.
- [ ] Add compact existing-style published-video rows, ordered EP.01/02, distinct from eight-guide reading list; use getPublishedLessons.
- [ ] Home Academy preview surfaces published videos; approved hero photo/card stays intact.
- [ ] Keep list filters/IDs/restore target; label reading list and guide numbers clearly.
- [ ] Add all UI/root/search strings to five dictionaries; verify locale coverage and units.

### Task4 — Integrate, verify, deploy (root + fresh reviewer)
- [ ] Focused browser regression authored against old output, then build:release (all units/typecheck/locales/static assets).
- [ ] Browser all six editions390/1440 plus320 narrow/no-JS, Chrome and scoped WebKit; search modal+page+Back, published order, video/reading paths, manual progress, approved photo. Capture meaningful screens.
- [ ] Fresh code/spec review; fix actionable findings and verify affected cases.
- [ ] Explicit-stage only task files, commit/push, wait for unique public markup, public PC/mobile check and real iframe capture. Record verification and report concise public links.

## Review rulings and progress
- Task1 red→green: separate publication metadata, nonmutating valid-video selector, stable ID01→05 video neighbors; guide01→02 reading order unchanged.
- Task2 red→green: normalized exact episode tokens and original grapheme offsets, actual published titles; attached CJK queries added after fresh review while Latin/digit boundaries stay strict.
- Task3: compact rows, source-language labels and six editions; approved portrait unchanged.
- Ruling: new published-list entry carries validated current Academy q/category using AcademyLessonLink. It clears an older reading-row restore ticket so explicit return cannot jump to an unrelated guide row; native browser Back retains its own scroll history. Existing reading-result position restoration remains unchanged. Proven by failing published-origin browser case plus stale-ticket unit red→green.
- Fresh review: both P2 findings above resolved, no other actionable regression. Final release:177 unit tests, typecheck, locales and1,547-file static export passed. Browser evidence and public verification are recorded in the task verification document.

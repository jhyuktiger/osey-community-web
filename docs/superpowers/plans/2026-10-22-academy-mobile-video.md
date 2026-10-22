# Academy mobile video polish implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development for the scoped tasks below. Preserve the approved interface and public video behavior.

**Goal:** Make six Academy videos easier to open, navigate and use on phones while retaining the OSEY image, eight reading IDs and immediate embedded players.

**Architecture:** Keep the existing static lesson routes and both EP.05/EP.05-1 iframes. Separate full-width video metadata/actions from the9:16 frame, provide explicit player anchors, and shorten mobile video navigation. No player tabs, click-to-load gate, autoplay, dependencies or service changes.

**Tech stack:** Installed Next16.4/React19.3, CSS modules, existing six-locale source transform and Cloudflare static deployment.

**Spec:** User's current request plus confirmed design context in `.impeccable.md`; in-chat decision to preserve the frame ratio, widen surrounding controls, add video/summary jumps and compact previous/next controls. “Remaining” is treated as these connected video flows unless the pending optional clarification identifies another item; previous five audit items are already completed in17582fb/1a59f50.

## Tasks

- [x] Capture current mobile geometry and a failing focused browser check before the source build changes.
- [x] VideoPlayer: constrain only the portrait frame; full-width metadata and actions, compact duplicate primary title only when equal to the page heading; retain full iframe title, language IDREF, pre-frame summary shortcut, immediate iframe and exact inquiry link. Make YouTube/inquiry actions a44px+ responsive pair, followed by readable helper text.
- [x] Mobile previous/next: two compact EP columns, full original titles in accessible names; retain full desktop titles and existing safe/native link behavior.
- [x] Give primary players stable `video-NN` anchors. Video-key links and published search entries open those anchors; old bare lesson URLs and `#video-05-1` remain valid. Reading links still use `#lesson-summary`.
- [x] On guide06, add a small native jump bar for EP.05, EP.05-1 and the learning summary. Extend existing fragment focus handling only to rendered video anchors.
- [x] Translate any new static labels across all six locales; retain all source facts and media identifiers.
- [x] Independent source review,247+ unit tests, types and release build; focused Chrome/WebKit checks on mobile320/390/430 and desktop1440, all six locales, reading/search/inquiry state preservation. Keep DNT/GPC and no synthetic production telemetry.
- [ ] Commit only this task, push the authorized development branch, confirm Cloudflare success, inspect public desktop/mobile, and deliver preview/screenshots.

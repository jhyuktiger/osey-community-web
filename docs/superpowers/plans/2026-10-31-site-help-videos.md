# Site help videos implementation plan

**Goal:** Place the user's two short MP4s where their instructions apply, and make the site walkthrough immediately visible on a first Home visit.

**Approved scope:** User requested placement and first-open site guidance in chat. The chosen small integration preserves existing layout, portraits, blue/yellow branding, seven locales and search/learning state.

**Implementation:** Existing Next.js and native dialog/video controls; no new dependency or paid streaming service. MP4 originals are copied byte-for-byte to public media. Posters are extracted from the source. The walkthrough is opened on the first plain Home visit and can be reopened manually; `/start` also offers manual entry. The wallet-safety video belongs to `/guides/wallet-check`.

## Tasks

- [x] Inspect source metadata and representative frames; identify the walkthrough and wallet safety content, verify complete decode and record hashes. Frame inspection is not a claim of complete audio review.
- [x] Add stable video metadata, posters and page placements. Keep native audio playback under user control.
- [x] Implement native dialog lifecycle and a separate seen flag shared across locales, with blocked-storage fallback. Avoid interrupting hash/search entry and another open dialog.
- [x] Verify keyboard close/reopen/focus, scroll position and header width, video unload after close, on-device-sized playback and Range support, seven locale layouts and protected existing state.
- [x] Run required release checks and independent internal source review. No external MCP proofreading or Claude Code review.
- [ ] Publish on the existing release branch, confirm exact Ready100 version, then run bounded first-party public checks and retain a completion receipt outside the deployment.

## Review boundaries

The two videos have Korean voice and on-screen captions; translated site labels do not imply translated media. A first visit shows the player directly with controls; it does not force sound or autoplay. Closing the walkthrough suppresses automatic reopening while retaining manual access. Any physical iPhone/Android or audio-listening limitations must be stated separately from browser viewport verification.

# Beach photos, sled record challenges and earned keepsakes

## User-visible behavior

- The camera menu and places menu lead to one beach photo spot. The three poses use existing networked character expressions. A three-second shutter exports the actual 3D scene as a branded PNG without HUD, names or chat. Users can save/share the local file and separately copy a same-place invitation. No photograph is uploaded by the application.
- Each room guest retains a server-validated personal sled best. A completed solo or paired race opens the result sheet with a direct records action. An immutable seven-day link lets another guest compare a ride with the saved path, including when its owner is offline. The recorded character has separate translucent materials and never participates in live collisions or player counts. Challengers use the recorded rider's exact starting gate; an occupied gate blocks the challenge. Near-coincident ghost bodies and boards fade while the comparison label remains visible through the shared label collision fitting. Saved replay coordinates and timing stay unchanged.
- The shared menu contains three permanent cosmetic keepsakes. One sled finish earns the bucket hat, a 20m skipping throw earns sand footprints, and one paper boat launch earns the star pattern. Historical server records seed eligible unlocks. There are no purchases or coin deductions. Equipment is shown to other guests, and saved boats retain their offline owner's pattern.

## Data and authority

Existing guest credentials and canonical identity recovery apply. `sea_sled_bests`, `sea_sled_challenges` and `sea_wardrobe` are created idempotently in the existing room SQLite store. Old records remain untouched.

Sled records contain the course revision and anonymous server-accepted input paths, including both paths when a historical two-rider collision affected the result. The client never posts a score. Shared records omit participant identities. Links are limited to eight per owner and 512 per room, expire after seven days, and reuse the current best's existing link.

Wardrobe unlocks come from server evidence. Equipment writes validate the slot, item and ownership, then apply a durable per-guest rate budget. Public snapshots contain appearances for live guests and public boat owners; private earned inventory is sent only to the guest's own sessions. Client HTTP responses cannot override newer WebSocket/snapshot state. Appearance caches keep offline boat owners and prune departed identities.

## Rendering and interaction boundaries

Photo mode hides and makes the normal HUD inert, cancels on orientation change/backgrounding, accepts authoritative pose correction, and restores controls/camera on close. PNG capture does not enable a permanently preserved WebGL drawing buffer. Temporary image URLs are revoked.

Actual mobile input testing also found that a charge-release compatibility click could activate the newly visible skipping spin button. The hold binding now suppresses that same gesture’s retargeted click, accepts the next intentional pointer gesture, and preserves keyboard/assistive activation.

The hat is fitted to the actual animated head bone. Footprints use a bounded 96-instance pool and respect reduced motion. Accessories detach before model disposal. A single ghost board is reused and the recorded avatar is disposed at the end of each ride.

## Verification

Meaningful regressions cover earned-item authority, equipment ownership/rate limits, public/private synchronization, persistence/recovery, delayed HTTP state, actual model fitting and cleanup, server-derived replay validation, challenge expiry, equal challenge starts/timing, ghost label separation/fading, and solo result access.

The browser photo check is `node scripts/verify-sea-photo-booth.mjs` against a local preview. It checks five viewport sizes, real GLTF/WebGL capture, the full three-second shutter, cancellation, download, HUD restoration, touch targets and teardown. Integrated browser checks additionally exercise actual menu entry and the guest server in mobile portrait, landscape and desktop layouts. These are browser emulations, not physical-device temperature/battery measurements.

Final local verification on the integrated source:

- Release test step: 1,986/1,986 tests passed; TypeScript passed.
- `SITE_URL=https://osey.app SITE_INDEXING=public-guides npm run build:static`: passed, 3,537 public export files verified. An abandoned lock from an interrupted local build was removed only after confirming its owner PID no longer existed; the static step then passed.
- All 13 changed public assets match the verified `out/` bytes.
- `SEA_TEST_BASE_URL=http://127.0.0.1:3043 node scripts/verify-sea-runtime.mjs`: 26/26 real HTTP/WebSocket checks passed.
- Actual browser flows passed for portrait photos, same-place invitation, earned boat/trail equipment, touch hold then a separate spin tap, joystick/keyboard trails, equipment restoration and fine-pointer PC menus. Photo preview/status/fallback controls fit 390×844 and 360×650; photo capture was also checked at mobile landscape and desktop sizes.
- A real server-completed record was shared while its owner was offline. Mobile landscape entry, exact initial conditions, separate ghost labels, visible recorded body after deliberate steering, authoritative finish comparison and landscape equipment controls passed without page or GLSL errors.

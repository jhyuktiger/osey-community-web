# Sled inbox mobile QA and landscape spacing

## Scope

Verify two isolated mobile guests through share, offline completion, owner return, private result, counter-challenge, and reverse delivery. Preserve existing guest identity and result semantics.

The live 844×390 result sheet placed the first counter button partly below its scrollport on initial open. Reduce only inbox margins and card padding in landscape viewports up to 500px high. Preserve text sizes, 44px actions, sheet scrolling, and the portrait layout. No server or interaction behavior changes are needed.

## Evidence

- Production UI: owner disconnected before friend completion; result appeared on return; counter result returned to the friend. Explicit acknowledgement persisted across reload. The automated suite reported no page or shader errors.
- Red: the new first-counter scrollport assertion failed against the original exported CSS.
- Green: the complete real HTTP/WebSocket browser flow passed after the CSS change.
- Responsive sizes: 844×390, 812×375, 667×375, 568×320, 390×844, 360×740, and 320×568. Each action remains reachable, at least 44px high, and unobstructed at its center. The first counter fits initially at the three landscape sizes at least 375px high; shorter screens retain scrolling.
- Delaying counter preparation and rotating preserves exactly one counter request and starts the accepted run. Closing or backgrounding a pending counter still prevents unexpected travel.
- A live private receipt updates an open inbox without an extra GET, lost focus, or disabled actions. Fine-pointer PC and keyboard return also pass.
- Release build: 2,039 tests passed, TypeScript and static export passed, 3,553 public files verified. Exported inbox CSS matches the source exactly.
- Independent review approved the CSS and browser regression changes without material concerns.

## Reproduction

Build with `npm run build:release`, then run a local Worker with:

```sh
node node_modules/wrangler/bin/wrangler.js dev --ip 127.0.0.1 --port 3043 --local --infer-origin-from-routes=false --persist-to /private/tmp/osey-inbox-mobile-qa
```

Run `node scripts/verify-sea-sled-inbox.mjs` in a second terminal. The active browser suite is loopback-only and uses disposable local guests. The explicit origin option avoids forwarding the production route hostname into local origin checks.

After the authorized push, verify the deployment check and compare the public inbox stylesheet with the verified export.

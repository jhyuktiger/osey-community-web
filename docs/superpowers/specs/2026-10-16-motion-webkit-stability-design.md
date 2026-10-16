# Academy motion and WebKit stability

User request: fix remaining motion and WebKit verification failures, preserve the existing design and approved OSEY images, and recheck mobile.

- Continue `feat/odyssey-osey-community-mvp` from clean `83d6e09`; keep free Cloudflare hosting and the Mac services disabled.
- Preserve CSS appearance, 200ms title/number motion, native links, learning keys, source data, photo bytes and reduced-motion/no-JS fallbacks.
- A cached shared transition must pair the selected number/title for200ms. Direct/hash/history and sequential reading retain native navigation; cold entry remains usable without requiring a shared pair outside Next's documented contract.
- Fixture replacement must wait for currently active requests and a real 500ms quiet interval. Keep bounded failure, all runtime error guards, product prefetch and CORS unchanged.
- Keep old failures. Add a deterministic red regression before the minimal fix; distinguish route URL changes from the destination DOM being ready.
- Verify local production export, public routes, mobile sizes and both engines. Publish only if product code changes; report any unresolved failure explicitly.

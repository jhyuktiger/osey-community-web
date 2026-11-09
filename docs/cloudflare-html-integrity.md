# Prevent automatic edge HTML injection

Cloudflare Web Analytics was injecting a beacon into the deployed HTML despite browser DNT/GPC. The repository's static output contained no beacon. Native Chrome and WebKit reproduced injection on both home and game pages; an arbitrary missing path also received the script in its 404 HTML. Node's default user agent did not reproduce it, so a Node-only check is insufficient.

The local Wrangler session has no account authentication. This release uses Cloudflare's documented response policy instead of changing account settings: `Cache-Control: public, max-age=0, must-revalidate, no-transform` in the public asset headers. It retains Static Assets' normal freshness policy while preventing edge payload rewriting. The global rule covers unknown 404 paths as well as all seven language trees.

`/_next/static/*` explicitly removes the inherited cache header before restoring the sole existing `public, max-age=31536000, immutable` value. Matching Cloudflare rules accumulate; adding a second max-age without removal would create a conflicting policy. The local verification model implements the same per-rule remove-before-add semantics as the installed asset runtime. Existing indexing/security/MIME rules remain independent and the release stays within100 rules.

Own anonymous usage/presence collection and GA4 settings are unchanged. API responses are constructed by the Worker with `no-store` and bypass Static Assets headers. The media Worker preserves the upstream policy while retaining MP4 byte ranges, ETags and content lengths. All public still/motion/game/audio assets keep their approved bytes.

The explicit `public` policy applies only to the static export, including static requests carrying Authorization or Range. These files contain no personalized responses. A future authenticated endpoint must continue to return its own private/no-store Worker response rather than placing private content in the public export.

Verification includes header removal, unchanged immutable policy, normal and missing document policy, exact indexing metadata, actual local Worker API cache headers and MP4 Range responses. Public proof must use unmodified native browser responses with DNT/GPC, recording automatic beacon markup/DOM/request attempts separately from allowed and blocked traffic. No real production telemetry POST is needed. The scripts stay in ignored `test-results/cloudflare-injection-2026-11-09/`.

Cloudflare account Web Analytics may remain configured as enabled. This response policy prevents automatic HTML insertion; it is not a claim that the dashboard toggle was changed. Cloudflare's network-level analytics are outside the browser beacon and are unaffected.

Rollback is the previous release commit's asset header file and verification model. No new resource, binding, paid service, app UI or user-storage migration is introduced.

References: [Cloudflare beacon setup and no-transform](https://developers.cloudflare.com/web-analytics/get-started/), [Static Assets header override/removal semantics](https://developers.cloudflare.com/workers/static-assets/headers/).

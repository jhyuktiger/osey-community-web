# Full-site audit copy corrections — 2026-10-31

Baseline: `39c12c3e0677a01a0c80a84dde3fd5da6dce3ca8`.

## Approved corrections

- VIP allocation guide: distinguish V5's unspecified time unit from the supplied October 2026 headquarters Q&A, Chapter 5 Question 10, PDF page 10, which describes a daily coefficient of about 1.007. Preserve the 6,000 ODS reference, unresolved detailed/current rules, and the restriction against inferring personal payouts or a rate of return. Add page 10 to the existing headquarters PDF map; retain V5 page 37 separately. Source attribution and the VIP guide's revision date now reflect this comparison on October 31, 2026.
- About headline: clarify technology, people and services as three parallel items.
- Project overview section 4: narrow the Token Hub heading to the scope actually discussed. Its unresolved V5 versus headquarters interpretation remains unchanged.
- Apply the same four source-string replacements to all six foreign dictionaries. Preserve section ordinals, guide identity, approved imagery, styling, search, learning and video state. Update the existing source-scope test's heading lookup.

## Verification

- `npm run build:release`: content checks, 549 unit tests, typecheck, six locales with 1897 used source strings each, approved media/portrait hashes and 2373 static files passed. No new dependencies or hosting services.
- Native Chrome and WebKit: 84 screen checks (three routes, seven languages, 320px light and 1440px dark). Exact translated copy, section-4/TOC navigation, headquarters PDF page-10 link and bytes, VIP revision date and independent saved/learning/video/resume states passed. No runtime/HTTP errors, page/body overflow or clipped changed paragraphs.
- The initial 28 VIP checks assumed a PDF MIME header from the local fixture server, which actually returned application/octet-stream. A bounded follow-up verified status and actual %PDF bytes instead; all 28 passed. This required no product change. Authoritative merged result: ignored `test-results/audit-copy-fixes-2026-10-31/browser/adjudication.json`.
- Representative screenshots visually checked: Korean About desktop dark, Korean VIP narrow mobile light and Spanish Token Hub mobile. Standard hash-target focus outline and normal line wrapping remain. All owned test contexts and servers closed.
- Browser-engine checks do not constitute physical-device or native-speaker testing. External human-proofreader MCP and Claude Code review remain paused at the user's request.

Deployment completion and public checks are recorded separately in ignored `test-results/audit-copy-fixes-2026-10-31/` after publication.

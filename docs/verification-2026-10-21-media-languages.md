# Media original-language labels — 2026-10-21

## Scope and evidence

Requested change: identify each published video's/PDF's actual language before opening it, retaining the existing design, approved OSEY portrait, search, and learning behavior in all six site editions.

| Original | Verified language | Evidence |
| --- | --- | --- |
| EP.01, YouTube `lgdE_U85d4I` | Korean | Inspected the published watch page's actual player response: `ko` automatic speech-caption track, default audio associated with that track; inspected Korean text burned into the frame at 15 seconds. The page title alone was not used as language evidence. |
| `public/sources/odyssey-v5.pdf` | Korean, with some English | Text extracted from all 55 pages; all contain Korean. Visual samples include pages 3, 4, 17, 39, and 53. English is chiefly subtitles/taglines, with short English descriptions on page 17. No independent English edition was found. |
| `public/sources/account-guide.pdf` | Korean | Raster PDF: text extraction is empty. Rendered all 13 pages, inspected the contact sheet and full-size samples. Korean instructions and Korean service screenshots; English brands/technical terms do not constitute an English edition. |

PDF SHA256 values remain `066279b84102c8a54f03a60a18e3de86bd64a2cb8725f65a6a7c205847c9a7a2` and `d3343e65d364aeecb6a040961d888dfcfa5f9cebca9131af3f46fdc3a1c5f5c3`. Inspection used existing Poppler and Pillow; no dependencies installed, originals edited, or remote media downloaded.

Local inspection records: `test-results/source-languages/evidence/{pdf-languages,video-language}.json`. PDF rendering/extraction intermediates remain under `/private/tmp/osey-source-language/`.

## Implementation

- Store actual language in lesson/resource metadata, independently of the page locale. Only the published EP.01 gets a video-language value; the seven pending videos receive none.
- Shared `MediaLanguageLabel` translates the label into the page edition while preserving the original-language code. Example: Korean `원문: 한국어 · 일부 영어`; English `Original: Korean · some English`.
- Display the published video language in the home Academy card, Academy list, and above the immediate player. Connect it to the controls' accessible descriptions.
- Replace the generic non-Korean media paragraph with item-specific PDF metadata in the resource list and enlarged preview. PDF cover, original action, and preview opener reference the appropriate description.
- `SourcePdfLink` uses the same verified PDF record for direct links in the start/about pages, guide articles, and shared source notes. Preserve original paths and page fragments, external-tab behavior, and safety attributes.
- Retain immediate nocookie embedding, portrait ratio, summary shortcut, approved portrait bytes, search logic, and learning/bookmark storage. No subtitle, dubbing, translated-PDF, account, transaction, or API availability is claimed.

Installed Next 16.4 static-export and Server/Client documentation was read before implementation. Independent source and fixture reviews found no blocking issue; all five foreign AST outputs preserve source-language codes while rewriting the label's page locale.

## Verification

- `npm run build:release`: passed; 155/155 unit tests, TypeScript, five dictionaries covering 1184 strings, approved portrait checks, static export (1557 public files, no server script).
- Final `npm run typecheck`, `node scripts/verify-locales.mjs`, and `git diff --check`: passed.
- `verify-media-languages.mjs`: **25/25 Chrome and 25/25 WebKit**. Six editions × 320/390/1440; unopened media labels/descriptions, actual source mapping, pending lessons, immediate iframe and no autoplay, portrait ratio, real decoded resource images, keyboard preview/return, original links, no-JS KO/ES, and overflow. Direct-PDF routes additionally sampled KO/ES at 390/1440.
- `verify-summary-entry.mjs`: **21/21 Chrome**, including every edition, no-JS, normal/reduced motion and dark mode.
- `verify-resource-lightbox.mjs`: **8/8 Chrome**, including light/dark desktop/mobile, keyboard/focus isolation, image failure fallback, no-JS original links, and accessibility.
- `verify-discovery-ep01.mjs`: **6/6 Chrome**; search field, published/pending states, immediate player, no-JS fallback, short landscape, PC/mobile light/dark and local-control accessibility.
- `verify-reading-progress.mjs`: **4/4 WebKit**, including delayed external events, clears, invalid records and blocked storage.
- Additional axe checks on home, EP.01 and Support: **12/12**, KO/ES, mobile/PC and light/dark; zero confirmed violations. Third-party player excluded from this local accessibility scope.

Final evidence: `test-results/source-languages/{chromium,webkit}/media-final/results.json`, plus `chromium/{summary,lightbox,discovery,accessibility}/`. Screenshots are local ignored verification artifacts.

The first new Chrome fixture asserted scroll restoration before the native dialog's queued close event/React cleanup. The fixture now awaits both exact opener focus and released body scrolling within the existing five-second deadline. Initial reports remain separate; both full final matrices pass. Screenshot capture also waits for lazy images to load/decode.

The initial WebKit reading suite passed three cases then timed out waiting for real YouTube requests to become idle. Its fixture now isolates only embed transport, matching other existing local-state suites; all four cases pass. The production player is unchanged. Browser transport fixtures make no live playback/audio/subtitle availability claim.

## Deployment

Use the existing authorized `feat/odyssey-osey-community-mvp` branch and Git-triggered free Cloudflare static deployment. No credentials, billing, infrastructure, or permissions changed. Public post-deployment reports/screenshots are recorded under `test-results/source-languages/live/`.

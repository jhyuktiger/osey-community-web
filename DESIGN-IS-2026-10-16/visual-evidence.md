# Visual evidence — 2026-10-16

Scope: public `/share/osey`, `/academy`, `/guides/node-basics` at `https://designer-crown-experimental-which.trycloudflare.com`; Chromium 155.0.8059.80; isolated Playwright contexts through `scripts/browser-engine.mjs`; 390×844 and 1440×900; light and dark. No app source changed, no server restarted, no user browser used. This is evidence, not a scorecard.

## Sources consulted

All paths below are relative to `/Users/jktiger/Desktop/오디세이/웹사이트 프로젝트/`.

- `src/app/globals.css:1–4,7–10` — tokens, global focus styles, desktop and mobile layout/type.
- `src/app/layout.tsx:15–16` — Korean language, skip link, saved theme initialization.
- `src/app/academy/page.tsx:8–9` — hero order, AcademyResume, brand visual, curriculum.
- `src/components/academy-library.tsx:55–69` — curriculum, search, filters, rows, empty state.
- `src/components/mobile-readability.css:2–23` — mobile metadata/font corrections already present.
- `src/components/global-search.tsx:80–124` — existing unified search and empty state.
- `src/components/share-button.tsx:7–13` and `src/components/use-copy-feedback.ts:6–10` — copy pending/error/success.
- `src/components/guide-reading.css:1–40` — content width, static TOC, text, focus targets, motion.
- `src/app/guides/[id]/page.tsx:28–40` — TOC anchors and focusable sections.
- `src/components/library.css:75–85,210–211` — guide heading/breadcrumb spacing.
- `visual-metrics.json` — all 12 route/viewport/theme snapshots, computed values and element document coordinates.
- `visual-states.json` — additional controlled state observations.

## Concrete measurements

Representative component spacing observed in computed styles, px: `[4,5,12,14,15,16,17,18,20,22,23,24,25,26,27,28,29,30,32,35,36,42,43,44,48,58,62,67,74,82]`. This is the observed core spacing set, not a claim that the stylesheet has a formal token scale. Raw full-page computed margins include fractional/grid/auto-resolved values and are retained in JSON.

Union of computed text sizes on the three complete rendered documents, across both viewports: `[9,10,11,12,12.16,12.8,13,13.44,14,14.4,15,15.2,16,16.8,17,18,19,20,20.8,21,21.6,22,24,25,26,26.4,27,28,30,32,37,38,43,56,57.6,75]` px. These include small metadata/chrome and inherited styles, not 36 body-text tokens.

Color count method: unique resolved nontransparent computed CSS `color`, `backgroundColor` and four border colors on elements with nonzero layout rectangles. This measures applied/referenced CSS colors, including inherited and border references; it is **not** screenshot pixel counting and excludes colors inside raster images. Across all 12 snapshots: **23 unique CSS colors**. Per route (390 light / dark; 1440 light / dark): home **12/15;13/16**; Academy **12/15;13/16**; guide **11/12;12/13**. Core named palette is 8 colors per theme (`globals.css:1–2`); extra chrome/brand colors explain higher resolved counts.

Lowest measured solid-CSS-background text contrast: **5.12:1**, light home `p.eyebrow` “YOUR GUIDE, OSEY”, foreground `#1755e8`, background `#efede5`; 16px at 390 width (document y2493) and 15px at 1440 (y1685). Screenshot first-fold files do not contain this lower section; `visual-metrics.json` preserves selector/text/y and color values. Lowest dark home/Academy measured value **5.94:1** on CTA `#fffefa` over `#1755e8`. Guide minimum **5.30:1 light / 6.47:1 dark** on “V5 발표자료 원문”. Ratios use WCAG relative luminance and composited ancestor CSS backgrounds; disabled controls and SVG text excluded. Raster-image overlays, placeholders, anti-aliasing, focus/hover states and translucent foreground opacity were not pixel-audited. Do not present these measurements as a comprehensive contrast certification.

| Observation | 390×844 | 1440×900 |
|---|---:|---:|
| Home H1 font / line height | 43 / 53.75px | 75 / 92.25px |
| Home lead font / line height | 17 / 32.3px | 18 / 34.2px |
| Home CTA group y / height | 399 / 52px | 543 / 53px |
| Home search y / height | 477 / 56px | 631 / 56px |
| Home Academy feature card y / height | 643 / 429px | 190 / 576px |
| Academy H1 font / line height | 37 / 46.99px | 57.6 / 73.152px |
| Academy brand visual y / height | 555 / 202px | 185 / 445px |
| Academy curriculum y | 814px | 716px |
| Academy filters/search group y | 1046px | 898px |
| Academy first lesson y | 1230px | 1027px |
| Guide content width | 354px | 768px |
| Guide H1 font / line height | 32 / 41.6px | 56 / 72.8px |
| Guide body font / line height | 17 / 33.15px | 17 / 33.15px |
| Guide TOC y / height | 583 / 244px | 594 / 208px |
| Guide first section y | 859px | 846px |

No horizontal document overflow in any of these 12 snapshots. Container side margin is 18px at 390 and 100px at 1440.

Mobile input font source: `globals.css:9` sets `.home-search input{font-size:14px;min-height:44px}`; this is below iOS Safari's customary 16px input threshold, but real iPhone focus/zoom behavior was **not tested**. Font stack source is `globals.css:1` (`Avenir Next`, `Apple SD Gothic Neo`, `Noto Sans KR`, `Malgun Gothic`, sans-serif); the actual glyph-level resolved font was not identified.

## States checklist

| State | Present/missing | Evidence |
|---|---|---|
| Empty | Present, observed | Academy search `zzzznomatches` exposes “일치하는 학습 내용이 없어요.” and reset; `academy-library.tsx:68`; screenshot `screenshots/academy-empty-390.png` lower-page empty-state region. |
| Loading | Present, observed with controlled clipboard mock | Guide share shows “복사 중…” and status “페이지 주소를 복사하고 있어요.”; disabled true; `share-button.tsx:12–13`; `screenshots/guide-copy-loading-390.png`, metadata region. |
| Error | Present, observed with controlled rejection | “주소를 선택해 복사해 주세요.” and readonly URL fallback; `share-button.tsx:12–13`; `screenshots/guide-copy-error-390.png`, metadata region. |
| Success | Present, observed with controlled resolution | “복사 완료” / “이 페이지 주소를 복사했습니다.”; `share-button.tsx:11–13`; `screenshots/guide-copy-success-390.png`, metadata region. |
| Focus | Present in source and anchor behavior observed | `globals.css:3` focus-visible control outline; `guide-reading.css:28` section outlines; Enter on TOC focuses target section at viewport y130 while sticky header ends y74, screenshot `screenshots/guide-anchor-390.png`, y74–180. Programmatic button focus after pointer input did not trigger `:focus-visible`; do not label that as missing keyboard focus. |
| Disabled | Present, observed | Academy “YouTube 채널 · 공개 준비 중” disabled at opacity .8; source `ui.tsx:25`, `academy/page.tsx:9`; transient share disabled also observed above. |

Copy tests changed only mock navigator.clipboard in a fresh browser context; real system clipboard was untouched. No generic network loading/error screen is demonstrated by this evidence; listed loading/error states are specific to the existing share action.

## Per-principle facts and practical polish boundaries

- **Useful / understandable (#2/#4):** Academy first row is y1230 on mobile, after a 685px hero and 202px brand image. The first screen **already has** “첫 번째 이야기 읽기” and “학습 목록 보기”. Candidate polish is compacting/reordering the existing visual and curriculum access to expose lesson choice earlier. Do not propose adding an already-existing curriculum shortcut. Screenshot `screenshots/academy-390-light.png`: CTA y388–440, shortcut y450–480, image y555–757, curriculum eyebrow y814 onward.
- **Aesthetic / unobtrusive (#3/#5):** Home first-screen hierarchy is H1 → explanation → CTA → search → Academy card. Search is fully visible (y477–533), but the card begins y643 and the first screen ends within the image; card title and reading cue are below y844. Screenshots `screenshots/share-osey-390-light.png` and dark equivalent: image region y643–844. A compact mobile feature treatment could reveal its content promise sooner while preserving current CTA/search order.
- **Thorough (#8):** All six requested states have at least one implementation in scope; source and controlled observed results above. Mobile guide TOC is static (`position:static;top:auto`), not sticky; Enter does focus its anchor target, positioned below the sticky header (target y130, header bottom74). `guide-reading.css:2–15`, `guides/[id]/page.tsx:32–37`. A persistent/active section indicator would be a new refinement, not a repair of absent TOC navigation; this short 4-minute guide does not by itself prove it is necessary.
- **Long-lasting / aesthetic (#7/#3):** Reading paragraphs already use 17px/33.15px and a 768px desktop measure. The 9–13px sizes are predominantly chrome/metadata. Avoid a wholesale typography rewrite; evaluate specific metadata/input issues separately.
- **As little design as possible (#10):** The mobile Academy first screen spends 202px on brand visual before the library begins; desktop visual uses a parallel hero column. This is a measured density tradeoff, not evidence that branding must be removed.
- **Environmental (#9):** Both light and dark themes render; screenshots confirm actual visual inversion. No performance/energy claim made here.

## Known gaps

No real iPhone/iOS Safari, touch keyboard/zoom, device dynamic type, VoiceOver, browser-specific font resolution, raster-image text contrast, general network-failure path, hover/visited colors or complete keyboard focus sweep. Chromium screenshots emulate viewport dimensions and are not actual-device evidence. No design scores or new-feature recommendations are included.

# Sea Apple material refinement

The user accepted applying the linked Apple Design skill to Moonlight Starsand. This is an existing plain HTML/CSS/Three.js web experience inside the Next.js static export. Keep its OSEY blue, font, scene, navigation, copy, geometry and guest behavior. Translate HIG accessibility/material principles; do not copy native app navigation.

## Findings and direction

| Priority | Surface | Evidence / rule | Change |
|---|---|---|---|
| High | Small blue text on light floating surfaces | Browser computed blue `#1755e8` over 70% light material; black/white compositing bounds 2.67–5.71:1. HIG accessibility / Vision; Refactoring UI §5.6 | Keep brand blue; strengthen light and reading materials enough to pass 4.5:1 over either extreme. |
| High | Photo, joystick, sky controls | Component alpha fills bypass shared reduced-transparency tokens. HIG liquid-glass / Review checklist; color / Best practices | Opaque/no-blur overrides for reduced transparency and increased contrast, including active joystick. Preserve selected states. |
| Medium | Desktop mining card, sled waiting actions | Nested filtered surfaces in actual component hierarchy. HIG materials / Liquid Glass; Refactoring UI §6.4 | Frost only the outer container; use existing solid content/button materials inside. |

Actual entrance, desktop scene and portrait scene were inspected. Layout audit found no additional blocker; preserve existing responsive placement, 44px targets, scrolling sheet body and focus lifecycle. No new product copy or dependencies.

## Acceptance

- Computed style contrast test on shipped styles, using black/white underlays, not a whole-site WCAG claim.
- Reduced transparency and increased contrast make the identified independent controls opaque, without blur.
- Nested mining/sled content no longer adds blur; standalone sled controls still frost.
- Real local entrance, character, invite/menu interaction and portrait/landscape screenshots; existing touch layout checks.
- Required release checks, independent diff review, authorized deployment and changed-resource public verification.
- Browser emulation does not establish physical iPhone performance or heat.

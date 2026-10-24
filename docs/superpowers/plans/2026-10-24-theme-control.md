# Theme Control Repair Plan

Goal: replace the transparent native theme select responsible for the user's mismatched macOS popup with a site-styled desktop menu and mobile in-menu choices. Preserve system/light/dark preference behavior, six locales, approved images and all navigation/search/learning.

Root cause: header.module.css positions a transparent select over an icon; the OS popup remains native and may inherit unreadable/foreign styling. User screenshot confirms this. A page screenshot cannot validate the native OS popup; validate the replacement's actual DOM instead.

Scope: new ThemePicker client component/module CSS; Header integration with existing createThemePreference API; focused browser regression and affected existing theme tests only. No dependencies, branding/photo/PDF/content/analytics/hosting changes. User's request authorizes repair and existing osey.app deployment.

- [x] Capture focused baseline failure: actual desktop theme button/menu semantics absent in current implementation. Verify native-select source cause.
- [x] Add desktop button with current mode icon and custom menu of3checked options. Keyboard arrows/Home/End, Enter/Space selection, Escape/Tab/outside dismissal, correct focus return and44px targets. No OS select overlay or scroll locking/layout movement.
- [x] Add mobile in-menu three choices using existing labels/icons/tokens. Preserve parent mobile-menu close/theme controls, active state and cross-breakpoint focus; close desktop popup on route/media/language/search/menu transitions without stealing outside focus.
- [x] Keep preference resolver/storage key/system changes/manual overrides/storage-denied behavior unchanged. Localize existing labels through current static compiler; preserve no-JS truthful disabled controls.
- [x] Independent review and Chrome/WebKit KO1440/390/320 + selected EN/ES/ID, light/dark, keyboard/outside/resizing/storage/system/reload checks; original logo/photo/search/reading smoke. DNT/GPC and blocked metrics/mutations/media, active fixtures loopback only.
- [ ] Full tests/typecheck/six-locale release build; exact-SHA Cloudflare deployment plus passive public validation. Preserve unrelated files; stop own preview/browsers.

Rulings: continue the existing authorized feature/deployment branch in place; tracked tree clean and prior audits untouched. Root implements component/Header; independent QA owns focused theme verification and updates obsolete select-only test expectations; reviewer read-only. No new worktree or permission stop needed. Desktop popup and mobile choices preserve existing placement rather than redesigning header. Native radio/button semantics and current color tokens take precedence over generic design-system recommendations.

Implementation notes: native select overlay removed; desktop menu uses menuitemradio buttons and mobile uses one labeled radio group. Review corrected both forward/reverse Tab handling and direct mobile-to-desktop focus handoff. Existing theme preference resolver and static translation labels remain unchanged.

Validation: 322 unit tests and TypeScript pass; production static build emits all six locales and verifies1614public assets. Browser receipts/screenshots and exact deployment receipt are kept in ignored test-results/theme-control/ (active fixtures restricted to loopback, public acceptance read-only with DNT/GPC). No physical-device or third-party video playback claim.

# Footer notice consolidation and usage tutorial discovery

## Scope

The footer's standalone analytics settings link and compact anonymous/GA4 summary are consolidated into the existing native site-use disclosure. The existing full analytics notice and settings destination remain available when expanded; legal/rights copy and analytics collection/preferences are unchanged. The duplicate compact summary is removed from this surface.

The existing home overview cards now offer a visible all-tutorials link, the mobile menu and footer have a site-tutorials shortcut, and the library explains that its seven topics use the selected language. The desktop primary menu is unchanged. Existing overview playback and the separate Academy lecture series are retained. The 49 native site-usage video registrations, source assets, approved photographs, search and learning implementations are unchanged.

A small shared client link reuses the existing siteHelpDestinationHref rule. On Support, it uses a fragment so FAQ queries remain intact; elsewhere it retains the localized Support destination. The first native check of the authored full-URL menu shortcut cleared faq_q and left focus on the body. The corrected shared shortcut retained faq_q=node, closed the menu and focused site-help-videos. SupportHashFocus itself was not changed.

## Verification

- Fresh release build: 630/630 tests, type/content checks, static export and approved image/media hashes passed; 3,269 public files.
- Native Chrome/WebKit on the local Worker: 28/28 cases, seven languages at 320/1440px, light/dark, zero unexpected runtime/HTTP/request diagnostics and zero remaining contexts.
- Checks cover home/footer/mobile shortcuts, repeated same-hash menu selection, FAQ query preservation, heading focus/visibility, no horizontal overflow, disclosure closed/open visibility, 44px settings access, real localized analytics settings page, unchanged disabled GA4 preference and independent learning/bookmark state, and native localized tutorial playback.
- Independent read-only source review found no actionable issues, including the added shared query-preserving link.
- Production commit/version/traffic and post-rollout acceptance/screenshots are recorded in the private completion receipt.

## Limits and preservation

Browser contexts use DNT/GPC and a disabled preference, block APIs/external destinations/writes and do not change actual analytics preferences. Browser viewports are not physical-device testing. No wording MCP or Claude Code independent review was performed. Six dictionaries gain one short tutorial-library sentence while prior keys/values remain intact.

An initial private navigation fixture waited for a detached video's cancelled request in document-idle bookkeeping; its receipts remain, and playback was moved after navigation checks without changing product code. Final native checks are separate from that initial fixture result.

Private evidence: test-results/footer-tutorial-discovery-2026-11-02/.

# Mobile menu simplification

The user asked to reduce the visible controls in the attached expanded mobile menu. Keep the existing design, all destination URLs, desktop Project dropdown, seven languages, images/motion and search/learning/game state.

- Show six primary choices in one column: Project disclosure, Academy, Bitcoin, Guides, Game, Support.
- Keep the five Project destinations in a native details element, initially closed. Its summary shows the active child name when applicable; the actual child link keeps aria-current.
- Put the existing Home, site-use library, DEMO and theme picker under a separate initially closed Site guidance/settings disclosure. The header logo remains an always-visible Home link.
- Native summary keyboard interaction stays available. Escape inside an expanded group closes that group and restores summary focus; the next Escape closes the menu. Inquiry dialogs retain first ownership. Preserve existing onNavigate guards and breakpoint focus handling.
- Use existing tokens/dividers and 44px+ targets. Test seven locales, short screens, light/dark, focus, guarded navigation and unchanged records using native Chromium/WebKit. No human-proofreader MCP or Claude Code review.

Implementation is a scoped navigation change; no new routes, dependencies or data storage.

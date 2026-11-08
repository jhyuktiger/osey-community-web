# Game title and revisit progress

User approved implementation and publication of steps 4–5. Preserve the existing site design, portraits/motion, search/learning state and all return/exit integration. MCP wording review and Claude Code review remain paused.

## Scope

- Separate internal “Game start” from the shell’s “Website home” in all seven languages; keep each destination and active-round guard unchanged.
- Show the next real port and collected postcard count on the game title screen when completed progress exists. Eight completed ports show completion and 8/8, never a ninth destination. Do not imply current-round autosave.
- Keep existing browser-local progress keys and star records, safely bound malformed progress without overwriting storage, and retain graceful storage-denied behavior.
- Selectively integrate the supplied package3 start backgrounds and failure portrait. Its generic installation handoff does not replace the established shell, srcdoc bridge, mobile how-to footer or exit protections.

## Verification and release

1. Meaningful progress-state tests, related game/return tests and the normal release gate.
2. Native Chrome/WebKit PC/mobile checks: first/repeat visit, partial/complete/malformed/blocked records, language change, title return after clear, narrow and landscape layouts. Check game/site-home labels and original navigation safeguards.
3. Record source provenance and distribution hashes in the private manifest. Preserve all 22 audio files byte for byte and approved site portraits/loop.
4. Publish through the existing Git deployment and check the actual public files and user flow before claiming completion.

No dependency, paid service, analytics change, new storage format or financial-content change is needed.

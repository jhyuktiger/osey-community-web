# Dubai summit language links

**Goal:** Attach the five user-supplied Notion event recaps to existing OSEY pages, using the site's selected language.

**Scope:** Add one small row to Home's existing New content panel and an About section at `#dubai-summit` with a topic shortcut. Keep existing images, motion, navigation, saved learning/game state and search return behavior.

**Language routing:** Korean, English, simplified Chinese, Japanese and Vietnamese use their exact supplied links. Spanish and Indonesian use the English source with an explicit source-language label. Do not embed Notion or copy its articles.

**Evidence limit:** The links and event title are supplied by the user. Web retrieval failed and native Notion access returned a security/HTTP429 screen, so event date, attendance, photos and claims in the page body are not independently verified or added.

**Architecture:** Shared URL/copy metadata feeds a compact Home link and a server-rendered About section. Add aliases and visible recap text to the existing `page-about` search entry; keep its ID, route, default order and return contract unchanged. Reuse project tokens and safe external link patterns. No new dependencies or data collection.

## Implementation and checks

- Add exact URL/source-language mapping and seven-language copy, with bounded mapping tests.
- Add the compact row, About section and topic shortcut; enrich only the existing project search entry.
- Observe search discovery fail before integration, then pass with the new aliases.
- Verify exact outgoing URLs, fallback-language visibility, new-tab safety, keyboard/topic focus, long translations, both themes and 320px/desktop layouts in native Chrome/WebKit.
- Run the required release tests, type/content/locale checks and static build. Preserve the three pre-existing unrelated script diffs.
- Publish through the existing Git/Cloudflare deployment, then verify the live site without retrying Notion security challenges.
- Keep MCP proofreading and Claude Code review disabled under the user's standing instruction.

const resourceHosts = new Set(['www.botchain.ai', 'botchain.ai', 'dev-docs.botchain.ai', 'apps.apple.com', 'carypact.notion.site', 't.me', 'www.odyssey.site', 'www.youtube.com']);

export function safeExternalUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !resourceHosts.has(url.hostname) || url.search) return null;
    // Public read-only pages only. No invitation parameters or service transactions.
    if (url.hostname === 't.me' && url.pathname !== '/s/CaryPactGlobal') return null;
    if (url.hostname === 'apps.apple.com' && !url.pathname.endsWith('/bo-wallet/id6760277225')) return null;
    if (url.hostname === 'www.odyssey.site' && (url.pathname !== '/' || url.hash)) return null;
    if (url.hostname === 'www.youtube.com' && (url.pathname !== '/@Osey-j7t' || url.hash)) return null;
    return url.href;
  } catch { return null; }
}

export function youtubeVideoId(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : ['youtube.com', 'www.youtube.com'].includes(url.hostname)
      ? url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{11})\/?$/)?.[1]
      : null;
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

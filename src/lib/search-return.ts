import guides from '../data/guides.json' with { type: 'json' };

const guideIds = new Set(guides.map(guide => guide.id));
const searchPath = '/search';
const localePrefix = searchPath.slice(0, -7);
const POSITION_KEY = 'oseySearchSelectionV1';
type Candidate = { id: string; href: string };
export type SearchPosition = Candidate & { target: string; scrollY: number; offset: number };
type SearchRestore = SearchPosition | (Candidate & { target: string }) | { target: string; id: null };
let lastSelection: SearchPosition | null = null;
let pending: SearchPosition | { target: string; id: string; href: string } | null = null;
let listening = false;
let restoreVersion = 0;
const restoreListeners = new Set<() => void>();
export function subscribeSearchRestore(notify: () => void) {
  restoreListeners.add(notify);
  return () => { restoreListeners.delete(notify); };
}
export const searchRestoreSnapshot = () => restoreVersion;
export const searchRestoreServerSnapshot = () => 0;
function notifyRestore() {
  restoreVersion++;
  for (const notify of restoreListeners) notify();
}

function exactURL(value: string) {
  if (value.length > 4096 || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001f\u007f-\u009f]/u.test(value) || /%(?![\da-f]{2})/iu.test(value)) return null;
  try {
    const url = new URL(value, 'https://osey.app');
    return url.origin === 'https://osey.app' && value.split(/[?#]/u, 1)[0] === url.pathname ? url : null;
  } catch { return null; }
}
function literalEntries(search: string) {
  const entries = search.replace(/^\?/, '').split('&').filter(Boolean);
  try {
    return entries.map(entry => {
      const split = entry.indexOf('=');
      if (split < 0) throw new Error('Missing value');
      const name = entry.slice(0, split), value = decodeURIComponent(entry.slice(split + 1).replace(/\+/gu, ' '));
      if (!/^[a-z_]+$/u.test(name) || !value.isWellFormed() || /[\u0000-\u001f\u007f-\u009f]/u.test(value)) throw new Error('Invalid parameter');
      return [name, value] as const;
    });
  } catch { return null; }
}

/** Search has its own narrow contract; the library validator stays unchanged. */
export function getSearchReturnTarget(value: string | null): string | null {
  if (typeof value !== 'string') return null;
  const url = exactURL(value);
  if (!url || url.pathname !== searchPath || url.hash) return null;
  const entries = literalEntries(url.search);
  if (!entries || entries.some(([key]) => key !== 'q' && key !== 'shown') || new Set(entries.map(([key]) => key)).size !== entries.length) return null;
  const params = new URLSearchParams(entries as [string, string][]);
  const query = params.get('q'), shown = params.get('shown');
  if (query !== null && query.length > 160 || shown !== null && (!/^[1-9]\d{0,4}$/u.test(shown) || Number(shown) < 24 || Number(shown) % 24 !== 0)) return null;
  const canonical = new URLSearchParams();
  if (query !== null) canonical.set('q', query);
  if (shown !== null) canonical.set('shown', shown);
  return `${searchPath}${canonical.size ? `?${canonical}` : ''}`;
}

/** Only the full-page search's published guide destination carries this origin. */
export function searchResultHref(href: string, target: string | null): string {
  const from = getSearchReturnTarget(target);
  if (!from) return href;
  const id = href.match(/^\/guides\/([a-z0-9-]+)$/u)?.[1];
  return id && guideIds.has(id) ? `${href}?${new URLSearchParams({ from })}` : href;
}

/** Validate raw spelling before URLSearchParams could normalize encoded aliases. */
export function getSearchGuideReturn(guideId: string | undefined, search: string): string | null {
  if (!guideId || !guideIds.has(guideId) || search.length > 4096 || /[\\\u0000-\u001f\u007f-\u009f]/u.test(search) || /%(?![\da-f]{2})/iu.test(search)) return null;
  const entries = literalEntries(search);
  if (!entries || entries.length !== 1 || entries[0][0] !== 'from') return null;
  return getSearchReturnTarget(entries[0][1]);
}
function internalDestination(value: string) {
  const url = exactURL(value);
  return url && url.pathname.startsWith(`${localePrefix}/`) && /^\/(?:about|start|academy|nodes|staking|guides|support|dashboard|search)(?:\/|$)/u.test(url.pathname.slice(localePrefix.length)) ? url : null;
}
function parsePosition(value: unknown): SearchPosition | null {
  if (!value || typeof value !== 'object') return null;
  const { id, href, target, scrollY, offset } = value as Record<string, unknown>;
  if (typeof id !== 'string' || !/^search-page-result-[a-z0-9-]{1,160}$/u.test(id) || typeof href !== 'string' || !internalDestination(href) || typeof target !== 'string' || getSearchReturnTarget(target) !== target || typeof scrollY !== 'number' || !Number.isFinite(scrollY) || scrollY < 0 || scrollY > 100000 || typeof offset !== 'number' || !Number.isFinite(offset) || Math.abs(offset) > 10000) return null;
  return { id, href, target, scrollY, offset };
}
function currentTarget() { return getSearchReturnTarget(`${window.location.pathname}${window.location.search}${window.location.hash}`); }
function listenForBack() {
  if (listening) return;
  listening = true;
  // Install while choosing a result, so the event survives the search unmount.
  window.addEventListener('popstate', event => {
    const saved = parsePosition(event.state?.[POSITION_KEY]);
    pending = saved?.target === currentTarget() ? saved : null;
    notifyRestore();
  });
}

/** onNavigate runs for same-tab navigation, never Ctrl/Meta/middle-click. */
export function rememberSearchPosition(value: SearchPosition) {
  pending = null;
  lastSelection = null;
  const selection = parsePosition(value);
  if (!selection || currentTarget() !== selection.target) return;
  lastSelection = selection;
  listenForBack();
  try { window.history.replaceState({ ...window.history.state, [POSITION_KEY]: selection }, '', window.location.href); }
  catch { /* Navigation still works when browser history writes are blocked. */ }
}

/** A validated explicit return can recover the chosen guide even in a new tab. */
export function requestSearchRestore(guideId: string | undefined, search: string) {
  pending = null;
  const target = getSearchGuideReturn(guideId, search);
  if (!target || window.location.pathname !== `/guides/${guideId}` || window.location.search !== search) return;
  const href = searchResultHref(`/guides/${guideId}`, target);
  pending = lastSelection?.target === target && lastSelection.href === `${window.location.pathname}${window.location.search}${window.location.hash}`
    ? lastSelection : { target, id: `search-page-result-guide-${guideId}`, href };
  notifyRestore();
}

/** Consume only a pending action and recheck its identity against real results. */
export function takeSearchRestore(target: string | null, candidates: readonly Candidate[]): SearchRestore | null {
  const restore = pending;
  pending = null;
  if (!restore) return null;
  // Consume this entry's own marker before deferred focus. A reader may cancel
  // that focus or later revisit this entry through unrelated header navigation.
  if ('scrollY' in restore && currentTarget() === restore.target) {
    try {
      if (JSON.stringify(parsePosition(window.history.state?.[POSITION_KEY])) === JSON.stringify(restore)) {
        const state = { ...window.history.state };
        delete state[POSITION_KEY];
        window.history.replaceState(state, '', window.location.href);
      }
    } catch { /* A blocked history write must not prevent the return itself. */ }
  }
  if (lastSelection && JSON.stringify(lastSelection) === JSON.stringify(restore)) lastSelection = null;
  if (target !== restore.target || currentTarget() !== target) return null;
  const found = candidates.some(candidate => candidate.id === restore.id && candidate.href === restore.href);
  if (found) return restore;
  return 'scrollY' in restore ? null : { target, id: null };
}

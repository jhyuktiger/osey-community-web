import { oseyGameHref, oseyGameLocale } from '../i18n/osey-game.ts';
import { moonlightHref, moonlightPageId } from '../i18n/moonlight-search.ts';
import { addSearchOrigin, exactSearchURL, searchOriginDetail, searchOriginTarget, type SearchDetailReturn } from '../i18n/search-origin.ts';
export type { SearchDetailReturn } from '../i18n/search-origin.ts';
const searchPath = '/search';
const localePrefix = searchPath.slice(0, -7);
const POSITION_KEY = 'oseySearchSelectionV1';
const standaloneDestinations = new Map([
  ['search-page-result-page-game', oseyGameHref(oseyGameLocale(searchPath))],
  [`search-page-result-${moonlightPageId}`, moonlightHref],
]);
type Candidate = { id: string; href: string };
export type SearchPosition = Candidate & { target: string; scrollY: number; offset: number };
type SearchRestore = SearchPosition | (Candidate & { target: string }) | { target: string; id: null };
let lastSelection: SearchPosition | null = null;
let pending: SearchPosition | SearchDetailReturn | null = null;
let listening = false;
let navigationChecked = false;
let restoreVersion = 0;
const restoreListeners = new Set<() => void>();
export function subscribeSearchRestore(notify: () => void) {
  restoreListeners.add(notify);
  if (typeof window !== 'undefined') {
    listenForBack();
    if (!navigationChecked) {
      navigationChecked = true;
      try {
        const navigation = window.performance?.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
        if (navigation?.type === 'back_forward') recoverStandalonePosition();
      } catch { /* Navigation timing is optional; persisted pageshow still works. */ }
    }
  }
  return () => { restoreListeners.delete(notify); };
}
export const searchRestoreSnapshot = () => restoreVersion;
export const searchRestoreServerSnapshot = () => 0;
function notifyRestore() {
  restoreVersion++;
  for (const notify of restoreListeners) notify();
}

/** Search has its own narrow contract; the library validator stays unchanged. */
export function getSearchReturnTarget(value: string | null): string | null {
  return searchOriginTarget(value, searchPath);
}

export function searchResultHref(href: string, target: string | null): string {
  const from = getSearchReturnTarget(target);
  return from ? addSearchOrigin(href, from) : href;
}

/** The generated locale module accepts only its own search and detail routes. */
export function getSearchDetailReturn(pathname: string, search: string, hash: string): SearchDetailReturn | null {
  const detail = searchOriginDetail(pathname, search, hash);
  return detail && getSearchReturnTarget(detail.target) ? detail : null;
}

/** Guide compatibility includes TOC/hash navigation after the original result. */
export function getSearchGuideReturn(guideId: string | undefined, search: string): string | null {
  if (!guideId || !/^[a-z0-9-]+$/u.test(guideId)) return null;
  return getSearchDetailReturn(`/guides/${guideId}`, search && !search.startsWith('?') ? '?' + search : search, '')?.target || null;
}
function internalDestination(value: string) {
  const url = exactSearchURL(value);
  return url && url.pathname.startsWith(`${localePrefix}/`) && /^\/(?:about|start|academy|nodes|staking|guides|support|dashboard|search)(?:\/|$)/u.test(url.pathname.slice(localePrefix.length)) ? url : null;
}
function parsePosition(value: unknown): SearchPosition | null {
  if (!value || typeof value !== 'object') return null;
  const { id, href, target, scrollY, offset } = value as Record<string, unknown>;
  if (typeof id !== 'string' || !/^search-page-result-[a-z0-9-]{1,160}$/u.test(id) || typeof href !== 'string' || typeof target !== 'string' || getSearchReturnTarget(target) !== target || typeof scrollY !== 'number' || !Number.isFinite(scrollY) || scrollY < 0 || scrollY > 100000 || typeof offset !== 'number' || !Number.isFinite(offset) || Math.abs(offset) > 10000) return null;
  const standaloneHref = standaloneDestinations.get(id);
  if (standaloneHref ? href !== standaloneHref : !internalDestination(href)) return null;
  return { id, href, target, scrollY, offset };
}
function currentTarget() { return getSearchReturnTarget(`${window.location.pathname}${window.location.search}${window.location.hash}`); }
/** A standalone game may replace this document, losing the outgoing listener. */
function recoverStandalonePosition() {
  const saved = parsePosition(window.history.state?.[POSITION_KEY]);
  if (!saved || !standaloneDestinations.has(saved.id) || saved.target !== currentTarget()) return;
  if (JSON.stringify(pending) === JSON.stringify(saved)) return;
  pending = saved;
  notifyRestore();
}
function listenForBack() {
  if (listening) return;
  listening = true;
  // Install on subscription as well as selection: full-document Back starts fresh.
  window.addEventListener('pageshow', event => { if (event.persisted) recoverStandalonePosition(); });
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

/** A validated explicit return recovers only an actual matching result action. */
export function requestSearchDetailRestore(pathname: string, search: string, hash: string) {
  pending = null;
  const detail = getSearchDetailReturn(pathname, search, hash);
  if (!detail || window.location.pathname !== pathname || window.location.search !== search || window.location.hash !== hash) return;
  pending = lastSelection?.target === detail.target && lastSelection.href === detail.href && detail.resultIds.includes(lastSelection.id)
    ? lastSelection : detail;
  notifyRestore();
}

export function requestSearchRestore(guideId: string | undefined, search: string) {
  pending = null;
  if (!guideId || !/^[a-z0-9-]+$/u.test(guideId)) return;
  requestSearchDetailRestore(`/guides/${guideId}`, search, window.location.hash);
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
  if ('resultIds' in restore) {
    const found = restore.resultIds.map(id => candidates.find(candidate => candidate.id === id && candidate.href === restore.href)).find(Boolean);
    return found ? { target, id: found.id, href: found.href } : { target, id: null };
  }
  const found = candidates.some(candidate => candidate.id === restore.id && candidate.href === restore.href);
  if (found) return restore;
  // Older entries can name a companion removed because its main card already
  // opens that destination. Keep both the parent identity and href exact.
  const parentId = restore.id.replace(/-(?:reading|video)$/, '');
  if (parentId !== restore.id && candidates.some(candidate => candidate.id === parentId && candidate.href === restore.href)) return { ...restore, id: parentId };
  return 'scrollY' in restore ? null : { target, id: null };
}

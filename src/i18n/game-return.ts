/** The standalone game and the site exchange only a bounded same-tab origin. */
export const GAME_RETURN_KEY = 'osey-game-return-v1';
export const GAME_RETURN_INTENT_KEY = 'osey-game-return-intent-v1';
export const GAME_ORIGIN_KEY = 'oseyGameOriginV1';
const maxAge = 30 * 60_000;
const tokenPattern = /^[A-Za-z0-9_-]{12,80}$/u;
const focusPattern = /^[A-Za-z][A-Za-z0-9_:.-]{0,159}$/u;
const gamePattern = /^\/game\?lang=(?:ko|en|zh|ja|es|id|vi)$/u;
const localePattern = /^\/(?:en|zh-CN|ja|es|id|vi)(?=\/|$)/u;
export type GameReturnContext = { version: 1; token: string; from: string; game: string; scrollY: number; focusId: string | null; createdAt: number };
type Activation = Pick<MouseEvent, 'button' | 'defaultPrevented' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>;

export function gameReturnSource(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048 || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u0020\u007f]|%(?:0[0-9a-f]|1[0-9a-f]|7f)/iu.test(value)) return false;
  try {
    const url = new URL(value, 'https://osey.invalid');
    if (url.origin !== 'https://osey.invalid' || url.pathname + url.search + url.hash !== value) return false;
    const route = url.pathname.replace(localePattern, '') || '/';
    return route === '/' || /^\/(?:about|start|nodes|staking|support|search|dashboard|analytics|share\/osey)$/u.test(route)
      || /^\/guides(?:\/[a-z0-9-]{1,120})?$/u.test(route)
      || /^\/academy(?:\/0[1-8]|\/bitcoin(?:\/resources|\/[a-z0-9-]{1,120}|\/topics\/[a-z0-9-]{1,120})?)?$/u.test(route);
  } catch { return false; }
}
export function parseGameReturnContext(value: unknown, now = Date.now()): GameReturnContext | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { version, token, from, game, scrollY, focusId, createdAt } = value as Record<string, unknown>;
  if (version !== 1 || typeof token !== 'string' || !tokenPattern.test(token) || !gameReturnSource(from) || typeof game !== 'string' || !gamePattern.test(game) || typeof scrollY !== 'number' || !Number.isFinite(scrollY) || scrollY < 0 || scrollY > 100000 || focusId !== null && (typeof focusId !== 'string' || !focusPattern.test(focusId)) || typeof createdAt !== 'number' || !Number.isFinite(createdAt) || createdAt > now + 1000 || now - createdAt > maxAge) return null;
  return { version, token, from, game, scrollY, focusId, createdAt };
}
function readContext(win: Window, now: number) {
  try { const raw = win.sessionStorage.getItem(GAME_RETURN_KEY); return raw && raw.length <= 4096 ? parseGameReturnContext(JSON.parse(raw), now) : null; } catch { return null; }
}
function currentSource(win: Window) { return win.location.pathname + win.location.search + win.location.hash; }
function historyState(win: Window): Record<string, unknown> { const state = win.history.state; return state && typeof state === 'object' && !Array.isArray(state) ? state : {}; }
export function acceptedGameActivation(event: Activation, link: HTMLAnchorElement): string | null {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || link.hasAttribute('download') || link.target && link.target !== '_self') return null;
  const href = link.getAttribute('href');
  return typeof href === 'string' && gamePattern.test(href) ? href : null;
}
const focusSelectors: Record<string, string> = {
  'osey-game-hero-return': '[data-osey-game-entry="hero"]',
  'osey-game-card-return': '[data-osey-game-entry="card"] a[href^="/game?lang="]',
  'osey-game-header-return': '.desktop-nav > a[href^="/game?lang="]',
};
function originFocus(link: HTMLAnchorElement) {
  if (focusPattern.test(link.id)) return link.id;
  if (link.closest('#mobile-navigation')) return 'menu-toggle';
  const id = link.closest('[data-osey-game-entry="hero"]') ? 'osey-game-hero-return'
    : link.closest('[data-osey-game-entry="card"]') ? 'osey-game-card-return'
    : link.closest('.desktop-nav') ? 'osey-game-header-return' : null;
  if (id) link.id = id;
  return id;
}
export function rememberGameOrigin(win: Window, _doc: Document, link: HTMLAnchorElement, now = Date.now()): GameReturnContext | null {
  const from = currentSource(win), game = link.getAttribute('href');
  if (!gameReturnSource(from) || !game || !gamePattern.test(game)) return null;
  let token: string;
  try { token = win.crypto.randomUUID().replace(/-/gu, ''); }
  catch { token = 'osey_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 14); }
  const record = parseGameReturnContext({ version: 1, token, from, game, scrollY: Math.max(0, Math.min(100000, win.scrollY)), focusId: originFocus(link), createdAt: now }, now);
  if (!record) return null;
  try {
    win.sessionStorage.setItem(GAME_RETURN_KEY, JSON.stringify(record));
    win.sessionStorage.removeItem(GAME_RETURN_INTENT_KEY);
    win.history.replaceState({ ...historyState(win), [GAME_ORIGIN_KEY]: { token, href: from } }, '', win.location.href);
    return record;
  } catch {
    try { if (readContext(win, now)?.token === token) win.sessionStorage.removeItem(GAME_RETURN_KEY); } catch { /* A blocked store must never block navigation. */ }
    return null;
  }
}
function validIntent(win: Window, record: GameReturnContext, now: number) {
  try {
    const raw = win.sessionStorage.getItem(GAME_RETURN_INTENT_KEY);
    if (!raw || raw.length > 4096) return false;
    const value = JSON.parse(raw);
    return value && typeof value === 'object' && !Array.isArray(value) && value.token === record.token && value.from === record.from && typeof value.createdAt === 'number' && Number.isFinite(value.createdAt) && value.createdAt <= now + 1000 && now - value.createdAt <= 60000;
  } catch { return false; }
}
/** Consume only the current source entry, without touching search or Next state. */
export function takeGameOrigin(win: Window, back: boolean, now = Date.now()): GameReturnContext | null {
  const record = readContext(win, now);
  if (!record || record.from !== currentSource(win)) return null;
  const marker = historyState(win)[GAME_ORIGIN_KEY] as Record<string, unknown> | undefined;
  const intent = validIntent(win, record, now);
  if (!intent && (!back || !marker || marker.token !== record.token || marker.href !== record.from)) return null;
  try {
    const state = { ...historyState(win) };
    if (marker?.token === record.token && marker.href === record.from) delete state[GAME_ORIGIN_KEY];
    win.history.replaceState(state, '', win.location.href);
    win.sessionStorage.removeItem(GAME_RETURN_KEY);
    win.sessionStorage.removeItem(GAME_RETURN_INTENT_KEY);
  } catch { /* Read-only browser modes still retain native Back behavior. */ }
  return record;
}
function searchOwnsReturn(win: Window, from: string) {
  const pathname = new URL(from, win.location.origin).pathname.replace(localePattern, '');
  const state = historyState(win);
  const modal = state.odysseySearchReturnV1 as { selectedId?: unknown } | undefined;
  return pathname === '/search' || modal?.selectedId === 'page-game';
}
function restoreFocus(doc: Document, record: GameReturnContext) {
  if (!record.focusId) return;
  let target = doc.getElementById(record.focusId);
  if (!target && focusSelectors[record.focusId]) {
    target = doc.querySelector<HTMLElement>(focusSelectors[record.focusId]);
    if (target) target.id = record.focusId;
  }
  if (target?.getClientRects().length) target.focus({ preventScroll: true });
}
/** No UI or prefetch: listen only for accepted native game document navigations. */
export function installGameReturnBridge(win: Window, doc: Document): () => void {
  let timer = 0, frame = 0, disposed = false, cancelled = false;
  const cancel = () => { cancelled = true; win.clearTimeout(timer); win.cancelAnimationFrame(frame); };
  const attempt = (back: boolean) => {
    const record = takeGameOrigin(win, back);
    if (!record || searchOwnsReturn(win, record.from)) return;
    cancel(); cancelled = false;
    const source = currentSource(win), started = Date.now();
    const restore = () => {
      if (disposed || cancelled || currentSource(win) !== source) return;
      // Allow server-rendered cards, fonts and existing fragment focus to settle.
      if (doc.documentElement.scrollHeight - win.innerHeight < record.scrollY && Date.now() - started < 1500) {
        timer = win.setTimeout(restore, 30); return;
      }
      frame = win.requestAnimationFrame(() => { frame = win.requestAnimationFrame(() => {
        if (disposed || cancelled || currentSource(win) !== source) return;
        win.scrollTo({ top: record.scrollY, behavior: 'instant' });
        restoreFocus(doc, record);
      }); });
    };
    timer = win.setTimeout(restore, 120);
  };
  const click = (event: MouseEvent) => {
    const target = event.target as Element | null;
    const link = typeof target?.closest === 'function' ? target.closest<HTMLAnchorElement>('a[href]') : null;
    if (!link || !acceptedGameActivation(event, link)) return;
    cancel(); rememberGameOrigin(win, doc, link);
  };
  const pageshow = (event: PageTransitionEvent) => { if (event.persisted) attempt(true); };
  const popstate = () => attempt(true);
  const readerEvents = ['pointerdown', 'touchstart', 'keydown', 'wheel', 'hashchange'] as const;
  doc.addEventListener('click', click);
  win.addEventListener('pageshow', pageshow);
  win.addEventListener('popstate', popstate);
  for (const name of readerEvents) win.addEventListener(name, cancel, { capture: true, passive: true });
  let back = false;
  try { back = (win.performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'back_forward'; } catch { /* pageshow remains available. */ }
  attempt(back);
  return () => {
    disposed = true; cancel();
    doc.removeEventListener('click', click);
    win.removeEventListener('pageshow', pageshow);
    win.removeEventListener('popstate', popstate);
    for (const name of readerEvents) win.removeEventListener(name, cancel, true);
  };
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { acceptedGameActivation, gameReturnSource, parseGameReturnContext, rememberGameOrigin, takeGameOrigin, installGameReturnBridge, GAME_RETURN_KEY, GAME_RETURN_INTENT_KEY, GAME_ORIGIN_KEY } from '../src/i18n/game-return.ts';

const now = 2_000_000;
const saved = (change: Record<string, unknown> = {}) => ({ version: 1, token: 'game_return_token_12345', from: '/academy?topic=nodes#list', game: '/game?lang=ko', scrollY: 3351, focusId: 'osey-game-card-return', createdAt: now - 500, ...change });
function fixture(url = '/academy?topic=nodes#list', navigationType = 'navigate') {
  const listeners = new Map<string, Set<(event: Record<string, unknown>) => void>>();
  const docListeners = new Map<string, Set<(event: Record<string, unknown>) => void>>();
  const storage = new Map<string, string>();
  const address = new URL(url, 'https://osey.app');
  const timeouts = new Map<number, () => void>(); let id = 0;
  const link = { id: '', target: '', href: 'https://osey.app/game?lang=ko', hasAttribute: () => false,
    getAttribute: (name: string) => name === 'href' ? '/game?lang=ko' : null,
    closest: (selector: string) => selector === 'a[href]' ? link : selector === '[data-osey-game-entry="card"]' ? {} : null,
    focus: () => { document.activeElement = link; }, getClientRects: () => [1] };
  const history = { state: { __NA: true, tree: { preserve: true } } as Record<string, unknown>, replaceState(state: Record<string, unknown>) { this.state = state; } };
  const document = { body: {}, documentElement: { scrollHeight: 6000 }, activeElement: {} as unknown,
    fonts: undefined,
    getElementById: (value: string) => value === link.id ? link : null,
    querySelector: (selector: string) => selector.includes('data-osey-game-entry') ? link : null,
    addEventListener: (name: string, fn: (e: Record<string, unknown>) => void) => { const set = docListeners.get(name) || new Set(); set.add(fn); docListeners.set(name, set); },
    removeEventListener: (name: string, fn: (e: Record<string, unknown>) => void) => docListeners.get(name)?.delete(fn),
  };
  const browser = { location: address, history, scrollY: 3351, innerHeight: 900,
    crypto: { randomUUID: () => '12345678-abcd-4abc-8abc-123456789012' },
    sessionStorage: { getItem: (key: string) => storage.get(key) || null, setItem: (key: string, value: string) => storage.set(key, value), removeItem: (key: string) => storage.delete(key) },
    performance: { getEntriesByType: () => [{ type: navigationType }] },
    scrollTo: ({ top }: { top: number }) => { browser.scrollY = top; },
    setTimeout: (fn: () => void) => { timeouts.set(++id, fn); return id; }, clearTimeout: (n: number) => timeouts.delete(n),
    requestAnimationFrame: (fn: () => void) => { timeouts.set(++id, fn); return id; }, cancelAnimationFrame: (n: number) => timeouts.delete(n),
    addEventListener: (name: string, fn: (e: Record<string, unknown>) => void) => { const set = listeners.get(name) || new Set(); set.add(fn); listeners.set(name, set); },
    removeEventListener: (name: string, fn: (e: Record<string, unknown>) => void) => listeners.get(name)?.delete(fn),
  };
  return { browser: browser as unknown as Window, document: document as unknown as Document, link: link as unknown as HTMLAnchorElement, history, storage,
    set(record = saved()) { storage.set(GAME_RETURN_KEY, JSON.stringify(record)); history.state[GAME_ORIGIN_KEY] = { token: record.token, href: record.from }; },
    dispatch(type: string, event: Record<string, unknown> = {}) { for (const fn of listeners.get(type) || []) fn(event); },
    click(change: Record<string, unknown> = {}) { const event = { button: 0, defaultPrevented: false, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, target: link, ...change }; for (const fn of docListeners.get('click') || []) fn(event); },
    flush() { for (let rounds = 0; timeouts.size && rounds < 30; rounds++) { const current = [...timeouts.values()]; timeouts.clear(); current.forEach(fn => fn()); } },
  };
}

test('game origins accept only bounded public site destinations and exact canonical game URLs', () => {
  for (const from of ['/', '/en', '/ja/academy/05?learning=overview#lesson-summary', '/guides/node-basics', '/vi/academy/bitcoin/topics/self-custody', '/zh-CN/search?q=game']) assert.equal(gameReturnSource(from), true, from);
  for (const from of ['https://evil.test/', '//evil.test/', '/game?lang=ko', '/api/usage', '/admin', '/academy/99', '/en/../../about', '/guides/%2e%2e/support', '/about\\x', '/about\n', '/sources/notice.pdf', '/academy/bitcoin/x/other']) assert.equal(gameReturnSource(from), false, from);
  assert.deepEqual(parseGameReturnContext(saved(), now), saved());
  for (const change of [{ version: 2 }, { token: 'x' }, { game: '/game?lang=ko&from=/about' }, { game: '/game?lang=zh-CN' }, { scrollY: Infinity }, { scrollY: -1 }, { focusId: 'bad id' }, { createdAt: now + 1001 }, { createdAt: now - 30 * 60_000 - 1 }, { from: '//evil.test' }]) assert.equal(parseGameReturnContext(saved(change), now), null, JSON.stringify(change));
});

test('only an unprevented same-tab primary game activation records the exact origin and preserves Next history', () => {
  const f = fixture();
  const event = { button: 0, defaultPrevented: false, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false };
  for (const change of [{ defaultPrevented: true }, { button: 1 }, { metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }]) assert.equal(acceptedGameActivation({ ...event, ...change }, f.link), null);
  assert.equal(acceptedGameActivation(event, f.link), '/game?lang=ko');
  const context = rememberGameOrigin(f.browser, f.document, f.link, now)!;
  assert.equal(context.from, '/academy?topic=nodes#list'); assert.equal(context.scrollY, 3351);
  assert.equal(context.focusId, 'osey-game-card-return');
  assert.deepEqual(f.history.state.tree, { preserve: true }); assert.equal(f.history.state.__NA, true);
  assert.deepEqual(f.history.state[GAME_ORIGIN_KEY], { token: context.token, href: context.from });
  assert.equal(JSON.parse(f.storage.get(GAME_RETURN_KEY)!).token, context.token);
});

test('Back consumes only an exact marker and leaves unrelated history and storage intact', () => {
  const f = fixture(); f.set(); f.storage.set('unrelated', 'keep');
  assert.deepEqual(takeGameOrigin(f.browser, true, now), saved());
  assert.equal(f.history.state[GAME_ORIGIN_KEY], undefined); assert.deepEqual(f.history.state.tree, { preserve: true });
  assert.equal(f.storage.get('unrelated'), 'keep'); assert.equal(takeGameOrigin(f.browser, true, now), null);
  for (const setup of [() => fixture('/academy?topic=other#list'), () => fixture()]) {
    const x = setup(); x.set(); if (x.browser.location.search.includes('nodes')) x.history.state[GAME_ORIGIN_KEY] = { token: 'forged_return_token_123', href: saved().from };
    assert.equal(takeGameOrigin(x.browser, true, now), null);
  }
});

test('ordinary entry and reload cannot replay a previous game return, while an exact short-lived fallback intent can', () => {
  const f = fixture(); f.set(); assert.equal(takeGameOrigin(f.browser, false, now), null);
  f.storage.set(GAME_RETURN_INTENT_KEY, JSON.stringify({ token: saved().token, from: saved().from, createdAt: now - 100 }));
  assert.deepEqual(takeGameOrigin(f.browser, false, now), saved());
  assert.equal(f.storage.has(GAME_RETURN_INTENT_KEY), false);
  const stale = fixture(); stale.set(); stale.storage.set(GAME_RETURN_INTENT_KEY, JSON.stringify({ token: saved().token, from: saved().from, createdAt: now - 60_001 }));
  assert.equal(takeGameOrigin(stale.browser, false, now), null);
});

test('a returning document restores once after layout and early reader interaction or unmount cancels the deferred work', () => {
  const recent = () => saved({ createdAt: Date.now() - 100 });
  const f = fixture('/academy?topic=nodes#list', 'back_forward'); f.set(recent()); (f.browser as unknown as { scrollY: number }).scrollY = 0;
  const off = installGameReturnBridge(f.browser, f.document); f.flush(); assert.equal(f.browser.scrollY, 3351); off();
  for (const action of ['wheel', 'pointerdown', 'keydown', 'unmount']) {
    const x = fixture('/academy?topic=nodes#list', 'back_forward'); x.set(recent()); (x.browser as unknown as { scrollY: number }).scrollY = 0;
    const dispose = installGameReturnBridge(x.browser, x.document);
    if (action === 'unmount') dispose(); else x.dispatch(action);
    x.flush(); assert.equal(x.browser.scrollY, 0, action); dispose();
  }
});

test('search-owned restoration is left to existing search hooks and blocked clicks are not captured', () => {
  const f = fixture('/search?q=game', 'back_forward'); f.set(saved({ from: '/search?q=game', createdAt: Date.now() - 100 })); (f.browser as unknown as { scrollY: number }).scrollY = 0;
  const off = installGameReturnBridge(f.browser, f.document); f.flush(); assert.equal(f.browser.scrollY, 0); off();
  const x = fixture(); const cleanup = installGameReturnBridge(x.browser, x.document);
  x.click({ defaultPrevented: true }); assert.equal(x.storage.has(GAME_RETURN_KEY), false);
  x.click({ metaKey: true }); assert.equal(x.storage.has(GAME_RETURN_KEY), false);
  x.click(); assert.equal(x.storage.has(GAME_RETURN_KEY), true); cleanup();
});

test('new tabs, downloads and unavailable browser storage never create a return contract', () => {
  const f = fixture();
  const event = { button: 0, defaultPrevented: false, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false };
  const newTab = Object.assign({}, f.link, { target: '_blank' }) as HTMLAnchorElement;
  const download = Object.assign({}, f.link, { hasAttribute: (name: string) => name === 'download' }) as HTMLAnchorElement;
  assert.equal(acceptedGameActivation(event, newTab), null);
  assert.equal(acceptedGameActivation(event, download), null);
  const unavailable = fixture();
  unavailable.browser.sessionStorage.setItem = () => { throw new Error('Storage denied'); };
  assert.equal(rememberGameOrigin(unavailable.browser, unavailable.document, unavailable.link, now), null);
  assert.equal(unavailable.history.state[GAME_ORIGIN_KEY], undefined);
  const readonly = fixture();
  readonly.browser.history.replaceState = () => { throw new Error('History denied'); };
  assert.equal(rememberGameOrigin(readonly.browser, readonly.document, readonly.link, now), null);
  assert.equal(readonly.storage.has(GAME_RETURN_KEY), false);
  assert.deepEqual(readonly.history.state.tree, { preserve: true });
});

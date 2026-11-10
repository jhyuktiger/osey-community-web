import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';

const source = stripTypeScriptTypes(readFileSync(new URL('../src/components/bitcoin-reading-entry.tsx', import.meta.url), 'utf8'))
  .replace(/^import .*;\s*$/gm, '')
  .replace(/^export /gm, '');
const loadEntry = new Function('useEffect', 'window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'performance', 'Element',
  'bitcoinTopicBasicTargetId', 'getBitcoinTopicBasicHistoryTarget', 'clearBitcoinTopicBasicHistoryTarget', `${source}\nreturn BitcoinReadingEntry;`);

class TestElement {
  href = '';
  target = '';
  editable: boolean;
  constructor(editable = false) { this.editable = editable; }
  matches() { return this.editable; }
  closest() { return this.href ? this : null; }
  hasAttribute() { return false; }
}

function fixture(hash = '#bitcoin-summary', targetId: 'bitcoin-summary' | 'topic-summary' | 'bitcoin-topic-list' = 'bitcoin-summary', pathnameOverride?: string, search = '', backTarget: string | null = null) {
  let cleanup: (() => void) | undefined;
  let clock = 0;
  let nextFrame = 0;
  let focuses = 0;
  const scrolls: unknown[] = [];
  const frames = new Map<number, () => void>();
  const windowListeners = new Map<string, Set<(event?: unknown) => void>>();
  const documentListeners = new Map<string, Set<(event?: unknown) => void>>();
  const add = (map: typeof windowListeners, name: string, listener: (event?: unknown) => void) => { if (!map.has(name)) map.set(name, new Set()); map.get(name)!.add(listener); };
  const pathname = targetId === 'bitcoin-summary' ? '/academy/bitcoin/money-and-trust' : targetId === 'topic-summary' ? '/academy/bitcoin/topics/utxo-and-privacy' : '/academy/bitcoin';
  const location = { pathname: pathnameOverride ?? pathname, search, hash, origin: 'https://osey.app' };
  const browser = { location, addEventListener: (name: string, listener: (event?: unknown) => void) => add(windowListeners, name, listener), removeEventListener: (name: string, listener: (event?: unknown) => void) => windowListeners.get(name)?.delete(listener) };
  const main = Object.assign(new TestElement(), { id: 'main-content' });
  const targets = new Map(['bitcoin-summary', 'bitcoin-continue', 'topic-summary', 'topic-basic-wallets-and-keys', 'bitcoin-topic-list',
    'bitcoin-group-history', 'bitcoin-group-technology', 'bitcoin-group-money',
    'bitcoin-group-evidence', 'bitcoin-group-practice', 'bitcoin-group-unknown', 'unrelated-section',
  ].map(id => {
    const element = Object.assign(new TestElement(), {
      id, style: { scrollMarginBlockStart: '5px' },
      focus() { focuses++; pageDocument.activeElement = element; },
      scrollIntoView(options: unknown) { scrolls.push(options); },
    });
    return [id, element] as const;
  }));
  const target = targets.get(targetId)!;
  const pageDocument = {
    activeElement: main as TestElement & { id?: string }, body: new TestElement(), documentElement: {},
    getElementById: (id: string) => targets.get(id) ?? null,
    querySelector: (selector: string) => selector === '.site-header' ? { getBoundingClientRect: () => ({ height: 132 }) } : null,
    addEventListener: (name: string, listener: (event?: unknown) => void) => add(documentListeners, name, listener),
    removeEventListener: (name: string, listener: (event?: unknown) => void) => documentListeners.get(name)?.delete(listener),
  };
  const entry = loadEntry((effect: () => (() => void) | undefined) => { cleanup = effect(); }, browser, pageDocument,
    (callback: () => void) => { frames.set(++nextFrame, callback); return nextFrame; },
    (id: number) => frames.delete(id), () => ({ scrollPaddingTop: '110px' }), { now: () => clock }, TestElement,
    (path: string, fragment: string) => path === '/academy/bitcoin/topics/utxo-and-privacy' && fragment === '#topic-basic-wallets-and-keys' ? fragment.slice(1) : null,
    () => backTarget, () => { backTarget = null; });
  entry({ id: 'btc-money-and-trust', targetId });
  return {
    location, target, targets, pageDocument, scrolls,
    focuses: () => focuses,
    frames(count = 2) { for (let index = 0; index < count; index++) { clock += 16; const queued = [...frames.values()]; frames.clear(); queued.forEach(callback => callback()); } },
    windowEvent(name: string) { windowListeners.get(name)?.forEach(callback => callback()); },
    click(href: string) { const link = new TestElement(); link.href = href; documentListeners.get('click')?.forEach(callback => callback({ button: 0, target: link })); },
    cleanup() { cleanup?.(); },
  };
}

test('direct Bitcoin reading entry focuses the stable summary with measured sticky-header clearance', () => {
  const page = fixture();
  page.frames();
  assert.equal(page.focuses(), 1);
  assert.equal(page.pageDocument.activeElement.id, 'bitcoin-summary');
  assert.equal(page.target.style.scrollMarginBlockStart, '38px');
  assert.deepEqual(page.scrolls, [{ block: 'start', behavior: 'instant' }]);
});

test('returning from an optional topic focuses the continuation without changing the original search query', () => {
  const search = '?from=' + encodeURIComponent('/search?q=지갑&shown=48');
  const page = fixture('#bitcoin-continue', 'bitcoin-summary', '/vi/academy/bitcoin/wallets-and-keys', search);
  page.frames();
  assert.equal(page.focuses(), 1);
  assert.equal(page.pageDocument.activeElement.id, 'bitcoin-continue');
  assert.equal(page.targets.get('bitcoin-continue')!.style.scrollMarginBlockStart, '38px');
  assert.equal(page.location.search, search);
  assert.deepEqual(page.scrolls, [{ block: 'start', behavior: 'instant' }]);
});

test('a same-page client search link waits for its accepted hash and wins over dialog opener focus', () => {
  const page = fixture('');
  page.pageDocument.activeElement = new TestElement(true);
  page.click('https://osey.app/academy/bitcoin/money-and-trust#bitcoin-summary');
  page.frames();
  assert.equal(page.focuses(), 0);
  page.location.hash = '#bitcoin-summary';
  page.frames(1);
  assert.equal(page.focuses(), 1);
});

test('the existing answer fragment reaches the canonical summary and later user input cancels pending focus', () => {
  const page = fixture('#bitcoin-answer');
  page.frames();
  assert.equal(page.pageDocument.activeElement.id, 'bitcoin-summary');
  page.location.hash = '#bitcoin-summary';
  page.windowEvent('hashchange');
  page.windowEvent('pointerdown');
  page.frames();
  assert.equal(page.focuses(), 1);
});

test('unrelated links, a changed route and cleanup cannot focus an obsolete reading target', () => {
  const page = fixture('');
  page.click('https://other.example/academy/bitcoin/money-and-trust#bitcoin-summary');
  page.click('https://osey.app/academy/01#bitcoin-summary');
  page.frames();
  assert.equal(page.focuses(), 0);
  page.click('https://osey.app/academy/bitcoin/money-and-trust#bitcoin-summary');
  page.location.pathname = '/academy';
  page.frames();
  assert.equal(page.focuses(), 0);
  page.cleanup();
  assert.equal(page.target.style.scrollMarginBlockStart, '5px');
});


test('topic search entry focuses its own article after the shared route focus', () => {
  const direct = fixture('#topic-summary', 'topic-summary');
  direct.frames();
  assert.equal(direct.focuses(), 1);
  assert.equal(direct.pageDocument.activeElement.id, 'topic-summary');
  assert.equal(direct.target.style.scrollMarginBlockStart, '38px');
});

test('same-page topic hash waits for its accepted URL and preserves query context', () => {
  const page = fixture('', 'topic-summary');
  page.location.search = '?from=search';
  page.pageDocument.activeElement = new TestElement(true);
  page.click('https://osey.app/academy/bitcoin/topics/utxo-and-privacy?from=search#topic-summary');
  page.frames();
  assert.equal(page.focuses(), 0);
  page.location.hash = '#topic-summary';
  page.frames(1);
  assert.equal(page.focuses(), 1);
  assert.equal(page.location.search, '?from=search');
});

test('the prerequisite return fragment focuses the originating link instead of the article header', () => {
  const page = fixture('#topic-basic-wallets-and-keys', 'topic-summary', undefined, '?from=search');
  page.frames();
  assert.equal(page.pageDocument.activeElement.id, 'topic-basic-wallets-and-keys');
  assert.equal(page.location.search, '?from=search');
});

test('Back from a prerequisite restores the original link even when hashchange follows popstate', () => {
  const page = fixture('#topic-summary', 'topic-summary', undefined, '?from=search', 'topic-basic-wallets-and-keys');
  page.windowEvent('popstate');
  page.frames();
  page.windowEvent('hashchange');
  page.frames();
  assert.equal(page.pageDocument.activeElement.id, 'topic-basic-wallets-and-keys');
  assert.equal(page.location.hash, '#topic-summary');
});

test('native topic header focus during Back does not replace the saved prerequisite focus', () => {
  const page = fixture('#topic-summary', 'topic-summary', undefined, '?from=search', 'topic-basic-wallets-and-keys');
  page.windowEvent('popstate');
  page.frames(1);
  page.pageDocument.activeElement = page.target;
  page.frames(1);
  assert.equal(page.pageDocument.activeElement.id, 'topic-basic-wallets-and-keys');
});

test('topic entry ignores starter fragments and cancels before later user input', () => {
  const wrong = fixture('#bitcoin-summary', 'topic-summary');
  wrong.frames();
  assert.equal(wrong.focuses(), 0);
  const page = fixture('#topic-summary', 'topic-summary');
  page.windowEvent('keydown');
  page.frames();
  assert.equal(page.focuses(), 0);
  page.cleanup();
  assert.equal(page.target.style.scrollMarginBlockStart, '5px');
});


test('completed-course navigation focuses the existing topic-list anchor', () => {
  const page = fixture('#bitcoin-topic-list', 'bitcoin-topic-list');
  page.frames();
  assert.equal(page.focuses(), 1);
  assert.equal(page.pageDocument.activeElement.id, 'bitcoin-topic-list');
  assert.deepEqual(page.scrolls, [{ block: 'start', behavior: 'instant' }]);
});


for (const group of ['history', 'technology', 'money', 'evidence', 'practice']) {
  test(`returning to the ${group} category focuses that section after shared route focus`, () => {
    const page = fixture(`#bitcoin-group-${group}`, 'bitcoin-topic-list');
    page.frames(1);
    page.pageDocument.activeElement = Object.assign(new TestElement(), { id: 'main-content' });
    page.frames(1);
    assert.equal(page.pageDocument.activeElement.id, `bitcoin-group-${group}`);
    assert.equal(page.focuses(), 1);
    assert.equal(page.targets.get(`bitcoin-group-${group}`)!.style.scrollMarginBlockStart, '38px');
    assert.deepEqual(page.scrolls, [{ block: 'start', behavior: 'instant' }]);
  });
}

test('same-page category selection and Back focus the accepted category on a localized hub', () => {
  const page = fixture('#bitcoin-group-practice', 'bitcoin-topic-list', '/en/academy/bitcoin', '?from=search');
  page.frames();
  page.click('https://osey.app/en/academy/bitcoin?from=search#bitcoin-group-technology');
  page.frames();
  assert.equal(page.focuses(), 1);
  page.location.hash = '#bitcoin-group-technology';
  page.frames(1);
  assert.equal(page.pageDocument.activeElement.id, 'bitcoin-group-technology');
  assert.equal(page.focuses(), 2);
  page.location.hash = '#bitcoin-group-practice';
  page.windowEvent('popstate');
  page.frames();
  assert.equal(page.pageDocument.activeElement.id, 'bitcoin-group-practice');
  assert.equal(page.focuses(), 3);
  assert.equal(page.location.search, '?from=search');
});

test('unknown or unrelated existing sections cannot become accepted category focus targets', () => {
  for (const hash of ['#bitcoin-group-unknown', '#unrelated-section', '#bitcoin-group-title-practice']) {
    const page = fixture(hash, 'bitcoin-topic-list');
    page.frames();
    page.click(`https://osey.app/academy/bitcoin${hash}`);
    page.windowEvent('hashchange');
    page.frames(4);
    assert.equal(page.focuses(), 0, hash);
    assert.deepEqual(page.scrolls, []);
  }
  const article = fixture('#bitcoin-group-practice', 'topic-summary');
  article.frames();
  assert.equal(article.focuses(), 0);
});

test('later input cancels category focus while stale route, query and hash cannot claim focus', () => {
  for (const event of ['pointerdown', 'wheel', 'keydown', 'pagehide']) {
    const page = fixture('#bitcoin-group-practice', 'bitcoin-topic-list');
    page.windowEvent(event);
    page.frames();
    assert.equal(page.focuses(), 0, event);
  }
  for (const change of [
    { pathname: '/academy' }, { search: '?changed=1' }, { hash: '#bitcoin-group-money' },
  ]) {
    const page = fixture('#bitcoin-group-practice', 'bitcoin-topic-list');
    Object.assign(page.location, change);
    page.frames();
    assert.equal(page.focuses(), 0, JSON.stringify(change));
  }
  const editing = fixture('#bitcoin-group-practice', 'bitcoin-topic-list');
  editing.pageDocument.activeElement = new TestElement(true);
  editing.frames();
  assert.equal(editing.focuses(), 0);
});

test('category cleanup restores every touched margin and removes pending work and event listeners', () => {
  const page = fixture('#bitcoin-group-practice', 'bitcoin-topic-list');
  page.frames();
  page.location.hash = '#bitcoin-group-money';
  page.windowEvent('hashchange');
  page.frames();
  assert.equal(page.focuses(), 2);
  page.click('https://osey.app/academy/bitcoin#bitcoin-group-technology');
  page.cleanup();
  assert.equal(page.targets.get('bitcoin-group-practice')!.style.scrollMarginBlockStart, '5px');
  assert.equal(page.targets.get('bitcoin-group-money')!.style.scrollMarginBlockStart, '5px');
  page.location.hash = '#bitcoin-group-technology';
  page.windowEvent('hashchange');
  page.windowEvent('popstate');
  page.click('https://osey.app/academy/bitcoin#bitcoin-group-technology');
  page.frames(4);
  assert.equal(page.focuses(), 2);
});

test('category clicks stop waiting after later input or the bounded URL-commit window', () => {
  for (const cancelWithInput of [true, false]) {
    const page = fixture('', 'bitcoin-topic-list');
    page.click('https://osey.app/academy/bitcoin#bitcoin-group-practice');
    page.frames();
    if (cancelWithInput) page.windowEvent('keydown');
    else page.frames(130);
    page.location.hash = '#bitcoin-group-practice';
    page.frames();
    assert.equal(page.focuses(), 0, cancelWithInput ? 'later input' : 'expired URL commit');
  }
});

test('an unrelated hashchange cancels pending category navigation without focusing another section', () => {
  const page = fixture('#bitcoin-group-practice', 'bitcoin-topic-list');
  page.location.hash = '#unrelated-section';
  page.windowEvent('hashchange');
  page.frames();
  assert.equal(page.focuses(), 0);
  assert.deepEqual(page.scrolls, []);
});

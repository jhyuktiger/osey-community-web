import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';

const source = stripTypeScriptTypes(readFileSync(new URL('../src/components/bitcoin-reading-entry.tsx', import.meta.url), 'utf8'))
  .replace(/^import .*;\s*$/gm, '')
  .replace(/^export /gm, '');
const loadEntry = new Function('useEffect', 'window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'performance', 'Element', `${source}\nreturn BitcoinReadingEntry;`);

class TestElement {
  href = '';
  target = '';
  editable: boolean;
  constructor(editable = false) { this.editable = editable; }
  matches() { return this.editable; }
  closest() { return this.href ? this : null; }
  hasAttribute() { return false; }
}

function fixture(hash = '#bitcoin-summary', targetId: 'bitcoin-summary' | 'topic-summary' | 'bitcoin-topic-list' = 'bitcoin-summary') {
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
  const location = { pathname, search: '', hash, origin: 'https://osey.app' };
  const browser = { location, addEventListener: (name: string, listener: (event?: unknown) => void) => add(windowListeners, name, listener), removeEventListener: (name: string, listener: (event?: unknown) => void) => windowListeners.get(name)?.delete(listener) };
  const main = Object.assign(new TestElement(), { id: 'main-content' });
  const target = Object.assign(new TestElement(), {
    id: targetId, style: { scrollMarginBlockStart: '5px' },
    focus() { focuses++; pageDocument.activeElement = target; },
    scrollIntoView(options: unknown) { scrolls.push(options); },
  });
  const pageDocument = {
    activeElement: main as TestElement & { id?: string }, body: new TestElement(), documentElement: {},
    getElementById: (id: string) => id === targetId ? target : null,
    querySelector: (selector: string) => selector === '.site-header' ? { getBoundingClientRect: () => ({ height: 132 }) } : null,
    addEventListener: (name: string, listener: (event?: unknown) => void) => add(documentListeners, name, listener),
    removeEventListener: (name: string, listener: (event?: unknown) => void) => documentListeners.get(name)?.delete(listener),
  };
  const entry = loadEntry((effect: () => (() => void) | undefined) => { cleanup = effect(); }, browser, pageDocument,
    (callback: () => void) => { frames.set(++nextFrame, callback); return nextFrame; },
    (id: number) => frames.delete(id), () => ({ scrollPaddingTop: '110px' }), { now: () => clock }, TestElement);
  entry({ id: 'btc-money-and-trust', targetId });
  return {
    location, target, pageDocument, scrolls,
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

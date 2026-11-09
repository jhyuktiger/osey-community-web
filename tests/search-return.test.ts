import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import test, { type TestContext } from 'node:test';
import vm from 'node:vm';
import { translateSource } from '../scripts/localize-source.mjs';
import { searchResultWindow } from '../src/lib/search-result-window.ts';
import { lessons } from '../src/data/academy.ts';
import { bitcoinLessons, bitcoinResources } from '../src/data/bitcoin-academy.ts';
import { bitcoinStudyGuides } from '../src/data/bitcoin-study.ts';
import { faqs } from '../src/data/faq-catalog.ts';
import { createSearchIndex } from '../src/lib/global-search.ts';
import type { SearchPosition } from '../src/lib/search-return.ts';

type Model = typeof import('../src/lib/search-return.ts');
const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const target = '/search?q=%EB%85%B8%EB%93%9C&shown=48';
const href = '/guides/node-basics?from=%2Fsearch%3Fq%3D%25EB%2585%25B8%25EB%2593%259C%26shown%3D48';
const selected: SearchPosition = { id: 'search-page-result-guide-node-basics', href, target, scrollY: 1250, offset: 310 };
const candidates = [{ id: selected.id, href }];
let instance = 0;
async function fixture(t: TestContext) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const listeners = new Map<string, (event: { state: unknown }) => void>();
  const location = { pathname: '/search', search: '?q=%EB%85%B8%EB%93%9C&shown=48', hash: '' };
  const history = { state: { __NA: true, marker: 'preserve', __PRIVATE_NEXTJS_INTERNALS_TREE: { tree: ['original'] } } as Record<string, unknown>, replaceState(state: Record<string, unknown>) { this.state = state; } };
  const browser = { location, history, addEventListener(name: string, fn: (event: { state: unknown }) => void) { listeners.set(name, fn); } };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: browser });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'window', previous); else Reflect.deleteProperty(globalThis, 'window'); });
  const model: Model = await import(`../src/lib/search-return.ts?search-test=${++instance}`);
  return { model, browser, location, history, listeners, navigate(value: string) { const url = new URL(value, 'https://osey.app'); location.pathname = url.pathname; location.search = url.search; location.hash = url.hash; }, pop() { listeners.get('popstate')?.({ state: history.state }); } };
}

test('search return validates a single literal query and bounded result window without widening library routes', async t => {
  const { model } = await fixture(t);
  assert.equal(model.getSearchReturnTarget('/search?shown=48&q=++%26%3F%23+%F0%9F%98%80++'), '/search?q=++%26%3F%23+%F0%9F%98%80++&shown=48');
  assert.equal(model.getSearchReturnTarget('/search?q='), '/search?q=');
  assert.equal(model.getSearchReturnTarget('/search'), '/search');
  for (const value of [null, '', '//evil.test/search', 'https://osey.app/search', '/guides?q=node', '/search/../search', '/%73earch?q=node', '/en/search?q=node', '/search#main', '/search?q=a&q=b', '/search?%71=node', '/search?q=node&shown=25', '/search?shown=048', '/search?shown=100008', '/search?shown=48&shown=72', '/search?from=%2Fguides', '/search?q=%FF', '/search?q=%00', '/search?q=%', '/search?q=' + 'x'.repeat(161)]) assert.equal(model.getSearchReturnTarget(value), null, String(value));
});

test('only a published exact guide route gains an unambiguous literal search origin', async t => {
  const { model } = await fixture(t);
  assert.equal(model.searchResultHref('/guides/node-basics', target), href);
  for (const value of ['/guides', '/guides/unknown', '/guides/node-basics?from=%2Fguides', '/guides/node-basics?', '/guides/node-basics#', '/guides/%6eode-basics', '//evil.test/guides/node-basics']) assert.equal(model.searchResultHref(value, target), value);
  assert.equal(model.getSearchGuideReturn('node-basics', new URL(href, 'https://osey.app').search), target);
  for (const query of ['from=%2Fsearch&from=%2Fsearch', '%66rom=%2Fsearch', 'from=%2Fsearch&%66rom=%2Fsearch', 'from=%252Fsearch', 'from=%2Fen%2Fsearch', 'from=%2Fsearch&reading_origin=academy', 'from=%2Fsearch&learning=node', 'from=https%3A%2F%2Fevil.test', 'from=%2Fsearch%3Fq%3Da%26q%3Db', 'from=%FF']) assert.equal(model.getSearchGuideReturn('node-basics', query), null, query);
  assert.equal(model.getSearchGuideReturn('unknown', '?from=%2Fsearch'), null);
});

test('native Back restores only its own exact result and entry while preserving Next history keys', async t => {
  const f = await fixture(t);
  f.model.rememberSearchPosition(selected);
  assert.equal(f.history.state.marker, 'preserve');
  assert.deepEqual(f.history.state.__PRIVATE_NEXTJS_INTERNALS_TREE, { tree: ['original'] });
  assert.equal(f.model.takeSearchRestore(target, candidates), null, 'outgoing recording alone must not move focus');
  f.navigate(href); f.pop();
  assert.equal(f.model.takeSearchRestore(target, candidates), null, 'a detail entry does not activate list restoration');
  f.navigate(target); f.pop();
  assert.deepEqual(f.model.takeSearchRestore(target, candidates), selected);
  assert.equal(f.model.takeSearchRestore(target, candidates), null, 'consume the pending action once');
  assert.equal(f.history.state.marker, 'preserve');
});

test('stale, changed-query and forged-result records cannot hijack another search visit', async t => {
  const f = await fixture(t);
  f.model.rememberSearchPosition(selected);
  f.navigate('/search?q=wallet'); f.pop();
  assert.equal(f.model.takeSearchRestore('/search?q=wallet', candidates), null);
  f.navigate(target); f.pop();
  assert.equal(f.model.takeSearchRestore(target, [{ id: selected.id, href: '/guides/wallet-check' }]), null);
  f.model.rememberSearchPosition(selected); f.pop();
  assert.equal(f.model.takeSearchRestore('/search?q=new', candidates), null);
  assert.equal(f.model.takeSearchRestore(target, candidates), null, 'a mismatched ready list consumes the stale pending action');
});

test('native Back restores the precise reading or video action rather than its parent result', async t => {
  const f = await fixture(t);
  for (const [id, href] of [['search-page-result-lesson-01', '/academy/01#video-01'], ['search-page-result-lesson-01-reading', '/academy/01#lesson-summary'], ['search-page-result-lesson-01-video', '/academy/01#video-01'], ['search-page-result-faq-1', '/support#faq-1'], ['search-page-result-page-about', '/about']]) {
    const selection = { ...selected, id, href };
    f.model.rememberSearchPosition(selection); f.pop();
    assert.deepEqual(f.model.takeSearchRestore(target, [{ id, href }]), selection);
  }
});

test('a retired duplicate reading or video action restores its matching main result only', async t => {
  const f = await fixture(t);
  for (const [action, href] of [['reading', '/academy/01#lesson-summary'], ['video', '/academy/01#video-01']]) {
    const selection = { ...selected, id: `search-page-result-lesson-01-${action}`, href };
    f.model.rememberSearchPosition(selection); f.pop();
    assert.deepEqual(f.model.takeSearchRestore(target, [{ id: 'search-page-result-lesson-01', href }]), { ...selection, id: 'search-page-result-lesson-01' });
    f.model.rememberSearchPosition(selection); f.pop();
    assert.equal(f.model.takeSearchRestore(target, [{ id: 'search-page-result-lesson-01', href: '/academy/02#video-06' }, { id: 'search-page-result-lesson-02', href }]), null, 'same parent and exact destination are both required');
  }
});

test('explicit return requires its matching guide origin and degrades safely after reload or a new tab', async t => {
  const f = await fixture(t);
  f.model.rememberSearchPosition(selected); f.navigate(href);
  f.model.requestSearchRestore('node-basics', f.location.search);
  f.navigate(target);
  assert.deepEqual(f.model.takeSearchRestore(target, candidates), selected);
  f.navigate('/guides/wallet-check?from=%2Fsearch');
  f.model.requestSearchRestore('node-basics', f.location.search);
  assert.equal(f.model.takeSearchRestore('/search', []), null, 'a different detail cannot request the old result');
  f.navigate('/guides/node-basics?from=%2Fsearch%3Fq%3Dwallet');
  f.model.requestSearchRestore('node-basics', f.location.search); f.navigate('/search?q=wallet');
  assert.deepEqual(f.model.takeSearchRestore('/search?q=wallet', []), { target: '/search?q=wallet', id: null }, 'missing selected guide uses result status focus');
  const fresh: Model = await import(`../src/lib/search-return.ts?search-fresh=${++instance}`);
  f.navigate(href); fresh.requestSearchRestore('node-basics', f.location.search); f.navigate(target);
  assert.deepEqual(fresh.takeSearchRestore(target, candidates), { target, id: selected.id, href }, 'new-tab return locates the matching guide without old storage or coordinates');
});

test('invalid coordinates and storage-disabled history never throw or produce pending focus', async t => {
  const f = await fixture(t);
  for (const value of [{ ...selected, scrollY: -1 }, { ...selected, offset: Infinity }, { ...selected, href: 'https://evil.test' }, { ...selected, id: 'bad[]' }]) {
    f.model.rememberSearchPosition(value); f.pop();
    assert.equal(f.model.takeSearchRestore(target, candidates), null);
  }
  f.history.replaceState = () => { throw new DOMException('Blocked', 'SecurityError'); };
  assert.doesNotThrow(() => f.model.rememberSearchPosition(selected));
});

test('the installed seven-locale compiler keeps strict current-language search and guide routes', async () => {
  const swc = require('next/dist/build/swc'); await swc.loadBindings();
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const file = 'src/lib/search-return.ts';
    const source = translateSource(readFileSync(path.join(root, file), 'utf8'), { locale, file, dictionary: {} });
    const { code } = swc.transformSync(source, { filename: file, jsc: { parser: { syntax: 'typescript' }, target: 'es2022' }, module: { type: 'commonjs' } });
    const module = { exports: {} as Model };
    vm.runInNewContext(code, { module, exports: module.exports, URL, URLSearchParams, require: (id: string) => id.endsWith('search-origin.ts') ? require('../src/i18n/search-origin.ts') : id.endsWith('osey-game.ts') ? require('../src/i18n/osey-game.ts') : require(id) });
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const result = module.exports.searchResultHref(`${prefix}/guides/node-basics`, `${prefix}/search?q=node&shown=48`);
    assert.equal(result, `${prefix}/guides/node-basics?${new URLSearchParams({ from: `${prefix}/search?q=node&shown=48` })}`);
    assert.equal(module.exports.getSearchGuideReturn('node-basics', new URL(result, 'https://osey.app').search), `${prefix}/search?q=node&shown=48`);
    for (const destination of ['/academy/05#lesson-summary', '/academy/02#video-06', '/academy/06#video-05-1', '/academy/08#stockfi-update', '/academy/bitcoin/wallets-and-keys#bitcoin-summary', '/academy/bitcoin/topics/utxo-and-privacy#topic-summary', '/support#qa-node-price-supply']) {
      const [pathname, fragment] = destination.split('#');
      const expected = `${prefix}${pathname}?${new URLSearchParams({ from: `${prefix}/search?q=node&shown=48` })}#${fragment}`;
      assert.equal(module.exports.searchResultHref(`${prefix}${destination}`, `${prefix}/search?q=node&shown=48`), expected);
      const detailURL = new URL(expected, 'https://osey.app');
      assert.equal(module.exports.getSearchDetailReturn(detailURL.pathname, detailURL.search, detailURL.hash)?.target, `${prefix}/search?q=node&shown=48`);
      assert.equal(module.exports.getSearchDetailReturn(detailURL.pathname, '?from=' + encodeURIComponent(`${locale === 'ko' ? '/en' : ''}/search?q=node`), detailURL.hash), null);
    }
    assert.equal(module.exports.getSearchReturnTarget(`${prefix}/guides?q=node`), null);
    assert.equal(module.exports.getSearchReturnTarget(`${locale === 'ko' ? '/en' : ''}/search?q=node`), null);
  }
});

test('consumed Back selection cannot rewind a later unrelated return to that same search entry', async t => {
  const f = await fixture(t);
  f.model.rememberSearchPosition(selected); f.pop();
  assert.deepEqual(f.model.takeSearchRestore(target, candidates), selected);
  f.navigate('/about'); f.pop();
  f.navigate(target); f.pop();
  assert.equal(f.model.takeSearchRestore(target, candidates), null, 'the previous result choice was consumed before the unrelated navigation');
  assert.equal(f.history.state.marker, 'preserve');
  assert.deepEqual(f.history.state.__PRIVATE_NEXTJS_INTERNALS_TREE, { tree: ['original'] });
});


test('restoration waits for the URL query and expanded window before consuming the selected result', async t => {
  const f = await fixture(t);
  f.model.rememberSearchPosition(selected); f.pop();
  const source = stripTypeScriptTypes(readFileSync(new URL('../src/components/search-result-restore.tsx', import.meta.url), 'utf8')).replace(/^import .*;\s*$/gm, '').replace(/^export /gm, '');
  const load = new Function('useEffect', 'useSyncExternalStore', 'usePathname', 'getSearchReturnTarget', 'takeSearchRestore', 'subscribeSearchRestore', 'searchRestoreSnapshot', 'searchRestoreServerSnapshot', 'searchResultWindow', 'window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame', `${source}\nreturn SearchResultRestore;`);
  const frames = new Map<number, () => void>(); let frame = 0;
  const main = { id: 'main-content' }, body = {}, input = { value: '노드', getClientRects: () => [{}] };
  const document = { body, documentElement: {}, activeElement: main as { id: string }, querySelectorAll: () => visible,
    getElementById(id: string) { return id === 'search-page-query' ? input : id === selected.id ? result : null; },
    addEventListener() {}, removeEventListener() {},
  };
  const result = { id: selected.id, getAttribute: () => href, getBoundingClientRect: () => ({ top: 310 }), focus() { document.activeElement = result; } };
  let visible: (typeof result)[] = [];
  const browser = { ...f.browser, scrollY: 1250, scrollTo() {}, removeEventListener() {}, location: { ...f.location, href: `https://osey.app${target}` } };
  const restore = load((effect: () => void) => effect(), (_subscribe: unknown, snapshot: () => unknown) => snapshot(), () => '/search', f.model.getSearchReturnTarget, f.model.takeSearchRestore, f.model.subscribeSearchRestore, f.model.searchRestoreSnapshot, f.model.searchRestoreServerSnapshot, searchResultWindow, browser, document,
    (callback: () => void) => { frames.set(++frame, callback); return frame; }, (id: number) => frames.delete(id));
  restore({ ready: true, query: 'wallet', shown: 24 });
  visible = [result];
  restore({ ready: true, query: '노드', shown: 48 });
  for (let i = 0; i < 2; i++) { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback()); }
  assert.equal(document.activeElement.id, selected.id, 'stale first props must not consume the return before the correct results render');
});

test('a retained search component reactivates restoration after Back with unchanged query and window', async t => {
  const f = await fixture(t);
  const source = stripTypeScriptTypes(readFileSync(new URL('../src/components/search-result-restore.tsx', import.meta.url), 'utf8')).replace(/^import .*;\s*$/gm, '').replace(/^export /gm, '');
  const load = new Function('useEffect', 'useSyncExternalStore', 'usePathname', 'getSearchReturnTarget', 'takeSearchRestore', 'subscribeSearchRestore', 'searchRestoreSnapshot', 'searchRestoreServerSnapshot', 'searchResultWindow', 'window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame', `${source}\nreturn SearchResultRestore;`);
  const frames = new Map<number, () => void>(); let frame = 0;
  let committedPath = '/search', visible = true;
  const main = { id: 'main-content' }, body = {}, input = { value: '노드', getClientRects: () => visible ? [{}] : [] };
  const document = { body, documentElement: {}, activeElement: main as { id: string }, querySelectorAll: () => [result],
    getElementById(id: string) { return id === 'search-page-query' ? input : id === selected.id ? result : null; },
    addEventListener() {}, removeEventListener() {},
  };
  const result = { id: selected.id, getAttribute: () => href, getBoundingClientRect: () => ({ top: 310 }), focus() { document.activeElement = result; } };
  const browser = { ...f.browser, scrollY: 1250, scrollTo() {}, removeEventListener() {}, location: { ...f.location, href: `https://osey.app${target}` } };
  let deps: readonly unknown[] = [], cleanup: (() => void) | undefined;
  const effect = (run: () => (() => void) | undefined, next: readonly unknown[]) => {
    if (deps.length === next.length && next.every((value, i) => Object.is(value, deps[i]))) return;
    cleanup?.(); deps = next; cleanup = run();
  };
  const dynamic = f.model as unknown as Record<string, (() => unknown) | undefined>;
  const restore = load(effect, (_subscribe: unknown, snapshot: () => unknown) => snapshot(), () => committedPath, f.model.getSearchReturnTarget, f.model.takeSearchRestore,
    dynamic.subscribeSearchRestore, dynamic.searchRestoreSnapshot, dynamic.searchRestoreServerSnapshot, searchResultWindow, browser, document,
    (callback: () => void) => { frames.set(++frame, callback); return frame; }, (id: number) => frames.delete(id));
  restore({ ready: true, query: '노드', shown: 48 });
  f.model.rememberSearchPosition(selected);
  f.navigate(href); committedPath = '/guides/node-basics'; visible = false;
  f.navigate(target); f.pop();
  restore({ ready: true, query: '노드', shown: 48 });
  assert.equal(Object.hasOwn(f.history.state, 'oseySearchSelectionV1'), true, 'a pre-commit notification cannot consume hidden search DOM');
  committedPath = '/search'; visible = true;
  restore({ ready: true, query: '노드', shown: 48 });
  for (let i = 0; i < 2; i++) { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback()); }
  assert.equal(document.activeElement.id, selected.id, 'Back must invalidate the retained effect even when its URL-derived props are identical');
});


test('restore subscribers are cleaned up and the server snapshot never changes', async t => {
  const f = await fixture(t);
  let calls = 0;
  const unsubscribe = f.model.subscribeSearchRestore(() => { calls++; });
  f.model.rememberSearchPosition(selected); f.pop();
  assert.equal(calls, 1);
  const version = f.model.searchRestoreSnapshot();
  assert.ok(version > 0);
  assert.equal(f.model.searchRestoreServerSnapshot(), 0);
  unsubscribe(); f.pop();
  assert.equal(calls, 1, 'a retained component cleanup removes its notification');
  assert.ok(f.model.searchRestoreSnapshot() > version);
  assert.equal(f.model.searchRestoreServerSnapshot(), 0);
});


test('published detail results carry search origin before their exact reading, video, update, Bitcoin and FAQ fragments', async t => {
  const { model } = await fixture(t);
  for (const destination of ['/academy/01#lesson-summary', '/academy/02#video-06', '/academy/06#video-05-1', '/academy/08#stockfi-update', '/academy/bitcoin/wallets-and-keys#bitcoin-summary', '/academy/bitcoin/topics/utxo-and-privacy#topic-summary', '/support#qa-node-price-supply', '/support#faq-3']) {
    const [pathname, fragment] = destination.split('#');
    const expected = `${pathname}?from=%2Fsearch%3Fq%3D%25EB%2585%25B8%25EB%2593%259C%26shown%3D48#${fragment}`;
    assert.equal(model.searchResultHref(destination, target), expected, destination);
  }
  for (const destination of ['/academy/02#video-02', '/academy/02#video-06 ', '/academy/05#video-05', '/academy/06#video-05-2', '/academy/08#unknown-update', '/academy/bitcoin/unknown#bitcoin-summary', '/academy/bitcoin/topics/unknown#topic-summary', '/support#faq-1', '/support#qa-missing', '/support#inquiry', '/about', '/academy/bitcoin']) assert.equal(model.searchResultHref(destination, target), destination, destination);
});

test('general detail return descriptor validates literal current-language origin and exact published fragment', async t => {
  const { model } = await fixture(t);
  assert.equal(typeof model.getSearchDetailReturn, 'function');
  assert.deepEqual(model.getSearchDetailReturn('/academy/06', '?from=%2Fsearch%3Fq%3DVIP%26shown%3D48', '#video-05-1'), {
    target: '/search?q=VIP&shown=48', href: '/academy/06?from=%2Fsearch%3Fq%3DVIP%26shown%3D48#video-05-1',
    resultIds: ['search-page-result-video-06-1', 'search-page-result-video-06-1-video'],
  });
  for (const [pathname, query, hash] of [
    ['/academy/06', '?from=%2Fsearch', '#video-06'], ['/support', '?from=%2Fsearch', '#inquiry'], ['/support', '?from=%2Fsearch', '#faq-1'],
    ['/academy/01', '?%66rom=%2Fsearch', '#lesson-summary'], ['/academy/01', '?from=%2Fsearch&from=%2Fsearch', '#lesson-summary'],
    ['/academy/01', '?from=%2Fsearch&%66rom=%2Fsearch', '#lesson-summary'], ['/academy/01', '?from=%2Fsearch&learning=overview', '#lesson-summary'],
    ['/academy/01', '?from=%2Fen%2Fsearch', '#lesson-summary'], ['/academy/01', '?from=%2Fsearch%3F%2571%3Dx', '#lesson-summary'],
    ['/academy/01', '?from=%2Fsearch', '#%6cesson-summary'], ['/academy/../academy/01', '?from=%2Fsearch', '#lesson-summary'],
  ]) assert.equal(model.getSearchDetailReturn(pathname, query, hash), null, `${pathname}${query}${hash}`);
});

test('explicit generalized returns retain exact same-tab main or companion action and use matching hrefs after reload', async t => {
  const f = await fixture(t);
  assert.equal(typeof f.model.requestSearchDetailRestore, 'function');
  const detail = '/academy/05?from=%2Fsearch%3Fq%3D%25EB%2585%25B8%25EB%2593%259C%26shown%3D48#video-02';
  for (const id of ['search-page-result-lesson-05', 'search-page-result-lesson-05-video']) {
    const selection = { ...selected, id, href: detail };
    f.navigate(target); f.model.rememberSearchPosition(selection); f.navigate(detail);
    f.model.requestSearchDetailRestore(f.location.pathname, f.location.search, f.location.hash); f.navigate(target);
    assert.deepEqual(f.model.takeSearchRestore(target, [{ id, href: detail }]), selection);
  }
  const fresh: Model = await import(`../src/lib/search-return.ts?search-detail-fresh=${++instance}`);
  f.navigate(detail); fresh.requestSearchDetailRestore(f.location.pathname, f.location.search, f.location.hash); f.navigate(target);
  assert.deepEqual(fresh.takeSearchRestore(target, [{ id: 'search-page-result-lesson-05-video', href: detail }]), { target, id: 'search-page-result-lesson-05-video', href: detail });
  f.navigate(detail); fresh.requestSearchDetailRestore(f.location.pathname, f.location.search, f.location.hash); f.navigate(target);
  assert.deepEqual(fresh.takeSearchRestore(target, [{ id: 'search-page-result-lesson-05', href: detail.replace('#video-02', '#lesson-summary') }, { id: 'search-page-result-lesson-02-video', href: detail }]), { target, id: null });
  f.navigate('/academy/02?from=%2Fsearch#video-06'); fresh.requestSearchDetailRestore('/academy/05', '?from=%2Fsearch', '#video-02'); f.navigate('/search');
  assert.equal(fresh.takeSearchRestore('/search', []), null, 'a stale detail component cannot request a different current lesson');
});


test('the compact publication validator matches every actual indexed guide, reading, video, update, Bitcoin and canonical FAQ identity', async t => {
  const f = await fixture(t);
  const guides = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
  const index = createSearchIndex({ guides, lessons, faqs, bitcoinLessons, bitcoinResources, bitcoinStudyGuides });
  for (const item of index.filter(item => !item.id.startsWith('page-'))) {
    for (const [action, destination] of [['', item.href], ['-reading', item.readingHref], ['-video', item.videoHref]]) {
      if (!destination) continue;
      const url = new URL(f.model.searchResultHref(destination, target), 'https://osey.app');
      const descriptor = f.model.getSearchDetailReturn(url.pathname, url.search, url.hash);
      assert.equal(descriptor?.target, target, `${item.id}${action}: ${destination}`);
      const id = `search-page-result-${item.id}${action}`;
      assert.ok(descriptor!.resultIds.includes(id), id);
      const actualHref = url.pathname + url.search + url.hash;
      const selection = { ...selected, id, href: actualHref };
      f.navigate(target); f.model.rememberSearchPosition(selection); f.navigate(actualHref);
      f.model.requestSearchDetailRestore(url.pathname, url.search, url.hash); f.navigate(target);
      assert.deepEqual(f.model.takeSearchRestore(target, [{ id, href: actualHref }]), selection, `${id} retains exact same-tab action`);
    }
  }
});

test('guide TOC changes keep the original guide result and exact coordinates on explicit return', async t => {
  const f = await fixture(t);
  f.model.rememberSearchPosition(selected); f.navigate(href + '#section-2');
  assert.equal(f.model.getSearchDetailReturn(f.location.pathname, f.location.search, f.location.hash)?.href, href);
  f.model.requestSearchRestore('node-basics', f.location.search); f.navigate(target);
  assert.deepEqual(f.model.takeSearchRestore(target, candidates), selected);
});

test('fresh detail returns use only the exact current published result and expose status fallback when translation has no match', async t => {
  const f = await fixture(t);
  for (const [destination, id] of [
    ['/academy/05#lesson-summary', 'lesson-05-reading'], ['/academy/02#video-06', 'lesson-02-video'], ['/academy/06#video-05-1', 'video-06-1'],
    ['/academy/08#stockfi-update', 'lesson-08-stockfi-update'], ['/academy/bitcoin/wallets-and-keys#bitcoin-summary', 'btc-wallets-and-keys-reading'],
    ['/academy/bitcoin/topics/utxo-and-privacy#topic-summary', 'btc-topic-utxo-and-privacy-reading'], ['/support#qa-node-price-supply', 'qa-node-price-supply'],
  ]) {
    const actualHref = f.model.searchResultHref(destination, target);
    f.navigate(actualHref); f.model.requestSearchDetailRestore(f.location.pathname, f.location.search, f.location.hash); f.navigate(target);
    assert.deepEqual(f.model.takeSearchRestore(target, [{ id: 'search-page-result-' + id, href: actualHref }]), { target, id: 'search-page-result-' + id, href: actualHref });
    f.navigate(actualHref); f.model.requestSearchDetailRestore(f.location.pathname, f.location.search, f.location.hash); f.navigate(target);
    assert.deepEqual(f.model.takeSearchRestore(target, []), { target, id: null });
  }
});

test('standalone game recording accepts only its exact current-language result identity', async t => {
  const f = await fixture(t);
  f.navigate('/search?q=game');
  const game = { id: 'search-page-result-page-game', href: '/game?lang=ko', target: '/search?q=game', scrollY: 640, offset: 180 };
  f.model.rememberSearchPosition(game);
  assert.deepEqual(f.history.state.oseySearchSelectionV1, game);
  assert.deepEqual(f.history.state.__PRIVATE_NEXTJS_INTERNALS_TREE, { tree: ['original'] });
  for (const change of [
    { id: 'search-page-result-page-about' }, { href: '/game?lang=en' }, { href: '/game?lang=ko&from=%2Fsearch' },
    { href: '/game?lang=ko#player' }, { href: '/game/?lang=ko' }, { href: '//evil.test/game?lang=ko' },
  ]) {
    delete f.history.state.oseySearchSelectionV1;
    f.model.rememberSearchPosition({ ...game, ...change });
    assert.equal(f.history.state.oseySearchSelectionV1, undefined, JSON.stringify(change));
  }
});

test('cold full-document Back recovers the game result once while ordinary load and refresh do not', async t => {
  const f = await fixture(t);
  f.navigate('/search?q=game');
  const game = { id: 'search-page-result-page-game', href: '/game?lang=ko', target: '/search?q=game', scrollY: 640, offset: 180 };
  for (const navigationType of ['navigate', 'reload', 'back_forward']) {
    f.history.state.oseySearchSelectionV1 = game;
    Object.assign(f.browser, { performance: { getEntriesByType: () => [{ type: navigationType }] } });
    const fresh: Model = await import(`../src/lib/search-return.ts?game-cold=${++instance}`);
    const unsubscribe = fresh.subscribeSearchRestore(() => {});
    const restored = fresh.takeSearchRestore(game.target, [{ id: game.id, href: game.href }]);
    assert.deepEqual(restored, navigationType === 'back_forward' ? game : null, navigationType);
    assert.equal(fresh.takeSearchRestore(game.target, [{ id: game.id, href: game.href }]), null, 'A consumed marker cannot refocus a later visit');
    assert.equal(f.history.state.marker, 'preserve');
    unsubscribe();
  }
});

test('persisted pageshow restores only a saved exact game result and leaves regular search returns unchanged', async t => {
  const f = await fixture(t);
  f.navigate('/search?q=game');
  const game = { id: 'search-page-result-page-game', href: '/game?lang=ko', target: '/search?q=game', scrollY: 640, offset: 180 };
  const unsubscribe = f.model.subscribeSearchRestore(() => {});
  f.history.state.oseySearchSelectionV1 = game;
  const pageshow = f.listeners.get('pageshow') as ((event: { persisted: boolean }) => void) | undefined;
  pageshow?.({ persisted: false });
  assert.equal(f.model.takeSearchRestore(game.target, [{ id: game.id, href: game.href }]), null);
  pageshow?.({ persisted: true });
  assert.deepEqual(f.model.takeSearchRestore(game.target, [{ id: game.id, href: game.href }]), game);
  pageshow?.({ persisted: true });
  assert.equal(f.model.takeSearchRestore(game.target, [{ id: game.id, href: game.href }]), null);
  f.navigate(target); f.history.state.oseySearchSelectionV1 = selected;
  pageshow?.({ persisted: true });
  assert.equal(f.model.takeSearchRestore(target, candidates), null, 'Existing same-document detail returns still require their own popstate or explicit action');
  unsubscribe();
});

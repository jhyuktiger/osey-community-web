import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { translateSource } from '../scripts/localize-source.mjs';
import type { SearchPosition } from '../src/lib/search-return.ts';

type Model = typeof import('../src/lib/search-return.ts');
type BrowserEvent = { state?: Record<string, unknown>; persisted?: boolean };
const require = createRequire(import.meta.url);
const key = 'oseySearchSelectionV1';
async function fixture(locale = 'ko', navigationType = 'navigate', beach = false) {
  const prefix = locale === 'ko' ? '' : '/' + locale;
  const target = prefix + '/search?q=' + (beach ? 'beach' : 'game') + '&shown=48';
  const selection: SearchPosition = { id: beach ? 'search-page-result-page-moonlight' : 'search-page-result-page-game', href: beach ? '/sea' : '/game?lang=' + (locale === 'zh-CN' ? 'zh' : locale), target, scrollY: 640, offset: 180 };
  let address = new URL(target, 'https://osey.app');
  const listeners = new Map<string, Set<(event: BrowserEvent) => void>>();
  const history = { state: { __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: { preserve: true }, independent: 'keep' } as Record<string, unknown>,
    replaceState(state: Record<string, unknown>) { this.state = state; } };
  const location = { get pathname() { return address.pathname; }, get search() { return address.search; }, get hash() { return address.hash; }, get href() { return address.href; } };
  const browser = { location, history, performance: { getEntriesByType: () => [{ type: navigationType }] },
    addEventListener(name: string, listener: (event: BrowserEvent) => void) { const set = listeners.get(name) || new Set(); set.add(listener); listeners.set(name, set); } };
  const swc = require('next/dist/build/swc'); await swc.loadBindings();
  const file = 'src/lib/search-return.ts';
  const source = translateSource(readFileSync(new URL('../' + file, import.meta.url), 'utf8'), { locale, file, dictionary: {} });
  const { code } = swc.transformSync(source, { filename: file, jsc: { parser: { syntax: 'typescript' }, target: 'es2022' }, module: { type: 'commonjs' } });
  const module = { exports: {} as Model };
  vm.runInNewContext(code, { module, exports: module.exports, URL, URLSearchParams, window: browser,
    require: (id: string) => id.startsWith('../i18n/') ? require('../src/' + id.slice(3)) : require(id) });
  const model = module.exports;
  return { model, selection, history,
    navigate(url: string) { address = new URL(url, address); },
    dispatch(type: string, event: BrowserEvent = {}) { for (const listener of listeners.get(type) || []) listener(event); },
    pop() { for (const listener of listeners.get('popstate') || []) listener({ state: history.state }); },
    take(candidates = [{ id: selection.id, href: selection.href }]) { return model.takeSearchRestore(selection.target, candidates); },
  };
}

test('all seven search modules record only the exact game result with their own canonical language', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const f = await fixture(locale);
    f.model.rememberSearchPosition(f.selection);
    assert.equal(JSON.stringify(f.history.state[key]), JSON.stringify(f.selection), locale);
    assert.deepEqual(f.history.state.__PRIVATE_NEXTJS_INTERNALS_TREE, { preserve: true });
    for (const change of [
      { id: 'search-page-result-page-about' }, { href: '/about' }, { href: '/game?lang=' + (locale === 'en' ? 'ko' : 'en') },
      { href: f.selection.href + '&lang=ko' }, { href: f.selection.href + '&from=%2Fsearch' }, { href: f.selection.href + '#player' },
      { href: 'https://osey.app' + f.selection.href }, { href: '//evil.test' + f.selection.href },
      { target: f.selection.target + '&q=forged' }, { target: f.selection.target.replace('game', 'new') },
      { scrollY: NaN }, { scrollY: Infinity }, { offset: NaN }, { offset: 10001 },
    ]) {
      delete f.history.state[key]; f.model.rememberSearchPosition({ ...f.selection, ...change });
      assert.equal(f.history.state[key], undefined, locale + ' ' + JSON.stringify(change));
    }
    assert.equal(f.model.searchResultHref(f.selection.href, f.selection.target), f.selection.href);
    assert.equal(f.model.getSearchDetailReturn('/game', new URL(f.selection.href, 'https://osey.app').search, ''), null);
  }
});

test('a cold document Back bootstraps one game result and consumes only its history marker', async () => {
  const f = await fixture('en', 'back_forward');
  f.history.state[key] = f.selection;
  let updates = 0;
  const unsubscribe = f.model.subscribeSearchRestore(() => updates++);
  assert.ok(updates > 0);
  f.dispatch('pageshow', { persisted: true }); f.pop();
  assert.equal(JSON.stringify(f.take()), JSON.stringify(f.selection));
  assert.equal(f.history.state[key], undefined);
  assert.equal(f.history.state.independent, 'keep');
  assert.deepEqual(f.history.state.__PRIVATE_NEXTJS_INTERNALS_TREE, { preserve: true });
  f.dispatch('pageshow', { persisted: true }); f.pop();
  assert.equal(f.take(), null, 'pageshow and popstate cannot focus the consumed result twice');
  unsubscribe(); const second = f.model.subscribeSearchRestore(() => updates++);
  assert.equal(f.take(), null, 'resubscribing cannot bootstrap a consumed marker'); second();
});

test('all seven search modules retain the exact Moonlight Beach position for one cold Back', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const f = await fixture(locale, 'back_forward', true);
    for (const change of [{ id: 'search-page-result-page-about' }, { href: '/sea/' }, { href: '/sea?lang=en' }, { href: '/sea#beach' }, { href: '/en/sea' }, { href: '/academy' }, { href: 'https://osey.app/sea' }]) {
      f.model.rememberSearchPosition({ ...f.selection, ...change });
      assert.equal(f.history.state[key], undefined, locale + ' ' + JSON.stringify(change));
    }
    f.model.rememberSearchPosition(f.selection);
    assert.equal(JSON.stringify(f.history.state[key]), JSON.stringify(f.selection));
    const unsubscribe = f.model.subscribeSearchRestore(() => {});
    assert.equal(JSON.stringify(f.take()), JSON.stringify(f.selection));
    f.dispatch('pageshow', { persisted: true }); f.pop();
    assert.equal(f.take(), null);
    assert.equal(f.model.searchResultHref(f.selection.href, f.selection.target), '/sea');
    unsubscribe();
  }
});

test('reload, ordinary entry, forged state and another query cannot trigger cold game focus', async () => {
  for (const type of ['reload', 'navigate']) {
    const f = await fixture('ko', type); f.history.state[key] = f.selection;
    const unsubscribe = f.model.subscribeSearchRestore(() => {});
    assert.equal(f.take(), null, type); f.dispatch('pageshow', { persisted: false }); assert.equal(f.take(), null); unsubscribe();
  }
  for (const change of [{ href: '/game?lang=en' }, { id: 'search-page-result-other-game' }, { scrollY: NaN }, { offset: Infinity }, { target: '/search?q=game&q=other' }]) {
    const f = await fixture('ko', 'back_forward'); f.history.state[key] = { ...f.selection, ...change };
    const unsubscribe = f.model.subscribeSearchRestore(() => {}); f.dispatch('pageshow', { persisted: true });
    assert.equal(f.take(), null, JSON.stringify(change)); unsubscribe();
  }
  const f = await fixture('ko', 'back_forward'); f.history.state[key] = f.selection; f.navigate('/search?q=new');
  const unsubscribe = f.model.subscribeSearchRestore(() => {}); assert.equal(f.take(), null); unsubscribe();
});

test('persisted pageshow restores games only while ordinary detail popstate behavior stays intact', async () => {
  const f = await fixture(); const unsubscribe = f.model.subscribeSearchRestore(() => {});
  f.history.state[key] = f.selection; f.dispatch('pageshow', { persisted: true });
  assert.equal(JSON.stringify(f.take()), JSON.stringify(f.selection));
  const guide = { ...f.selection, id: 'search-page-result-guide-node-basics', href: '/guides/node-basics' };
  f.history.state[key] = guide; f.dispatch('pageshow', { persisted: true });
  assert.equal(f.model.takeSearchRestore(guide.target, [guide]), null);
  f.pop(); assert.equal(JSON.stringify(f.model.takeSearchRestore(guide.target, [guide])), JSON.stringify(guide));
  unsubscribe();
});

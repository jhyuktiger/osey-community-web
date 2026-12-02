import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { SEARCH_RETURN_KEY } from '../src/lib/global-search-return.ts';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');

async function fixture(navigationType = 'navigate', snapshotChange: Record<string, unknown> = {}) {
  const swc = require('next/dist/build/swc'); await swc.loadBindings();
  const file = 'src/components/global-search.tsx';
  const source = readFileSync(path.join(root, file), 'utf8');
  const { code } = swc.transformSync(source, { filename: file, jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const add = (name: string, callback: (event: unknown) => void) => { const values = listeners.get(name) || new Set(); values.add(callback); listeners.set(name, values); };
  const remove = (name: string, callback: (event: unknown) => void) => listeners.get(name)?.delete(callback);
  const timers = new Map<number, () => void>(), frames: (() => void)[] = [], effects: (() => (() => void) | void)[] = [], state: unknown[] = [];
  let timer = 0, ref = 0, hook = 0, opens = 0, catalogLoads = 0;
  const snapshot = { url: '/guides', query: 'game', selectedId: 'page-game', scroll: 81, ...snapshotChange };
  const history = { state: { independent: 'preserve', __NA: true, [SEARCH_RETURN_KEY]: snapshot } as Record<string, unknown>, replaceState(value: Record<string, unknown>) { this.state = value; } };
  const document = { body: { style: { overflow: '' } }, documentElement: {}, activeElement: null as unknown,
    addEventListener: add, removeEventListener: remove, getElementById: () => null };
  document.activeElement = document.body;
  const dialog = { open: false, dataset: {} as Record<string, string>, showModal() { this.open = true; }, close() { this.open = false; }, contains: () => false };
  const input = { focus() { document.activeElement = input; } };
  const results = { scrollTop: 0, scrollTo({ top }: { top: number }) { this.scrollTop = top; } };
  const refs = [dialog, { focus() {} }, null, input, results];
  const performance = { now: () => 0, getEntriesByType: () => [{ type: navigationType }] };
  const browser = { history, performance, location: { pathname: '/guides', search: '', hash: '' }, addEventListener: add, removeEventListener: remove,
    setTimeout(callback: () => void) { timers.set(++timer, callback); return timer; }, clearTimeout(id: number) { timers.delete(id); } };
  const module = { exports: {} as { GlobalSearch: (props: { onOpen: () => void }) => unknown } };
  const requireView = (id: string): unknown => {
      if (id === 'react') return { useRef: (initial: unknown) => ({ current: ref < refs.length ? refs[ref++] : (ref++, initial) }),
        useState: (initial: unknown) => { const index = hook++; state[index] = initial; return [initial, (value: unknown) => { state[index] = value; }]; }, useEffect: (effect: () => void) => effects.push(effect) };
      if (id === 'next/navigation') return { usePathname: () => '/guides' };
      if (id === '@/data/content') return { faqs: [], guides: [] };
      if (id === '@/data/academy') return { lessons: [] };
      if (id === '@/data/bitcoin-academy') return { bitcoinLessons: [] };
      if (id === '@/data/bitcoin-study') return { bitcoinStudyGuides: [], bitcoinAllSources: [] };
      if (id === './global-search-catalog') {
        catalogLoads++;
        const catalog = { exports: {} };
        const catalogFile = 'src/components/global-search-catalog.ts';
        const { code: catalogCode } = swc.transformSync(readFileSync(path.join(root, catalogFile), 'utf8'), { filename: catalogFile, jsc: { parser: { syntax: 'typescript' }, target: 'es2022' }, module: { type: 'commonjs' } });
        // Run the real lazy catalog/engine, retaining this fixture's original
        // page-only input. A generic component proxy cannot stand in for it.
        vm.runInNewContext(catalogCode, { module: catalog, exports: catalog.exports, require: requireView });
        return catalog.exports;
      }
      if (id.startsWith('@/lib/')) return require(path.join(root, 'src', id.slice(2) + '.ts'));
      if (id === '@/i18n/osey-game') return require('../src/i18n/osey-game.ts');
      if (id.endsWith('.css')) return {};
      if (id.startsWith('@/') || id.startsWith('./')) return new Proxy({}, { get: () => () => null });
      return require(id);
  };
  vm.runInNewContext(code, { module, exports: module.exports, URL, URLSearchParams, HTMLElement: class {}, CustomEvent: class {}, document, window: browser, performance,
    requestAnimationFrame: (callback: () => void) => { frames.push(callback); return frames.length; }, cancelAnimationFrame() {},
    require: requireView,
  });
  module.exports.GlobalSearch({ onOpen() { opens++; } });
  const cleanups = effects.map(effect => effect()).filter(Boolean) as (() => void)[];
  return {
    dialog, state, history, results, document, input,
    get opens() { return opens; },
    get catalogLoads() { return catalogLoads; },
    dispatch(name: string, event: unknown = {}) { for (const listener of [...listeners.get(name) || []]) listener(event); },
    async flush() {
      // Drain import()/loader continuations before the simulated browser timers.
      await new Promise(resolve => setImmediate(resolve));
      while (timers.size) { const pending = [...timers.values()]; timers.clear(); pending.forEach(callback => callback()); }
      while (frames.length) frames.shift()?.();
    },
    cleanup() { cleanups.forEach(callback => callback()); },
  };
}

test('cold document Back restores the saved game modal query, selected result and list position', async () => {
  const f = await fixture('back_forward');
  await f.flush();
  assert.equal(f.dialog.open, true);
  assert.equal(f.state[2], 'game');
  assert.equal(f.state[3], 0);
  assert.equal(f.results.scrollTop, 81);
  assert.equal(f.document.activeElement, f.input);
  assert.equal(f.catalogLoads, 1, 'a cold modal restore loads its catalog once');
  assert.equal(f.history.state.independent, 'preserve');
  f.cleanup();
});

test('cold document Back restores the Moonlight Beach search and rejects a stale beach result', async () => {
  const beach = await fixture('back_forward', { query: '달빛별모래', selectedId: 'page-moonlight' });
  await beach.flush();
  assert.equal(beach.dialog.open, true);
  assert.equal(beach.state[2], '달빛별모래');
  assert.equal(beach.results.scrollTop, 81);
  assert.equal(beach.document.activeElement, beach.input);
  beach.cleanup();
  const stale = await fixture('back_forward', { query: 'game', selectedId: 'page-moonlight' });
  await stale.flush();
  assert.equal(stale.dialog.open, false);
  stale.cleanup();
});

test('refresh and ordinary entry cannot reopen a stale game modal', async () => {
  for (const type of ['reload', 'navigate']) {
    const f = await fixture(type); await f.flush();
    assert.equal(f.dialog.open, false, type); assert.equal(f.opens, 0); assert.equal(f.catalogLoads, 0, 'ordinary entry does not request a catalog'); f.cleanup();
  }
});

test('persisted pageshow reopens a saved game modal and early reader input cancels a cold auto restore', async () => {
  const cached = await fixture();
  cached.dispatch('pageshow', { persisted: false }); await cached.flush(); assert.equal(cached.dialog.open, false);
  cached.dispatch('pageshow', { persisted: true }); await cached.flush(); assert.equal(cached.dialog.open, true); cached.cleanup();
  for (const event of ['pointerdown', 'keydown', 'wheel']) {
    const f = await fixture('back_forward'); f.dispatch(event); await f.flush();
    assert.equal(f.dialog.open, false, event); f.cleanup();
  }
});

test('a cold game modal restore rejects stale, malformed and other result snapshots', async () => {
  for (const change of [{ url: '/support' }, { selectedId: 'page-start', query: '' }, { selectedId: 'unknown' }, { query: 'x'.repeat(161) }, { scroll: Infinity }, { scroll: -1 }]) {
    const f = await fixture('back_forward', change); await f.flush();
    assert.equal(f.dialog.open, false, JSON.stringify(change)); f.cleanup();
  }
});

test('reader focus and component cleanup cancel pending document restoration', async () => {
  const focused = await fixture('back_forward');
  focused.document.activeElement = { id: 'reader-chosen-link' }; await focused.flush();
  assert.equal(focused.dialog.open, false);
  assert.equal(focused.history.state.independent, 'preserve'); focused.cleanup();
  const unmounted = await fixture('back_forward');
  unmounted.cleanup(); await unmounted.flush(); assert.equal(unmounted.dialog.open, false);
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import type { ReactElement } from 'react';
import { SEARCH_RETURN_KEY } from '../src/lib/global-search-return.ts';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
type View = ReactElement<Record<string, any>>;

async function openedDialog(kind: 'search' | 'language') {
  const swc = require('next/dist/build/swc'); await swc.loadBindings();
  const file = kind === 'search' ? 'src/components/global-search.tsx' : 'src/i18n/language-switcher.tsx';
  const name = kind === 'search' ? 'GlobalSearch' : 'LanguageSwitcher';
  const openIndex = kind === 'search' ? 1 : 2;
  const states: unknown[] = [], writes: Record<string, unknown>[] = [], timers: (() => void)[] = [];
  let stateIndex = 0, refIndex = 0, triggerFocus = 0;
  class Element {
    isConnected = true;
    getClientRects() { return [{}]; }
    focus() { document.activeElement = this; }
  }
  const input = new Element();
  const trigger = new Element();
  trigger.focus = () => { triggerFocus++; document.activeElement = trigger; };
  const removedOpener = new Element(); removedOpener.isConnected = false;
  const document = { activeElement: input as Element | object, body: {} };
  const native = { open: true, dataset: {}, contains: (element: unknown) => element === input,
    showModal() { this.open = true; }, close() { this.open = false; } };
  const history = { state: { independent: 'keep', [SEARCH_RETURN_KEY]: { url: '/', query: 'node', selectedId: 'page-nodes', scroll: 42 } } as Record<string, unknown>,
    replaceState(next: Record<string, unknown>) { writes.push(next); this.state = next; } };
  const refs = kind === 'search' ? [native, trigger, removedOpener, input, { scrollTo() {} }] : [{ open: false }, native, trigger];
  const module = { exports: {} as Record<string, (props: Record<string, unknown>) => View> };
  const { code } = swc.transformSync(readFileSync(path.join(root, file), 'utf8'), { filename: file,
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
  vm.runInNewContext(code, { module, exports: module.exports, URL, URLSearchParams, HTMLElement: Element, document,
    window: { history, setTimeout: (callback: () => void) => { timers.push(callback); } },
    require(id: string) {
      if (id === 'react') return { ...require('react'), useEffect() {},
        useRef: (initial: unknown) => ({ current: refIndex < refs.length ? refs[refIndex++] : (refIndex++, initial) }),
        useState: (initial: unknown) => { const index = stateIndex++; states[index] = index === openIndex ? true : initial; return [states[index], (next: unknown) => { states[index] = next; }]; },
      };
      if (id === 'next/navigation') return { usePathname: () => '/' };
      if (id.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => key }) };
      if (id === '@/lib/deferred-module' || id === '@/lib/global-search-return') return require(path.join(root, 'src', id.slice(2) + '.ts'));
      if (id === './locales') return require(path.join(root, 'src/i18n/locales.ts'));
      if (id === '@/i18n/document-link') return { __esModule: true, default: 'a' };
      if (id.startsWith('@/') || id.startsWith('.')) return new Proxy({}, { get: () => () => null });
      return require(id);
    },
  });
  const element = module.exports[name](kind === 'search' ? { onOpen() {} } : { locale: 'ko' });
  const find = (predicate: (element: View) => boolean): View | undefined => {
    const visit = (value: any): View | undefined => {
      if (Array.isArray(value)) return value.map(visit).find(Boolean);
      if (!value?.props) return;
      return predicate(value) ? value : visit(value.props.children);
    };
    return visit(element);
  };
  const dialog = find(element => element.type === 'dialog')!;
  assert.ok(dialog, 'Exercise the actual rendered native dialog handler');
  return { native, trigger, input, document, history, writes, timers, find, dialog,
    get open() { return states[openIndex]; }, get triggerFocus() { return triggerFocus; },
    closeNotification() { dialog.props.onClose({ currentTarget: native }); },
  };
}

test('an earlier queued search close cannot clear the reopened search or its return state and focus', async () => {
  const search = await openedDialog('search');
  const originalHistory = search.history.state;
  search.closeNotification();
  assert.equal(search.open, true);
  assert.equal(search.history.state, originalHistory);
  assert.equal(search.writes.length, 0);
  assert.equal(search.document.activeElement, search.input);
  assert.equal(search.triggerFocus, 0);
});

test('a genuine search close still clears open/return state and restores a removed opener fallback', async () => {
  const search = await openedDialog('search');
  search.native.open = false;
  search.closeNotification();
  assert.equal(search.open, false);
  assert.equal(search.history.state[SEARCH_RETURN_KEY], undefined);
  assert.equal(search.history.state.independent, 'keep');
  assert.equal(search.writes.length, 1);
  assert.equal(search.document.activeElement, search.trigger);
  assert.equal(search.triggerFocus, 1);
});

test('an earlier queued language close preserves the reopened sheet and its current focus', async () => {
  const language = await openedDialog('language');
  language.closeNotification();
  assert.equal(language.open, true);
  assert.equal(language.document.activeElement, language.input);
  assert.equal(language.triggerFocus, 0);
});

test('a genuine language close still clears sheet state and restores its trigger', async () => {
  const language = await openedDialog('language');
  language.native.open = false;
  language.closeNotification();
  assert.equal(language.open, false);
  assert.equal(language.document.activeElement, language.trigger);
  assert.equal(language.triggerFocus, 1);
});

test('a new search opening after accepted navigation owns its own IME and close cleanup', async () => {
  const search = await openedDialog('search');
  const field = search.find(element => element.props.id === 'global-search-input')!;
  field.props.onCompositionStart();
  search.dialog.props.onKeyDown({ key: 'Escape', code: 'Escape', nativeEvent: { isComposing: true } });
  // Accepted navigation closes the old dialog. Native focus departure also
  // blurs its input, while the old Escape's one-turn marker is still pending.
  search.find(element => Object.hasOwn(element.props, 'data-search-load-fallback'))!.props.onNavigate();
  field.props.onBlur();
  search.find(element => element.type === 'button' && element.props['aria-controls'] === 'global-search-dialog')!.props.onClick({ currentTarget: search.trigger });
  search.closeNotification();
  assert.equal(search.open, true);
  assert.equal(search.writes.length, 2, 'only the accepted departure and explicit new opening update history');
  let cancelPrevented = false;
  search.dialog.props.onCancel({ preventDefault() { cancelPrevented = true; } });
  search.native.open = false;
  search.closeNotification();
  assert.equal(search.open, false);
  assert.deepEqual({ cancelPrevented, historyWrites: search.writes.length }, { cancelPrevented: false, historyWrites: 3 },
    'the new opening must not inherit an old IME Escape or navigation-only close cleanup');
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { getAcademyReturnTarget, type AcademyListPosition } from '../src/lib/academy-return.ts';

const source = stripTypeScriptTypes(readFileSync(new URL('../src/components/academy-list-restore.tsx', import.meta.url), 'utf8'))
  .replace(/^import .*;\s*$/gm, '').replace(/^export /gm, '');
const loadRestore = new Function('useLayoutEffect', 'getAcademyReturnTarget', 'takeAcademyListRestore', 'window', 'document', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', `${source}\nreturn AcademyListRestore;`);

class FixtureElement {
  id: string;
  control: boolean;
  constructor(id = '', control = false) { this.id = id; this.control = control; }
  matches() { return this.control; }
}

function fixture(options: { hash?: string; pathname?: string; search?: string; ready?: boolean; align?: boolean; editing?: boolean; navigation?: string; saved?: AcademyListPosition } = {}) {
  const listeners = new Map<string, Set<() => void>>();
  const frames = new Map<number, () => void>();
  let nextFrame = 0;
  let cleanup: (() => void) | undefined;
  const scrolls: unknown[] = [];
  const focuses: unknown[] = [];
  const body = new FixtureElement();
  const main = new FixtureElement('main-content');
  const pageDocument = { body, activeElement: options.editing ? new FixtureElement('academy-search', true) : main,
    getElementById: (id: string) => headings.get(id) ?? null,
    querySelector: () => ({ getBoundingClientRect: () => ({ top: 312 }) }),
  };
  const headings = new Map(['curriculum-title', 'academy-published-videos-title'].map(id => {
    const element = Object.assign(new FixtureElement(id), {
      focus(options: unknown) { focuses.push(options); pageDocument.activeElement = element; },
      scrollIntoView(options: unknown) { scrolls.push({ id, options }); },
    });
    return [id, element] as const;
  }));
  const location = { pathname: options.pathname ?? '/academy', search: options.search ?? '', hash: options.hash ?? '#curriculum-title' };
  const browser = { location, scrollY: 1000, scrollTo: (options: unknown) => scrolls.push(options),
    addEventListener(name: string, listener: () => void) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name)!.add(listener); },
    removeEventListener(name: string, listener: () => void) { listeners.get(name)?.delete(listener); },
  };
  const restore = loadRestore((effect: () => (() => void) | undefined) => { cleanup = effect(); }, getAcademyReturnTarget, () => options.saved ?? null,
    browser, pageDocument, { getEntriesByType: () => [{ type: options.navigation ?? 'navigate' }] },
    (callback: () => void) => { frames.set(++nextFrame, callback); return nextFrame; }, (id: number) => frames.delete(id));
  restore({ ready: options.ready ?? true, alignInitialFragment: options.align ?? false });
  return { browser, location, pageDocument, main, scrolls, focuses,
    flush(count = 2) { for (let i = 0; i < count; i++) { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback()); } },
    event(name: string) { listeners.get(name)?.forEach(callback => callback()); },
    close() { cleanup?.(); },
    pending: () => frames.size,
    listening: () => [...listeners.values()].reduce((sum, callbacks) => sum + callbacks.size, 0),
  };
}

test('explicit Academy list entry focuses its heading after the shared route focus without another scroll', () => {
  const page = fixture();
  assert.equal(page.focuses.length, 0, 'Layout capture must not focus early');
  page.flush(1); page.pageDocument.activeElement = page.main; page.flush(1);
  assert.equal(page.pageDocument.activeElement.id, 'curriculum-title');
  assert.deepEqual(page.focuses, [{ preventScroll: true }]);
  assert.deepEqual(page.scrolls, [], 'Next already aligned client navigation before transition capture');
});

test('direct filtered published-video entry aligns synchronously then focuses its heading', () => {
  const page = fixture({ hash: '#academy-published-videos-title', align: true });
  assert.deepEqual(page.scrolls, [{ id: 'academy-published-videos-title', options: { block: 'start', behavior: 'instant' } }]);
  page.flush();
  assert.equal(page.pageDocument.activeElement.id, 'academy-published-videos-title');
  assert.equal(page.scrolls.length, 1);
});

test('the existing heading IDs work on all seven localized Academy paths', () => {
  for (const prefix of ['', '/en', '/zh-CN', '/ja', '/es', '/id', '/vi']) {
    const page = fixture({ pathname: `${prefix}/academy` }); page.flush();
    assert.equal(page.pageDocument.activeElement.id, 'curriculum-title', prefix || 'ko');
  }
});

test('a pending fragment cannot take focus from editing, another control or later user input', () => {
  const editing = fixture({ editing: true, align: true }); editing.flush();
  assert.equal(editing.pageDocument.activeElement.id, 'academy-search'); assert.deepEqual(editing.scrolls, []);
  const changed = fixture(); changed.pageDocument.activeElement = new FixtureElement('chosen-link'); changed.flush();
  assert.equal(changed.pageDocument.activeElement.id, 'chosen-link');
  for (const event of ['pointerdown', 'touchstart', 'wheel', 'keydown', 'pagehide']) {
    const page = fixture(); page.event(event); page.flush(); assert.equal(page.focuses.length, 0, event); page.close();
  }
});

test('stale URLs, generic routes, native history entries and unready lists cannot claim fragment focus', () => {
  for (const options of [{ hash: '' }, { hash: '#unknown' }, { navigation: 'back_forward', align: true }, { ready: false }]) {
    const page = fixture(options); page.flush(); assert.equal(page.focuses.length, 0, JSON.stringify(options));
  }
  for (const change of [{ pathname: '/academy/01' }, { search: '?q=ODS' }, { hash: '#unknown' }]) {
    const page = fixture(); Object.assign(page.location, change); page.flush(); assert.equal(page.focuses.length, 0, JSON.stringify(change));
  }
});

test('a new explicit client entry still focuses after an earlier full-document Back', () => {
  const page = fixture({ navigation: 'back_forward' });
  page.flush();
  assert.equal(page.pageDocument.activeElement.id, 'curriculum-title');
});

test('normalizing the same direct filter URL during hydration keeps its pending fragment focus', () => {
  const page = fixture({ align: true, search: '?q=OneAI&category=%EC%82%AC%EC%97%85%20%EA%B5%AC%EC%83%81' });
  page.location.search = '?q=OneAI&category=%EC%82%AC%EC%97%85+%EA%B5%AC%EC%83%81';
  page.flush();
  assert.equal(page.pageDocument.activeElement.id, 'curriculum-title');
});

test('saved-row restoration remains synchronous and never schedules fragment focus', () => {
  const page = fixture({ align: true, saved: { id: '05', target: '/academy', scrollY: 900, offset: 112 } });
  assert.deepEqual(page.scrolls, [{ top: 1200, behavior: 'instant' }]);
  page.flush(); assert.equal(page.focuses.length, 0); assert.equal(page.pending(), 0);
});

test('cleanup removes pending focus and every interaction listener', () => {
  const page = fixture(); page.flush(1); page.close(); page.flush();
  assert.equal(page.focuses.length, 0); assert.equal(page.pending(), 0); assert.equal(page.listening(), 0);
});

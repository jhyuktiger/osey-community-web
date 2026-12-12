import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { getAcademyReturnTarget, type AcademyListPosition } from '../src/lib/academy-return.ts';

const source = stripTypeScriptTypes(readFileSync(new URL('../src/components/academy-list-restore.tsx', import.meta.url), 'utf8'))
  .replace(/^import .*;\s*$/gm, '').replace(/^export /gm, '');
const loadRestore = new Function('useLayoutEffect', 'useRef', 'getAcademyReturnTarget', 'takeAcademyListRestore', 'window', 'document', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', `${source}\nreturn AcademyListRestore;`);

class FixtureElement {
  id: string;
  control: boolean;
  constructor(id = '', control = false) { this.id = id; this.control = control; }
  matches() { return this.control; }
  getClientRects() { return [{}]; }
}

function fixture(options: { hash?: string; pathname?: string; search?: string; ready?: boolean; align?: boolean; editing?: boolean; navigation?: string; saved?: AcademyListPosition; missingRow?: boolean } = {}) {
  const listeners = new Map<string, Set<() => void>>();
  const frames = new Map<number, () => void>();
  let nextFrame = 0;
  let cleanup: (() => void) | undefined;
  const scrolls: unknown[] = [];
  const focuses: unknown[] = [];
  const body = new FixtureElement();
  const main = new FixtureElement('main-content');
  const readingRow = '[data-academy-results] [data-lesson-id="05"]';
  const videoRow = '[data-published-videos] [data-video-key="06-1"]';
  const pageDocument = { body, activeElement: options.editing ? new FixtureElement('academy-search', true) : main,
    getElementById: (id: string) => headings.get(id) ?? null,
    querySelector: (selector: string) => selector === '.site-header' ? { getBoundingClientRect: () => ({ bottom: 74 }) } : rows.get(selector) ?? null,
    addEventListener: (name: string, listener: () => void) => browser.addEventListener(name, listener),
    removeEventListener: (name: string, listener: () => void) => browser.removeEventListener(name, listener),
  };
  const focusable = (id: string) => {
    const element = Object.assign(new FixtureElement(id), {
      focus(options: unknown) { focuses.push(options); pageDocument.activeElement = element; },
      scrollIntoView(options: unknown) { scrolls.push({ id, options }); },
    });
    return element;
  };
  const headings = new Map(['curriculum-title', 'academy-published-videos-title', 'stockfi-update'].map(id => [id, focusable(id)] as const));
  const rows = new Map(options.missingRow ? [] : [[readingRow, 'reading-05'], [videoRow, 'video-06-1']].map(([selector, id]) => {
    const link = focusable(id);
    return [selector, { getBoundingClientRect: () => ({ top: 312 }), querySelector: (selector: string) => selector === 'a[href]' ? link : null }] as const;
  }));
  const location = { pathname: options.pathname ?? '/academy', search: options.search ?? '', hash: options.hash ?? '#curriculum-title' };
  const browser = { location, scrollY: 1000, scrollTo: (options: unknown) => scrolls.push(options),
    addEventListener(name: string, listener: () => void) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name)!.add(listener); },
    removeEventListener(name: string, listener: () => void) { listeners.get(name)?.delete(listener); },
  };
  const restore = loadRestore((effect: () => (() => void) | undefined) => { cleanup = effect(); }, (current: unknown) => ({ current }), getAcademyReturnTarget, () => options.saved ?? null,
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

test('a filtered Academy update clears the sticky header without taking over native history', () => {
  const options = { hash: '#stockfi-update', search: '?q=StockFi', align: true };
  const direct = fixture(options);
  direct.flush();
  assert.equal(direct.pageDocument.activeElement.id, 'stockfi-update');
  assert.equal(direct.scrolls.length, 1);
  for (const [top, event, correction] of [[-.74, 'pageshow', 1], [36, 'popstate', 1], [90, 'pageshow', 0], [-310, 'pageshow', 0], [0, 'wheel', 0], [0, 'keydown', 0]] as const) {
    const page = fixture({ ...options, navigation: 'back_forward' });
    const section = page.pageDocument.getElementById('stockfi-update')!;
    page.pageDocument.activeElement = Object.assign(section, { getBoundingClientRect: () => ({ top }) });
    page.event(event);
    page.flush();
    assert.equal(page.scrolls.length, correction, event);
    assert.deepEqual(page.focuses, []);
    page.close();
    assert.equal(page.listening(), 0);
  }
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

test('saved reading and video rows restore scroll synchronously and focus the selected link after route focus', () => {
  for (const [saved, id] of [
    [{ id: '05', target: '/academy', scrollY: 900, offset: 112 }, 'reading-05'],
    [{ id: '06', videoKey: '06-1', target: '/academy', scrollY: 900, offset: 112 }, 'video-06-1'],
  ] as const) {
    const page = fixture({ align: true, saved });
    assert.deepEqual(page.scrolls, [{ top: 1200, behavior: 'instant' }]);
    assert.equal(page.focuses.length, 0);
    page.flush(1); page.pageDocument.activeElement = page.main; page.flush(1);
    assert.equal(page.pageDocument.activeElement.id, id);
    assert.deepEqual(page.focuses, [{ preventScroll: true }]);
  }
});

test('a missing row uses the saved scroll and an already focused control keeps focus', () => {
  const saved = { id: '05', target: '/academy', scrollY: 900, offset: 112 };
  const missing = fixture({ missingRow: true, saved });
  missing.flush();
  assert.deepEqual(missing.scrolls, [{ top: 900, behavior: 'instant' }]);
  assert.deepEqual(missing.focuses, []);
  const editing = fixture({ saved, editing: true });
  editing.flush();
  assert.equal(editing.pageDocument.activeElement.id, 'academy-search');
  assert.deepEqual(editing.focuses, []);
});

test('cleanup removes pending focus and every interaction listener', () => {
  const page = fixture(); page.flush(1); page.close(); page.flush();
  assert.equal(page.focuses.length, 0); assert.equal(page.pending(), 0); assert.equal(page.listening(), 0);
});

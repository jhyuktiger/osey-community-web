import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { translateSource } from '../scripts/localize-source.mjs';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { externalHistoryData } from '../src/lib/history-state.ts';
import * as navigation from '../src/lib/academy-lesson-navigation.ts';
import { getLearningPathContext } from '../src/lib/learning-path-context.ts';

const imports = { ...navigation, getLearningPathContext };
const source = stripTypeScriptTypes(readFileSync(new URL('../src/components/use-academy-lesson-navigation.ts', import.meta.url), 'utf8'))
  .replace(/^import[\s\S]*?from ['"][^'"]+['"];\s*/gm, '').replace(/^export /gm, '');
const load = new Function('useEffect', 'useState', 'useRef', 'usePathname', 'useSearchParams', 'window', 'document', 'Element', ...Object.keys(imports), `${source}\nreturn useAcademyLessonNavigation;`);

function pageFixture(initialHash = '#video-05', blocked = false) {
  const windowListeners = new Map<string, Set<(event: unknown) => void>>();
  const documentListeners = new Map<string, Set<(event: unknown) => void>>();
  const listen = (listeners: typeof windowListeners, name: string, listener: (event: unknown) => void) => {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name)!.add(listener);
  };
  const location = { origin: 'https://osey.app', pathname: '/academy/06', search: '?learning=rewards&from=%2Facademy%3Fq%3DVIP', hash: initialHash };
  const initialState = { __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: { tree: ['academy', '06'] }, searchVerification: { query: 'VIP' } };
  const history = {
    state: initialState as unknown,
    writes: 0,
    replaceState(state: unknown, _title: string, url?: string) {
      assert.equal(url, undefined, 'Source recording must not write a URL');
      if (blocked) throw new Error('History writes denied');
      this.state = structuredClone(state);
      this.writes++;
    },
  };
  const browser = {
    location, history,
    addEventListener: (name: string, listener: (event: unknown) => void) => listen(windowListeners, name, listener),
    removeEventListener: (name: string, listener: (event: unknown) => void) => windowListeners.get(name)?.delete(listener),
  };
  const document = {
    addEventListener: (name: string, listener: (event: unknown) => void) => listen(documentListeners, name, listener),
    removeEventListener: (name: string, listener: (event: unknown) => void) => documentListeners.get(name)?.delete(listener),
  };
  class FixtureElement {
    id = '';
    target = '';
    dataset: { academySummaryVideo?: string } = {};
    href = '';
    player?: FixtureElement;
    anchor?: FixtureElement;
    closest(selector: string): FixtureElement | null {
      if (selector === 'a[data-academy-summary-video]') return this;
      if (selector === '[data-video-player]') return this.player ?? null;
      if (selector === '[data-supplementary-video]') return this.anchor ?? null;
      return null;
    }
    hasAttribute(name: string) { return name === 'data-academy-video-anchor' && Boolean(this.id); }
  }
  const snapshots: (() => navigation.AcademyLessonNavigation)[] = [];
  const cleanup: (() => void)[] = [];
  return {
    history, initialState, location,
    mount() {
      let state: navigation.AcademyLessonNavigation;
      const hook = load((effect: () => () => void) => cleanup.push(effect()), (initialize: () => navigation.AcademyLessonNavigation) => {
        state = initialize();
        return [state, (update: (previous: navigation.AcademyLessonNavigation) => navigation.AcademyLessonNavigation) => { state = update(state); }];
      }, (value: unknown) => ({ current: value }), () => location.pathname, () => new URLSearchParams(location.search), browser, document, FixtureElement, ...Object.values(imports));
      hook('06');
      const snapshot = () => state;
      snapshots.push(snapshot);
      return snapshot;
    },
    summary(episode: string, override: Record<string, unknown> = {}) {
      const link = new FixtureElement(), player = new FixtureElement(), anchor = new FixtureElement();
      anchor.id = `video-${episode}`;
      if (episode === '05') player.id = anchor.id; else player.anchor = anchor;
      link.player = player;
      link.dataset.academySummaryVideo = `#video-${episode}`;
      link.href = `${location.origin}${location.pathname}${location.search}#lesson-summary`;
      const event = { target: link, defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...override };
      documentListeners.get('click')?.forEach(listener => listener(event));
    },
    move(hash: string, state: unknown = null) {
      location.hash = hash;
      history.state = state;
      windowListeners.get('popstate')?.forEach(listener => listener({ type: 'popstate', state }));
      windowListeners.get('hashchange')?.forEach(listener => listener({ type: 'hashchange' }));
    },
    fragment(detail?: unknown) { windowListeners.get(navigation.ACADEMY_FRAGMENT_EVENT)?.forEach(listener => listener({ detail })); },
    cleanup() { cleanup.forEach(remove => remove()); },
    listenerCount() { return [...windowListeners.values(), ...documentListeners.values()].reduce((sum, listeners) => sum + listeners.size, 0); },
  };
}

test('the actual navigation hook restores a manually scrolled summary source on its own Back/Forward entry', () => {
  for (const [start, clicked, want] of [['#video-05', '05-1', '06-1'], ['#video-05-1', '05', '06']]) {
    const page = pageFixture(start);
    const first = page.mount(), second = page.mount();
    page.summary(clicked);
    assert.deepEqual(first(), { mode: 'reading', videoKey: want });
    page.move('#lesson-summary');
    const summaryEntry = structuredClone(page.history.state);
    page.move(start, page.initialState);
    page.move('#lesson-summary', summaryEntry);
    assert.deepEqual(first(), { mode: 'reading', videoKey: want });
    assert.deepEqual(second(), first());
    assert.equal(page.history.writes, 1, 'Duplicate hook instances save the summary entry once');
    const saved = page.history.state as Record<string, unknown>;
    assert.equal(saved.__NA, true, 'Native fragment entries retain the same-document router envelope');
    assert.deepEqual(saved.__PRIVATE_NEXTJS_INTERNALS_TREE, page.initialState.__PRIVATE_NEXTJS_INTERNALS_TREE);
    assert.deepEqual(saved.searchVerification, page.initialState.searchVerification);
    page.cleanup();
    assert.equal(page.listenerCount(), 0);
  }
});

test('repeated summary activation replaces only this entry source and history denial keeps the clicked player in memory', () => {
  for (const blocked of [false, true]) {
    const page = pageFixture('#video-05', blocked);
    const first = page.mount(), second = page.mount();
    page.summary('05-1');
    page.move('#lesson-summary');
    assert.equal(first().videoKey, '06-1');
    page.summary('05');
    page.fragment({ videoFragment: '#video-05-1' });
    assert.deepEqual(first(), { mode: 'reading', videoKey: '06' });
    assert.deepEqual(second(), first());
    page.summary('05-1');
    page.fragment();
    assert.equal(first().videoKey, '06-1');
    assert.equal(page.history.writes, blocked ? 0 : 3);
    assert.equal(page.location.hash, '#lesson-summary');
    page.cleanup();
  }
});

test('unmodified summary intent rejects canceled, modified, foreign and malformed player sources', () => {
  for (const override of [{ defaultPrevented: true }, { button: 1 }, { ctrlKey: true }, { metaKey: true }, { altKey: true }, { shiftKey: true }]) {
    const page = pageFixture();
    const snapshot = page.mount();
    page.summary('05-1', override);
    assert.deepEqual(snapshot(), { mode: 'video', videoKey: '06' });
    assert.equal(page.history.writes, 0);
    page.cleanup();
  }
  for (const episode of ['06', '05-1-extra', '%30%35-1']) {
    const page = pageFixture();
    const snapshot = page.mount();
    page.summary(episode);
    assert.equal(snapshot().videoKey, '06');
    page.cleanup();
  }
});

test('saved source accepts only an exact current summary URL and its lesson player in all seven locales', () => {
  for (const locale of ['', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const url = `${locale ? '/' + locale : ''}/academy/06?learning=rewards&from=%2Facademy%3Fq%3DVIP#lesson-summary`;
    const valid = { url, lessonId: '06', videoFragment: '#video-05-1' };
    assert.deepEqual(navigation.parseAcademySummarySource(valid, '06', url), valid);
    for (const value of [null, [], {}, { ...valid, lessonId: '03' }, { ...valid, videoFragment: '#video-06' }, { ...valid, videoFragment: { key: '06-1' } }, { ...valid, url: url.replace('VIP', 'ODS') }]) {
      assert.equal(navigation.parseAcademySummarySource(value, '06', url), null);
    }
    for (const current of [url.replace('#lesson-summary', '#video-05'), url.replace('/06?', '/03?'), url.replace('/academy/', '/academy/../academy/'), 'https://evil.example' + url]) {
      assert.equal(navigation.parseAcademySummarySource({ ...valid, url: current }, '06', current), null);
    }
  }
  const page = pageFixture('#lesson-summary');
  page.history.state = { [navigation.ACADEMY_SUMMARY_SOURCE_KEY]: { url: page.location.pathname + page.location.search + page.location.hash, lessonId: '03', videoFragment: '#video-05-1' } };
  assert.deepEqual(page.mount()(), { mode: 'reading', videoKey: '06' });
  assert.equal(page.history.writes, 0, 'Direct summary entry does not invent a saved source');
  page.cleanup();
});

test('generated foreign-language navigation helpers parse their real localized summary history source', () => {
  const original = readFileSync(new URL('../src/lib/academy-lesson-navigation.ts', import.meta.url), 'utf8');
  for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const generated = stripTypeScriptTypes(translateSource(original, { locale, file: 'src/lib/academy-lesson-navigation.ts' }))
      .replace(/^import[\s\S]*?from ['"][^'"]+['"];\s*/gm, '').replace(/^export /gm, '');
    const helper = new Function('lessons', 'getPublishedVideos', 'externalHistoryData', `${generated}\nreturn { parseAcademySummarySource, getAcademyLessonNavigation };`)(lessons, getPublishedVideos, externalHistoryData) as Pick<typeof navigation, 'parseAcademySummarySource' | 'getAcademyLessonNavigation'>;
    const url = `/${locale}/academy/06?learning=rewards&from=%2F${locale}%2Facademy%3Fq%3DVIP#lesson-summary`;
    const saved = { url, lessonId: '06', videoFragment: '#video-05-1' };
    const source = helper.parseAcademySummarySource(saved, '06', url);
    assert.deepEqual(source, saved, `${locale}: generated helper retains the clicked player`);
    assert.deepEqual(helper.getAcademyLessonNavigation('06', '#lesson-summary', true, '06', source?.videoFragment), { mode: 'reading', videoKey: '06-1' });
    assert.equal(helper.parseAcademySummarySource({ ...saved, lessonId: '03' }, '06', url), null);
  }
});

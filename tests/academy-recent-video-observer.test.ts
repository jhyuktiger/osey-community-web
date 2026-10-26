import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import * as recent from '../src/lib/academy-recent-video.ts';
import { ACADEMY_FRAGMENT_EVENT } from '../src/lib/academy-lesson-navigation.ts';

const imports = { ...recent, ACADEMY_FRAGMENT_EVENT };
const source = stripTypeScriptTypes(readFileSync(new URL('../src/i18n/use-academy-recent-video.ts', import.meta.url), 'utf8'))
  .replace(/^import[\s\S]*?from ['"][^'"]+['"];\s*/gm, '').replace(/^export /gm, '');
const load = new Function('useEffect', 'useSyncExternalStore', 'window', ...Object.keys(imports), `${source}\nreturn { useAcademyRecentVideo, useRecordAcademyRecentVideo };`);

function harness(pathname: string, hash: string, server = false) {
  const values = new Map<string, string>();
  const listeners = new Map<string, Set<() => void>>();
  let cleanup: (() => void) | undefined;
  const browser = {
    location: { pathname, hash },
    localStorage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) },
    addEventListener(name: string, listener: () => void) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name)!.add(listener); },
    removeEventListener(name: string, listener: () => void) { listeners.get(name)?.delete(listener); },
  };
  const hooks = load((effect: () => () => void) => { cleanup = effect(); }, (_subscribe: unknown, get: () => unknown, getServer: () => unknown) => server ? getServer() : get(), server ? undefined : browser, ...Object.values(imports)) as {
    useAcademyRecentVideo: () => recent.AcademyRecentVideoSnapshot;
    useRecordAcademyRecentVideo: (id: string, path: string) => void;
  };
  return {
    hooks,
    browser,
    stored: () => values.get(recent.ACADEMY_RECENT_VIDEO_KEY) ?? null,
    event(name: string) { listeners.get(name)?.forEach(listener => listener()); },
    listenerCount: () => [...listeners.values()].reduce((total, list) => total + list.size, 0),
    cleanup() { cleanup?.(); },
  };
}

test('the actual recording hook observes direct supplementary fragments and native back/forward changes', () => {
  const page = harness('/academy/06', '#video-05-1');
  page.hooks.useRecordAcademyRecentVideo('06', '/academy/06');
  assert.equal(page.stored(), '06-1');
  assert.equal(page.listenerCount(), 3);
  page.browser.location.hash = '#video-05';
  page.event('popstate');
  assert.equal(page.stored(), '06');
  page.browser.location.hash = '#video-05-1';
  page.event('hashchange');
  assert.equal(page.stored(), '06-1');
  page.browser.location.hash = '#lesson-summary';
  page.event('hashchange');
  assert.equal(page.stored(), '06-1');
});

test('an accepted same-page search URL records only after the coordinator event and cleanup removes listeners', () => {
  const page = harness('/es/academy/06', '#lesson-summary');
  page.hooks.useRecordAcademyRecentVideo('06', '/es/academy/06');
  assert.equal(page.stored(), null);
  page.browser.location.hash = '#video-05-1';
  assert.equal(page.stored(), null);
  page.event(ACADEMY_FRAGMENT_EVENT);
  assert.equal(page.stored(), '06-1');
  page.browser.location.hash = '#video-06';
  page.event(ACADEMY_FRAGMENT_EVENT);
  assert.equal(page.stored(), '06-1');
  page.browser.location.pathname = '/es/academy/03';
  page.browser.location.hash = '#video-03';
  page.event('popstate');
  assert.equal(page.stored(), '06-1', 'An old guide observer cannot record a newer route before cleanup');
  page.cleanup();
  assert.equal(page.listenerCount(), 0);
});

test('the actual shared hook supplies a stable server snapshot without accessing a browser or recording a fallback', () => {
  const page = harness('/academy/06', '#video-05-1', true);
  assert.equal(page.hooks.useAcademyRecentVideo(), recent.academyRecentVideoServerSnapshot);
  assert.equal(page.stored(), null);
});

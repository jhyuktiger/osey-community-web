import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import * as resume from '../src/lib/academy-resume.ts';
import * as progress from '../src/lib/reading-progress.ts';

type Snapshot = { lastVisitedId: string | null; context: { id: string; topic: string; guideId?: string } | null; storageAvailable: boolean };
type Subscription = (listener: () => void) => () => void;
const imports = { ...resume, ...progress };
const source = stripTypeScriptTypes(readFileSync(new URL('../src/components/use-academy-resume.ts', import.meta.url), 'utf8'))
  .replace(/^import[\s\S]*?from ['"][^'"]+['"];\s*/gm, '').replace(/^export /gm, '');
const loadHook = new Function('useSyncExternalStore', 'window', ...Object.keys(imports), `${source}\nreturn useAcademyResume;`);

function harness(initial: string | null = '01', initialContext: string | null = null) {
  const values = new Map<string, string>();
  if (initial !== null) values.set(resume.ACADEMY_RESUME_KEY, initial);
  if (initialContext !== null) values.set('odyssey-osey-academy-resume-context-v1', initialContext);
  let blockedRead = false;
  let blockedKey: string | undefined;
  let blockedWrite = false;
  let subscribe!: Subscription;
  const listeners = new Set<(event: StorageEvent) => void>();
  const storage = {
    getItem: (key: string) => { if (blockedRead) throw new DOMException('denied', 'SecurityError'); return values.get(key) ?? null; },
    setItem: (_key: string, value: string) => {
      if (blockedWrite || blockedKey === _key) throw new DOMException('quota', 'QuotaExceededError');
      values.set(_key, value);
    },
    removeItem: (key: string) => {
      if (blockedWrite || blockedKey === key) throw new DOMException('quota', 'QuotaExceededError');
      values.delete(key);
    },
  };
  const browser = {
    localStorage: storage,
    addEventListener: (_name: string, listener: (event: StorageEvent) => void) => listeners.add(listener),
    removeEventListener: (_name: string, listener: (event: StorageEvent) => void) => listeners.delete(listener),
  };
  const useResume = loadHook((register: Subscription, get: () => Snapshot) => {
    subscribe = register;
    return get();
  }, browser, ...Object.values(imports)) as () => Snapshot & { recordVisit: (id: string, current?: string) => void; recordGuideVisit: (id: string, current: string) => void };
  useResume();
  let unsubscribe = subscribe(() => {});
  return {
    state: useResume,
    stored: (key: string = resume.ACADEMY_RESUME_KEY) => values.get(key) ?? null,
    blockRead() { blockedRead = true; },
    blockKey(key: string) { blockedKey = key; },
    blockWrite() { blockedWrite = true; },
    allowWrite() { blockedWrite = false; },
    externalWrite(raw: string | null, key: string = resume.ACADEMY_RESUME_KEY) { if (raw === null) values.delete(key); else values.set(key, raw); },
    externalClear() { values.clear(); },
    event(value: string | null, key: string | null = resume.ACADEMY_RESUME_KEY) {
      const event = { key, newValue: value, storageArea: storage } as unknown as StorageEvent;
      listeners.forEach(listener => listener(event));
    },
    remount() { unsubscribe(); unsubscribe = subscribe(() => {}); },
  };
}

test('unchanged queued storage events preserve the latest unpersisted Academy visit', () => {
  const page = harness();
  page.blockWrite();
  page.state().recordVisit('02');
  page.event('01');
  assert.equal(page.state().lastVisitedId, '02');
  assert.equal(page.state().storageAvailable, false);
  page.state().recordVisit('03');
  page.event(null, null);
  page.remount();
  assert.equal(page.state().lastVisitedId, '03');
  assert.equal(page.state().storageAvailable, false);
  assert.equal(page.stored(), '01');
});

test('genuine persisted Academy visits and clears supersede failed-write memory', () => {
  for (const raw of ['08', null]) {
    const page = harness();
    page.blockWrite();
    page.state().recordVisit('02');
    page.externalWrite(raw);
    page.event(raw, raw === null ? null : resume.ACADEMY_RESUME_KEY);
    assert.equal(page.state().lastVisitedId, raw);
    assert.equal(page.state().storageAvailable, true);
    page.remount();
    assert.equal(page.state().lastVisitedId, raw);
  }
});

test('successful Academy visit retry persists the latest lesson and clears the failure state', () => {
  const page = harness();
  page.blockWrite();
  page.state().recordVisit('02');
  page.event('01');
  assert.equal(page.state().lastVisitedId, '02');
  page.allowWrite();
  page.state().recordVisit('03');
  page.event('01');
  assert.equal(page.state().lastVisitedId, '03');
  assert.equal(page.state().storageAvailable, true);
  assert.equal(page.stored(), '03');
});


const contextKey = 'odyssey-osey-academy-resume-context-v1';
const overview02 = '{"id":"02","topic":"overview"}';

test('selected guide visits persist their exact current step and same-topic changes notify subscribers', () => {
  const page = harness('05', '{"id":"05","topic":"nodes"}');
  page.state().recordGuideVisit('node-basics', '/guides/node-basics?learning=nodes');
  assert.deepEqual(page.state().context, { id: '05', topic: 'nodes', guideId: 'node-basics' });
  page.state().recordGuideVisit('node-conditions', '/guides/node-conditions?learning=nodes');
  assert.equal(page.state().context?.guideId, 'node-conditions');
  page.remount();
  assert.equal(page.state().context?.guideId, 'node-conditions');
  page.state().recordGuideVisit('staking-terms', '/guides/staking-terms');
  assert.equal(page.state().context?.guideId, 'node-conditions', 'Ordinary guide browsing cannot overwrite a selected topic');
  page.state().recordVisit('02');
  assert.equal(page.state().context, null, 'A later ordinary Academy visit starts its own resume intent');
});

test('blocked storage keeps the last topic guide in memory until a genuine external clear', () => {
  const page = harness('05', '{"id":"05","topic":"nodes"}');
  page.blockWrite();
  page.state().recordGuideVisit('node-conditions', '/en/guides/node-conditions?learning=nodes');
  page.event('05');
  page.remount();
  assert.equal(page.state().context?.guideId, 'node-conditions');
  assert.equal(page.state().storageAvailable, false);
  page.externalClear();
  page.event(null, null);
  assert.equal(page.state().context, null);
});

test('a selected visit preserves the raw legacy ID and a separate minimal matching context', () => {
  const page = harness();
  page.state().recordVisit('02', '/academy/02?learning=overview#lesson-summary');
  assert.equal(page.stored(), '02');
  assert.equal(page.stored(contextKey), overview02);
  assert.deepEqual(page.state().context, { id: '02', topic: 'overview' });
  page.remount();
  assert.deepEqual(page.state().context, { id: '02', topic: 'overview' });
});

test('same-ID ordinary media visits clear a prior selected-path intent and query changes replace it', () => {
  const page = harness('02', overview02);
  page.state().recordVisit('02', '/academy/02?learning=oneai');
  assert.deepEqual(page.state().context, { id: '02', topic: 'oneai' });
  page.state().recordVisit('02', '/academy/02#video-06');
  assert.equal(page.state().context, null);
  assert.equal(page.stored(contextKey), null);
  assert.equal(page.stored(), '02');
});

test('corrupt mismatched and duplicate URL context never replace safe recent-ID history', () => {
  for (const raw of ['{', '{"id":"01","topic":"overview"}', '{"id":"02","topic":"nodes"}', '{"id":"02","topic":"overview","href":"https://evil.example"}']) {
    const page = harness('02', raw);
    assert.equal(page.state().lastVisitedId, '02');
    assert.equal(page.state().context, null);
  }
  const page = harness('02', overview02);
  page.state().recordVisit('02', '/academy/02?learning=overview&learning=overview');
  assert.equal(page.state().lastVisitedId, '02');
  assert.equal(page.state().context, null);
});

test('cross-tab context replacement and clear reread both current keys and reject mismatches', () => {
  const page = harness('02', overview02);
  page.externalWrite('{"id":"02","topic":"oneai"}', contextKey);
  page.event(null, contextKey);
  assert.deepEqual(page.state().context, { id: '02', topic: 'oneai' });
  page.externalWrite('05');
  page.event('05');
  assert.equal(page.state().lastVisitedId, '05');
  assert.equal(page.state().context, null);
  page.externalClear();
  page.event(null, null);
  assert.equal(page.state().lastVisitedId, null);
  assert.equal(page.state().context, null);
});

test('denied storage retains valid selected intent in-tab through navigation and queued unchanged events', () => {
  const page = harness();
  page.blockWrite();
  page.state().recordVisit('02', '/en/academy/02?learning=overview');
  page.event('01');
  page.remount();
  assert.equal(page.state().lastVisitedId, '02');
  assert.deepEqual(page.state().context, { id: '02', topic: 'overview' });
  assert.equal(page.state().storageAvailable, false);
  page.externalClear();
  page.event(null, null);
  assert.equal(page.state().lastVisitedId, null);
  assert.equal(page.state().context, null);
});

test('partial context write failures keep newer memory but accept genuine same-ID cross-tab intent changes', () => {
  const page = harness('02', overview02);
  page.blockKey(contextKey);
  page.state().recordVisit('02', '/academy/02#video-06');
  page.event('02');
  assert.equal(page.state().context, null, 'Old matching stored topic must not resurrect after a failed clear');
  assert.equal(page.state().storageAvailable, false);
  page.externalWrite('{"id":"02","topic":"oneai"}', contextKey);
  page.event(null, contextKey);
  assert.deepEqual(page.state().context, { id: '02', topic: 'oneai' });
  assert.equal(page.state().storageAvailable, true);
});

test('all denied reads and writes still keep the latest lesson and query intent in memory', () => {
  const page = harness();
  page.blockRead();
  page.blockWrite();
  page.state().recordVisit('02', '/academy/02?learning=overview');
  page.remount();
  assert.equal(page.state().lastVisitedId, '02');
  assert.deepEqual(page.state().context, { id: '02', topic: 'overview' });
  assert.equal(page.state().storageAvailable, false);
  page.state().recordVisit('02', '/academy/02');
  assert.equal(page.state().context, null);
});

test('a context-key write failure still persists the newest raw lesson for legacy consumers', () => {
  const page = harness('01');
  page.blockKey(contextKey);
  page.state().recordVisit('02', '/academy/02?learning=overview');
  assert.equal(page.stored(), '02');
  page.event('02');
  assert.equal(page.state().lastVisitedId, '02');
  assert.deepEqual(page.state().context, { id: '02', topic: 'overview' });
  assert.equal(page.state().storageAvailable, false);
});

test('a genuine storage clear missed during navigation supersedes failed-write memory on remount', () => {
  const page = harness('01');
  page.blockWrite();
  page.state().recordVisit('02', '/academy/02?learning=overview');
  page.externalClear();
  page.remount();
  assert.equal(page.state().lastVisitedId, null);
  assert.equal(page.state().context, null);
  assert.equal(page.state().storageAvailable, true);
});

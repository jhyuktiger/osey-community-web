import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import * as resume from '../src/lib/academy-resume.ts';
import * as progress from '../src/lib/reading-progress.ts';

type Snapshot = { lastVisitedId: string | null; storageAvailable: boolean };
type Subscription = (listener: () => void) => () => void;
const imports = { ...resume, ...progress };
const source = stripTypeScriptTypes(readFileSync(new URL('../src/components/use-academy-resume.ts', import.meta.url), 'utf8'))
  .replace(/^import[\s\S]*?from ['"][^'"]+['"];\s*/gm, '').replace(/^export /gm, '');
const loadHook = new Function('useSyncExternalStore', 'window', ...Object.keys(imports), `${source}\nreturn useAcademyResume;`);

function harness(initial: string | null = '01') {
  let stored = initial;
  let blockedWrite = false;
  let subscribe!: Subscription;
  const listeners = new Set<(event: StorageEvent) => void>();
  const storage = {
    getItem: () => stored,
    setItem: (_key: string, value: string) => {
      if (blockedWrite) throw new DOMException('quota', 'QuotaExceededError');
      stored = value;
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
  }, browser, ...Object.values(imports)) as () => Snapshot & { recordVisit: (id: string) => void };
  useResume();
  let unsubscribe = subscribe(() => {});
  return {
    state: useResume,
    stored: () => stored,
    blockWrite() { blockedWrite = true; },
    allowWrite() { blockedWrite = false; },
    externalWrite(raw: string | null) { stored = raw; },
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

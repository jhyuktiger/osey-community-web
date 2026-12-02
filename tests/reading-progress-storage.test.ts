import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import * as progress from '../src/lib/reading-progress.ts';

type Snapshot = { readIds: readonly string[]; storageAvailable: boolean };
type State = Snapshot & { toggleRead: (id: string) => void; markRead: (id: string) => void };
type Subscription = (listener: () => void) => () => void;

// Execute the real hook with only React's subscription boundary and browser I/O
// substituted. This keeps event handling and persistence decisions under test.
const hookPath = new URL('../src/components/use-reading-progress.ts', import.meta.url);
const hookSource = stripTypeScriptTypes(readFileSync(hookPath, 'utf8'))
  .replace(/^import[\s\S]*?from ['"][^'"]+['"];\s*/gm, '')
  .replace(/^export /gm, '');
const loadHook = new Function('useSyncExternalStore', 'window', ...Object.keys(progress), `${hookSource}\nreturn useReadingProgress;`);

function harness(initial: string | null = null) {
  let stored = initial;
  let blockedRead = false;
  let blockedWrite = false;
  let subscribe!: Subscription;
  const listeners = new Set<(event: StorageEvent) => void>();
  const storage = {
    getItem: () => stored,
    setItem: (_key: string, value: string) => {
      if (blockedWrite) throw new DOMException('quota', 'QuotaExceededError');
      stored = value;
    },
    clear: () => { stored = null; },
  };
  const browser = {
    get localStorage() {
      if (blockedRead) throw new DOMException('blocked', 'SecurityError');
      return storage;
    },
    addEventListener: (_name: string, listener: (event: StorageEvent) => void) => listeners.add(listener),
    removeEventListener: (_name: string, listener: (event: StorageEvent) => void) => listeners.delete(listener),
  };
  const useReadingProgress = loadHook((register: Subscription, getSnapshot: () => Snapshot) => {
    subscribe = register;
    return getSnapshot();
  }, browser, ...Object.values(progress)) as () => State;
  useReadingProgress();
  let unsubscribe = subscribe(() => {});
  return {
    state: useReadingProgress,
    stored: () => stored,
    externalWrite(value: string | null) { stored = value; },
    event(newValue: string | null, key: string | null = progress.READING_PROGRESS_KEY, area = storage) {
      const event = { key, oldValue: null, newValue, url: 'https://osey.example/academy/01', storageArea: area } as unknown as StorageEvent;
      listeners.forEach(listener => listener(event));
    },
    blockRead() { blockedRead = true; },
    blockWrite() { blockedWrite = true; },
    allowWrite() { blockedWrite = false; },
    remount() { unsubscribe(); unsubscribe = subscribe(() => {}); },
    unmount() { unsubscribe(); },
    listenerCount: () => listeners.size,
  };
}

test('mark-and-next preserves existing checks and is idempotent across delayed other-tab changes', () => {
  const page = harness('["01"]');
  page.externalWrite('["01","03"]');
  page.state().markRead('02');
  page.state().markRead('02');
  assert.deepEqual(page.state().readIds, ['01', '02', '03']);
  assert.equal(page.stored(), '["01","02","03"]');
  page.state().markRead('unknown');
  assert.equal(page.stored(), '["01","02","03"]');
});

test('mark-and-next keeps a failed write through same-tab navigation without toggling the check off', () => {
  const page = harness('["01"]');
  page.blockWrite();
  page.state().markRead('02');
  page.remount();
  page.state().markRead('02');
  assert.deepEqual(page.state().readIds, ['01', '02']);
  assert.equal(page.state().storageAvailable, false);
  assert.equal(page.stored(), '["01"]');
});

test('a delayed other-tab event preserves a newer local read check and its next undo', () => {
  const page = harness();
  page.externalWrite('["01"]');
  page.state().toggleRead('02');
  assert.equal(page.stored(), '["01","02"]');
  page.event('["01"]');
  assert.deepEqual(page.state().readIds, ['01', '02']);
  page.state().toggleRead('02');
  assert.deepEqual(page.state().readIds, ['01']);
  assert.equal(page.stored(), '["01"]');
});

test('a delayed clear event preserves a read check made after that clear', () => {
  const page = harness('["01"]');
  page.externalWrite(null);
  page.state().toggleRead('02');
  page.event(null, null);
  assert.deepEqual(page.state().readIds, ['02']);
  assert.equal(page.stored(), '["02"]');
});

test('external reset and malformed values reflect current persisted progress', () => {
  const page = harness('["02"]');
  page.externalWrite('["08","01","unknown",4,"01"]');
  page.event('["08","01","unknown",4,"01"]');
  assert.deepEqual(page.state().readIds, ['01', '08']);
  for (const value of ['{broken', '{"01":true}', null]) {
    page.externalWrite(value);
    page.event(value, value === null ? null : progress.READING_PROGRESS_KEY);
    assert.deepEqual(page.state().readIds, []);
  }
});

test('unrelated storage changes do not replace the reading snapshot', () => {
  const page = harness('["01"]');
  page.externalWrite('["02"]');
  page.event('["02"]', 'another-setting');
  page.event('["02"]', progress.READING_PROGRESS_KEY, { getItem: () => '["02"]', setItem() {}, clear() {} });
  assert.deepEqual(page.state().readIds, ['01']);
});

test('blocked localStorage access preserves in-memory checks through events and remounts', () => {
  const page = harness('["01"]');
  page.blockRead();
  page.state().toggleRead('02');
  page.event(null, null);
  page.remount();
  assert.deepEqual(page.state().readIds, ['01', '02']);
  assert.equal(page.state().storageAvailable, false);
  assert.equal(page.stored(), '["01"]');
});

test('failed writes keep the new check through same-tab navigation', () => {
  const page = harness('["01"]');
  page.blockWrite();
  page.state().toggleRead('02');
  page.remount();
  assert.deepEqual(page.state().readIds, ['01', '02']);
  assert.equal(page.state().storageAvailable, false);
  assert.equal(page.stored(), '["01"]');
});

test('unchanged queued storage events cannot erase failed-write reading checks or their undo', () => {
  const page = harness('["01"]');
  page.blockWrite();
  page.state().toggleRead('02');
  page.event('["01"]');
  assert.deepEqual(page.state().readIds, ['01', '02']);
  assert.equal(page.state().storageAvailable, false);
  page.state().toggleRead('01');
  page.event(null, null);
  page.remount();
  assert.deepEqual(page.state().readIds, ['02']);
  assert.equal(page.state().storageAvailable, false);
  assert.equal(page.stored(), '["01"]');
});

test('genuine persisted changes still supersede failed-write reading memory', () => {
  for (const raw of ['["08"]', null]) {
    const page = harness('["01"]');
    page.blockWrite();
    page.state().toggleRead('02');
    page.externalWrite(raw);
    page.event(raw, raw === null ? null : progress.READING_PROGRESS_KEY);
    assert.deepEqual(page.state().readIds, raw === null ? [] : ['08']);
    assert.equal(page.state().storageAvailable, true);
  }
});

for (const raw of [null, '["08"]']) {
  test(`a missed ${raw === null ? 'clear' : 'replacement'} cannot resurrect failed-write reading checks after remount`, () => {
    const page = harness('["01"]');
    page.blockWrite();
    page.state().toggleRead('02');
    assert.equal(page.state().storageAvailable, false);
    page.unmount();
    assert.equal(page.listenerCount(), 0);
    page.externalWrite(raw);
    page.event(raw, raw === null ? null : progress.READING_PROGRESS_KEY);
    page.allowWrite();
    page.remount();
    assert.deepEqual(page.state().readIds, raw === null ? [] : ['08']);
    assert.equal(page.state().storageAvailable, true);

    page.state().toggleRead('03');
    assert.equal(page.stored(), raw === null ? '["03"]' : '["03","08"]');
  });
}

test('a successful retry persists in-memory reading progress after a failed write', () => {
  const page = harness('["01"]');
  page.blockWrite();
  page.state().toggleRead('02');
  page.event('["01"]');
  page.allowWrite();
  page.state().toggleRead('03');
  assert.deepEqual(page.state().readIds, ['01', '02', '03']);
  assert.equal(page.state().storageAvailable, true);
  assert.equal(page.stored(), '["01","02","03"]');
});

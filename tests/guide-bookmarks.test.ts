import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import guides from '../src/data/guides.json' with { type: 'json' };

const bookmarkPath = new URL('../src/lib/guide-bookmarks.ts', import.meta.url);
const hookPath = new URL('../src/components/use-guide-bookmarks.ts', import.meta.url);
const loadBookmarks = () => import(bookmarkPath.href);

test('only published guide IDs can be saved, in published order without duplicates', async () => {
  const { normalizeGuideBookmarks } = await loadBookmarks();
  assert.deepEqual(normalizeGuideBookmarks(['reading-sources', 'wallet-check', 'wallet-check', 'unknown', 4, null]), ['wallet-check', 'reading-sources']);
  assert.deepEqual(normalizeGuideBookmarks(guides.map(guide => guide.id)), guides.map(guide => guide.id));
  assert.deepEqual(normalizeGuideBookmarks(['constructor', '__proto__', '01', 'wallet-check ', { id: 'wallet-check' }]), []);
});

test('missing, malformed and non-array records never create bookmarks', async () => {
  const { parseGuideBookmarks } = await loadBookmarks();
  for (const value of [null, '', '{broken', 'null', 'true', '7', '"wallet-check"', '{"wallet-check":true}']) {
    assert.deepEqual(parseGuideBookmarks(value), [], String(value));
  }
  assert.deepEqual(parseGuideBookmarks('["reading-sources","wallet-check","unknown","wallet-check",12]'), ['wallet-check', 'reading-sources']);
});

test('toggling a known guide preserves other saved guides and can undo the save', async () => {
  const { toggleGuideBookmark } = await loadBookmarks();
  const original = ['reading-sources', 'wallet-check', 'wallet-check', 'unknown'];
  assert.deepEqual(toggleGuideBookmark(original, 'node-basics'), ['wallet-check', 'node-basics', 'reading-sources']);
  assert.deepEqual(toggleGuideBookmark(original, 'wallet-check'), ['reading-sources']);
  assert.deepEqual(toggleGuideBookmark(original, 'unknown'), ['wallet-check', 'reading-sources']);
  assert.deepEqual(original, ['reading-sources', 'wallet-check', 'wallet-check', 'unknown']);
});

type Snapshot = { savedIds: readonly string[]; storageAvailable: boolean };
type State = Snapshot & { toggleSaved: (id: string) => void };
type Subscription = (listener: () => void) => () => void;

// Keep the real store's persistence and event handling. Substitute only React's
// subscription boundary and browser I/O to drive failures deterministically.
async function harness(initial: string | null = null) {
  const bookmarks = await loadBookmarks();
  const hookSource = stripTypeScriptTypes(readFileSync(hookPath, 'utf8'))
    .replace(/^import[\s\S]*?from ['"][^'"]+['"];\s*/gm, '')
    .replace(/^export /gm, '');
  const loadHook = new Function('useSyncExternalStore', 'window', ...Object.keys(bookmarks), `${hookSource}\nreturn useGuideBookmarks;`);
  let stored = initial;
  let blockedRead = false;
  let blockedWrite = false;
  let subscribe!: Subscription;
  let getSnapshot!: () => Snapshot;
  let getServerSnapshot!: () => Snapshot;
  const listeners = new Set<(event: StorageEvent) => void>();
  const writes: { key: string; value: string }[] = [];
  const storage = {
    getItem: () => stored,
    setItem: (key: string, value: string) => {
      if (blockedWrite) throw new DOMException('quota', 'QuotaExceededError');
      writes.push({ key, value });
      stored = value;
    },
  };
  const browser = {
    get localStorage() {
      if (blockedRead) throw new DOMException('blocked', 'SecurityError');
      return storage;
    },
    addEventListener: (_name: string, listener: (event: StorageEvent) => void) => listeners.add(listener),
    removeEventListener: (_name: string, listener: (event: StorageEvent) => void) => listeners.delete(listener),
  };
  const useGuideBookmarks = loadHook((register: Subscription, get: () => Snapshot, getServer: () => Snapshot) => {
    subscribe = register;
    getSnapshot = get;
    getServerSnapshot = getServer;
    return get();
  }, browser, ...Object.values(bookmarks)) as () => State;
  useGuideBookmarks();
  let unsubscribe = subscribe(() => {});
  return {
    state: useGuideBookmarks,
    snapshot: () => getSnapshot(),
    serverSnapshot: () => getServerSnapshot(),
    stored: () => stored,
    writes,
    externalWrite(value: string | null) { stored = value; },
    event(newValue: string | null, key: string | null = 'odyssey-osey-saved-guides-v1', area: unknown = storage) {
      const event = { key, oldValue: null, newValue, url: 'https://osey.example/guides', storageArea: area } as StorageEvent;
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

test('SSR stays empty and cached, and unchanged storage preserves snapshot identity', async () => {
  const page = await harness('["wallet-check"]');
  assert.deepEqual(page.serverSnapshot(), { savedIds: [], storageAvailable: true });
  assert.equal(page.serverSnapshot(), page.serverSnapshot());
  const before = page.snapshot();
  page.event('["wallet-check"]');
  assert.equal(page.snapshot(), before);
  assert.deepEqual(page.state().savedIds, ['wallet-check']);
});

test('saving writes only validated IDs under the dedicated bookmark key', async () => {
  const page = await harness('["unknown","reading-sources","reading-sources"]');
  page.state().toggleSaved('wallet-check');
  assert.deepEqual(page.writes, [{ key: 'odyssey-osey-saved-guides-v1', value: '["wallet-check","reading-sources"]' }]);
  page.state().toggleSaved('unknown');
  assert.equal(page.writes.length, 1);
});

test('delayed external events reread the latest storage and preserve a newer same-tab save', async () => {
  const page = await harness();
  page.externalWrite('["wallet-check"]');
  page.state().toggleSaved('node-basics');
  page.event('["wallet-check"]');
  assert.deepEqual(page.state().savedIds, ['wallet-check', 'node-basics']);
  page.state().toggleSaved('node-basics');
  assert.equal(page.stored(), '["wallet-check"]');
  page.externalWrite(null);
  page.state().toggleSaved('node-basics');
  page.event(null, null);
  assert.deepEqual(page.state().savedIds, ['node-basics']);
});

test('external malformed records and clear update visible saves while unrelated storage is ignored', async () => {
  const page = await harness('["wallet-check"]');
  page.externalWrite('["node-basics"]');
  page.event('["node-basics"]', 'other-setting');
  page.event('["node-basics"]', 'odyssey-osey-saved-guides-v1', {});
  assert.deepEqual(page.state().savedIds, ['wallet-check']);
  page.event('["node-basics"]');
  assert.deepEqual(page.state().savedIds, ['node-basics']);
  for (const raw of ['["reading-sources","unknown","wallet-check","wallet-check",2]', '{broken', '{"wallet-check":true}', null]) {
    page.externalWrite(raw);
    page.event(raw, raw === null ? null : 'odyssey-osey-saved-guides-v1');
    assert.deepEqual(page.state().savedIds, raw?.startsWith('[') ? ['wallet-check', 'reading-sources'] : []);
  }
});

test('blocked storage reads retain in-memory saves through events and remounts', async () => {
  const page = await harness('["wallet-check"]');
  page.blockRead();
  page.state().toggleSaved('node-basics');
  page.event(null, null);
  page.remount();
  assert.deepEqual(page.state().savedIds, ['wallet-check', 'node-basics']);
  assert.equal(page.state().storageAvailable, false);
  assert.equal(page.stored(), '["wallet-check"]');
});

test('failed writes preserve the latest memory through same-tab navigation and allow undo', async () => {
  const page = await harness('["wallet-check"]');
  page.blockWrite();
  page.state().toggleSaved('node-basics');
  page.remount();
  assert.deepEqual(page.state().savedIds, ['wallet-check', 'node-basics']);
  assert.equal(page.state().storageAvailable, false);
  page.state().toggleSaved('wallet-check');
  assert.deepEqual(page.state().savedIds, ['node-basics']);
  assert.equal(page.stored(), '["wallet-check"]');
});

test('a delayed event for unchanged persisted data cannot erase a failed-write memory save', async () => {
  const page = await harness('["wallet-check"]');
  page.blockWrite();
  page.state().toggleSaved('node-basics');
  page.event('["wallet-check"]');
  assert.deepEqual(page.state().savedIds, ['wallet-check', 'node-basics']);
  assert.equal(page.state().storageAvailable, false);
  page.remount();
  assert.deepEqual(page.state().savedIds, ['wallet-check', 'node-basics']);
  page.state().toggleSaved('wallet-check');
  page.event('["wallet-check"]');
  assert.deepEqual(page.state().savedIds, ['node-basics']);
  assert.equal(page.state().storageAvailable, false);
});

test('a persisted change after a failed write supersedes memory, including a real clear', async () => {
  for (const raw of ['["reading-sources"]', null]) {
    const page = await harness('["wallet-check"]');
    page.blockWrite();
    page.state().toggleSaved('node-basics');
    page.externalWrite(raw);
    page.event(raw, raw === null ? null : 'odyssey-osey-saved-guides-v1');
    assert.deepEqual(page.state().savedIds, raw === null ? [] : ['reading-sources']);
    assert.equal(page.state().storageAvailable, true);
    page.remount();
    assert.deepEqual(page.state().savedIds, raw === null ? [] : ['reading-sources']);
  }
});

for (const raw of [null, '["reading-sources"]']) {
  test(`a missed ${raw === null ? 'clear' : 'replacement'} cannot resurrect failed-write bookmarks after remount`, async () => {
    const page = await harness('["wallet-check"]');
    page.blockWrite();
    page.state().toggleSaved('node-basics');
    assert.equal(page.state().storageAvailable, false);
    page.unmount();
    assert.equal(page.listenerCount(), 0);
    page.externalWrite(raw);
    page.event(raw, raw === null ? null : 'odyssey-osey-saved-guides-v1');
    page.allowWrite();
    page.remount();
    assert.deepEqual(page.state().savedIds, raw === null ? [] : ['reading-sources']);
    assert.equal(page.state().storageAvailable, true);

    page.state().toggleSaved('signup-guide');
    assert.equal(page.stored(), raw === null ? '["signup-guide"]' : '["signup-guide","reading-sources"]');
  });
}

test('the store removes its storage event listener after the last subscriber leaves', async () => {
  const page = await harness('["wallet-check"]');
  assert.equal(page.listenerCount(), 1);
  page.unmount();
  assert.equal(page.listenerCount(), 0);
  page.externalWrite('["node-basics"]');
  page.event('["node-basics"]');
  assert.deepEqual(page.state().savedIds, ['wallet-check']);
});

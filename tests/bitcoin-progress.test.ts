import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BITCOIN_PROGRESS_KEY,
  createBitcoinProgressStore,
  parseBitcoinProgress,
  selectBitcoinResume,
} from '../src/lib/bitcoin-progress.ts';

const first = 'btc-money-and-trust';
const second = 'btc-what-is-bitcoin';
const last = 'btc-reading-and-verifying';

function storedProgress(readIds: string[], lastVisitedId: string | null = null) {
  return JSON.stringify({ readIds, lastVisitedId });
}

function storageFixture(initial: string | null = null) {
  const values = new Map<string, string>();
  if (initial !== null) values.set(BITCOIN_PROGRESS_KEY, initial);
  values.set('odyssey-osey-reading-progress-v1', '["01","05"]');
  let blockedRead = false;
  let blockedWrite = false;
  let writeAttempts = 0;
  const storage = {
    getItem(key: string) {
      if (blockedRead) throw new Error('Storage blocked');
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      writeAttempts++;
      if (blockedWrite) throw new Error('Quota exceeded');
      values.set(key, value);
    },
  };
  return {
    store: createBitcoinProgressStore(() => storage),
    values,
    writeAttempts: () => writeAttempts,
    blockRead() { blockedRead = true; },
    allowRead() { blockedRead = false; },
    blockWrite() { blockedWrite = true; },
    allowWrite() { blockedWrite = false; },
  };
}

test('Bitcoin progress rejects numeric, unknown and duplicate IDs without importing ODYSSEY progress', () => {
  assert.deepEqual(parseBitcoinProgress(storedProgress([last, '01', first, first, 'btc-unknown', 'constructor'])), {
    readIds: [first, last], lastVisitedId: null,
  });
  assert.deepEqual(parseBitcoinProgress(storedProgress(['01'], '05')), { readIds: [], lastVisitedId: null });
  for (const raw of [null, '', '{bad', 'null', '[]', '["01"]', '{"readIds":"btc-money-and-trust"}']) {
    assert.deepEqual(parseBitcoinProgress(raw), { readIds: [], lastVisitedId: null });
  }
});

test('marking and undoing a Bitcoin lesson writes only its independent course key', () => {
  const page = storageFixture();
  page.store.refresh();
  page.store.toggleRead(first);
  page.store.visit(second);
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first], lastVisitedId: second, storageAvailable: true });
  assert.equal(page.values.get('odyssey-osey-reading-progress-v1'), '["01","05"]');
  page.store.toggleRead(first);
  page.store.toggleRead('01');
  page.store.visit('02');
  assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: [], lastVisitedId: second });
});

test('blocked storage keeps manual marks and visits in memory through refreshes', () => {
  const page = storageFixture(storedProgress([first]));
  page.store.refresh();
  page.blockRead();
  page.store.toggleRead(second);
  page.store.visit(last);
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, second], lastVisitedId: last, storageAvailable: false });
  page.store.toggleRead(first);
  assert.deepEqual(page.store.getSnapshot().readIds, [second]);
});

test('failed writes survive remount refresh and stale events, then retry the complete in-memory state', () => {
  const page = storageFixture(storedProgress([first]));
  page.store.refresh();
  page.blockWrite();
  page.store.toggleRead(second);
  page.store.visit(last);
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, second], lastVisitedId: last, storageAvailable: false });
  page.allowWrite();
  page.store.toggleRead(first);
  assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: [second], lastVisitedId: last });
  assert.equal(page.store.getSnapshot().storageAvailable, true);
});

test('a fresh other-tab write is merged before a toggle and a delayed event cannot rewind it', () => {
  const page = storageFixture();
  page.store.refresh();
  page.values.set(BITCOIN_PROGRESS_KEY, storedProgress([last], last));
  page.store.toggleRead(first);
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, last], lastVisitedId: last, storageAvailable: true });
});

test('markRead is idempotent and leaves the separate manual undo available', () => {
  const page = storageFixture();
  page.store.refresh();
  page.store.visit(second);
  page.store.markRead(first);
  page.store.markRead(first);
  page.store.markRead('01');
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first], lastVisitedId: second, storageAvailable: true });
  assert.equal(page.values.get('odyssey-osey-reading-progress-v1'), '["01","05"]');
  page.store.toggleRead(first);
  assert.deepEqual(page.store.getSnapshot().readIds, []);
});

test('markRead preserves a current lesson and other reads saved by a newer tab', () => {
  const page = storageFixture();
  page.store.refresh();
  page.values.set(BITCOIN_PROGRESS_KEY, storedProgress([first, last], last));
  page.store.markRead(first);
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, last], lastVisitedId: last, storageAvailable: true });
  page.store.markRead(second);
  assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: [first, second, last], lastVisitedId: last });
});

test('blocked writes keep an idempotent mark through refresh and retry all in-memory reads', () => {
  const page = storageFixture(storedProgress([last], last));
  page.store.refresh();
  page.blockWrite();
  page.store.markRead(first);
  page.store.markRead(first);
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, last], lastVisitedId: last, storageAvailable: false });
  page.allowWrite();
  page.store.markRead(second);
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, second, last], lastVisitedId: last, storageAvailable: true });
  assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: [first, second, last], lastVisitedId: last });
});

test('markRead recovery merges failed local additions with a newer tab before writing', () => {
  const page = storageFixture();
  page.store.refresh();
  page.blockWrite();
  page.store.markRead(first);
  assert.equal(page.store.getSnapshot().storageAvailable, false);
  page.allowWrite();
  page.values.set(BITCOIN_PROGRESS_KEY, storedProgress([last], last));
  page.store.markRead(second);
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, second, last], lastVisitedId: last, storageAvailable: true });
  assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: [first, second, last], lastVisitedId: last });
});

test('a next-page visit after a failed mark preserves newer reads and records its own latest visit', () => {
  const page = storageFixture();
  page.store.visit(first);
  page.blockWrite();
  page.store.markRead(first);
  page.allowWrite();
  page.values.set(BITCOIN_PROGRESS_KEY, storedProgress([last], last));
  page.store.visit(second);
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, last], lastVisitedId: second, storageAvailable: true });
  assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: [first, last], lastVisitedId: second });
});

test('subscription refresh preserves an unsaved mark without writing before the next-page visit persists it', () => {
  const page = storageFixture();
  page.store.visit(first);
  page.blockWrite();
  page.store.markRead(first);
  page.allowWrite();
  page.values.set(BITCOIN_PROGRESS_KEY, storedProgress([last], last));
  const attempts = page.writeAttempts();
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, last], lastVisitedId: last, storageAvailable: false });
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, last], lastVisitedId: last, storageAvailable: false });
  assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: [last], lastVisitedId: last });
  assert.equal(page.writeAttempts(), attempts, 'Subscription refresh cannot save an in-memory mark');
  page.store.visit(second);
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, last], lastVisitedId: second, storageAvailable: true });
  assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: [first, last], lastVisitedId: second });
  assert.equal(page.writeAttempts(), attempts + 1);
});

test('changed-record refresh preserves newer removals while carrying only known pending additions into the next write', () => {
  const third = 'btc-blocks-miners-and-nodes';
  const page = storageFixture(storedProgress([first], first));
  page.store.refresh();
  page.blockWrite();
  page.store.markRead(second);
  page.allowWrite();
  const attempts = page.writeAttempts();
  page.values.set(BITCOIN_PROGRESS_KEY, storedProgress([last], last));
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot(), { readIds: [second, last], lastVisitedId: last, storageAvailable: false });
  page.values.set(BITCOIN_PROGRESS_KEY, storedProgress([]));
  page.store.refresh();
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot(), { readIds: [second], lastVisitedId: null, storageAvailable: false });
  assert.equal(page.writeAttempts(), attempts);
  page.store.visit(third);
  assert.deepEqual(page.store.getSnapshot(), { readIds: [second], lastVisitedId: third, storageAvailable: true });
  assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: [second], lastVisitedId: third });
});

test('refresh can acknowledge a pending mark already persisted by another tab without writing', () => {
  const page = storageFixture();
  page.store.refresh();
  page.blockWrite();
  page.store.markRead(first);
  const attempts = page.writeAttempts();
  page.values.set(BITCOIN_PROGRESS_KEY, storedProgress([first, last], last));
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, last], lastVisitedId: last, storageAvailable: true });
  assert.equal(page.writeAttempts(), attempts);
});

test('refresh without a readable failure baseline adopts the newer record without guessing local additions', () => {
  const page = storageFixture(storedProgress([first], first));
  page.store.refresh();
  page.blockRead();
  page.store.markRead(second);
  const attempts = page.writeAttempts();
  page.values.set(BITCOIN_PROGRESS_KEY, storedProgress([last], last));
  page.allowRead();
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot(), { readIds: [last], lastVisitedId: last, storageAvailable: true });
  assert.equal(page.writeAttempts(), attempts);
});

test('toggle recovery preserves newer reads and removals while applying the current explicit toggle', () => {
  const third = 'btc-blocks-miners-and-nodes';
  for (const [id, expectedReadIds] of [[third, [second, third, last]], [second, [last]]] as const) {
    const page = storageFixture(storedProgress([first], first));
    page.store.refresh();
    page.blockWrite();
    page.store.markRead(second);
    page.allowWrite();
    page.values.set(BITCOIN_PROGRESS_KEY, storedProgress([last], last));
    page.store.toggleRead(id);
    assert.deepEqual(page.store.getSnapshot(), { readIds: expectedReadIds, lastVisitedId: last, storageAvailable: true });
    assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: expectedReadIds, lastVisitedId: last });
  }
});

test('a newer tab wins over stale baseline reads and visits while failed local additions survive markRead recovery', () => {
  const third = 'btc-blocks-miners-and-nodes';
  const page = storageFixture(storedProgress([first], first));
  page.store.refresh();
  page.blockWrite();
  page.store.markRead(second);
  page.store.visit(second);
  page.allowWrite();
  page.values.set(BITCOIN_PROGRESS_KEY, storedProgress([last], last));
  page.store.markRead(third);
  assert.deepEqual(page.store.getSnapshot(), { readIds: [second, third, last], lastVisitedId: last, storageAvailable: true });
  assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: [second, third, last], lastVisitedId: last });
});

test('an unchanged failed baseline cannot rewind local undo and visit during markRead recovery', () => {
  const page = storageFixture(storedProgress([first], first));
  page.store.refresh();
  page.blockWrite();
  page.store.toggleRead(first);
  page.store.visit(second);
  page.store.refresh();
  page.allowWrite();
  page.store.markRead(last);
  assert.deepEqual(page.store.getSnapshot(), { readIds: [last], lastVisitedId: second, storageAvailable: true });
  assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: [last], lastVisitedId: second });
});

test('markRead recovery without a readable baseline preserves the newer record rather than guessing stale local deltas', () => {
  const third = 'btc-blocks-miners-and-nodes';
  const page = storageFixture(storedProgress([first], first));
  page.store.refresh();
  page.blockRead();
  page.store.markRead(second);
  assert.deepEqual(page.store.getSnapshot(), { readIds: [first, second], lastVisitedId: first, storageAvailable: false });
  page.values.set(BITCOIN_PROGRESS_KEY, storedProgress([last], last));
  page.allowRead();
  page.store.markRead(third);
  assert.deepEqual(page.store.getSnapshot(), { readIds: [third, last], lastVisitedId: last, storageAvailable: true });
  assert.deepEqual(JSON.parse(page.values.get(BITCOIN_PROGRESS_KEY)!), { readIds: [third, last], lastVisitedId: last });
});

test('markRead stays in the tab when storage access is denied from the start', () => {
  const store = createBitcoinProgressStore(() => { throw new Error('Access denied'); });
  store.refresh();
  store.markRead(first);
  store.markRead(first);
  store.markRead('01');
  store.refresh();
  assert.deepEqual(store.getSnapshot(), { readIds: [first], lastVisitedId: null, storageAvailable: false });
});

test('resume selects the last unread visit, the first unread lesson, then the completed state', () => {
  assert.equal(selectBitcoinResume({ readIds: [], lastVisitedId: second }), second);
  assert.equal(selectBitcoinResume({ readIds: [second], lastVisitedId: second }), first);
  assert.equal(selectBitcoinResume({ readIds: ['01'], lastVisitedId: '05' }), first);
  assert.equal(selectBitcoinResume({ readIds: [first, second, 'btc-blocks-miners-and-nodes', 'btc-wallets-and-keys', 'btc-transactions-and-fees', 'btc-lightning-payments', 'btc-risks-and-scams', last], lastVisitedId: last }), null);
});

test('server snapshots stay referentially stable and never access browser storage', () => {
  let storageReads = 0;
  const store = createBitcoinProgressStore(() => { storageReads++; throw new Error('No browser'); });
  const server = store.getServerSnapshot();
  assert.strictEqual(store.getServerSnapshot(), server);
  assert.strictEqual(store.getSnapshot(), server);
  assert.equal(storageReads, 0);
  store.refresh();
  assert.equal(store.getSnapshot().storageAvailable, false);
  assert.strictEqual(store.getServerSnapshot(), server);
  assert.equal(server.storageAvailable, true);
});

test('denied localStorage access from the first visit retains only explicit valid in-tab progress', () => {
  const store = createBitcoinProgressStore(() => { throw new Error('Access denied'); });
  store.refresh();
  store.visit(second);
  store.toggleRead(first);
  store.toggleRead('01');
  store.refresh();
  assert.deepEqual(store.getSnapshot(), { readIds: [first], lastVisitedId: second, storageAvailable: false });
});

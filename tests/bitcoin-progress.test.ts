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
  const storage = {
    getItem(key: string) {
      if (blockedRead) throw new Error('Storage blocked');
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (blockedWrite) throw new Error('Quota exceeded');
      values.set(key, value);
    },
  };
  return {
    store: createBitcoinProgressStore(() => storage),
    values,
    blockRead() { blockedRead = true; },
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

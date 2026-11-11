import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { parsePresenceResponse } from '../src/i18n/presence-labels.ts';
import { hasTrackingOptOut } from '../src/i18n/privacy-signals.ts';

type Timer = { at: number; repeat?: number; run: () => void };
type FetchReply = (signal: AbortSignal) => Promise<Response>;
type PresenceApi = {
  presenceSnapshot: () => number | null;
  presenceServerSnapshot: () => null;
  subscribePresence: (listener: () => void) => () => void;
  startPresenceTracking: () => () => void;
  presencePreferenceSnapshot: () => string;
  setPresencePreference: (enabled: boolean) => boolean;
};
const preferenceKey = 'osey-presence-preference-v1';

// Run a fresh copy of the actual shared store; substitute only browser I/O and
// the clock. The production parser, request gates, cache and cleanup all run.
function harness(options: {
  dnt?: string; windowDnt?: string; gpc?: boolean; visible?: boolean; online?: boolean;
  replies?: FetchReply[]; saved?: string | null; writesBlocked?: boolean;
} = {}) {
  const source = stripTypeScriptTypes(readFileSync(new URL('../src/i18n/presence-client-store.ts', import.meta.url), 'utf8'))
    .replace(/^import[^\n]+\n/gm, '').replace(/^export /gm, '');
  let now = 1_000_000;
  let sequence = 0;
  let visible = options.visible ?? true;
  let online = options.online ?? true;
  let saved = options.saved === undefined ? 'enabled' : options.saved;
  const timers = new Map<number, Timer>();
  const requests: { url: string; init: RequestInit }[] = [];
  const replies = [...options.replies ?? []];
  const windowEvents = new EventTarget();
  const documentEvents = new EventTarget();
  const registered = new Set<string>();
  const addTimer = (run: () => void, delay: number, repeat?: number) => {
    const id = ++sequence;
    timers.set(id, { at: now + delay, run, repeat });
    return id;
  };
  const browser = {
    doNotTrack: options.windowDnt,
    localStorage: {
      getItem(key: string) { assert.equal(key, preferenceKey); return saved; },
      setItem(key: string, value: string) {
        assert.equal(key, preferenceKey);
        if (options.writesBlocked) throw Error('denied');
        saved = value;
      },
    },
    setTimeout: (run: () => void, delay: number) => addTimer(run, delay),
    setInterval: (run: () => void, delay: number) => addTimer(run, delay, delay),
    clearInterval: (id: number) => timers.delete(id),
    addEventListener(name: string, listener: EventListener) { registered.add('window:' + name); windowEvents.addEventListener(name, listener); },
    removeEventListener(name: string, listener: EventListener) { registered.delete('window:' + name); windowEvents.removeEventListener(name, listener); },
  };
  const document = {
    get visibilityState() { return visible ? 'visible' : 'hidden'; },
    addEventListener(name: string, listener: EventListener) { registered.add('document:' + name); documentEvents.addEventListener(name, listener); },
    removeEventListener(name: string, listener: EventListener) { registered.delete('document:' + name); documentEvents.removeEventListener(name, listener); },
  };
  const navigator = { get onLine() { return online; }, doNotTrack: options.dnt, globalPrivacyControl: options.gpc };
  const fetch = async (url: string, init: RequestInit) => {
    requests.push({ url, init });
    return replies.length ? replies.shift()!(init.signal as AbortSignal) : Response.json({ available: true, active: 101, windowSeconds: 300 });
  };
  const load = new Function('window', 'document', 'navigator', 'fetch', 'Date', 'AbortController', 'clearTimeout', 'parsePresenceResponse', 'hasTrackingOptOut',
    `${source}\nreturn {presenceSnapshot, presenceServerSnapshot, subscribePresence, startPresenceTracking, presencePreferenceSnapshot, setPresencePreference};`);
  const api = load(browser, document, navigator, fetch, { now: () => now }, AbortController, (id: number) => timers.delete(id), parsePresenceResponse, hasTrackingOptOut) as PresenceApi;
  const snapshots: (number | null)[] = [];
  const unsubscribe = api.subscribePresence(() => snapshots.push(api.presenceSnapshot()));
  const stop = api.startPresenceTracking();
  const flush = async () => { for (let turn = 0; turn < 20; turn++) await Promise.resolve(); };
  return {
    api, requests, snapshots, replies, flush,
    activity(type = 'pointerdown') { windowEvents.dispatchEvent(new Event(type)); },
    storage(value: string | null, key: string | null = preferenceKey) {
      saved = value;
      const event = new Event('storage');
      Object.assign(event, { key });
      windowEvents.dispatchEvent(event);
    },
    visibility(value: boolean) { visible = value; documentEvents.dispatchEvent(new Event('visibilitychange')); },
    online(value: boolean) { online = value; windowEvents.dispatchEvent(new Event(value ? 'online' : 'offline')); },
    async advance(milliseconds: number) {
      const until = now + milliseconds;
      while (true) {
        const next = [...timers.entries()].filter(([, timer]) => timer.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        const [id, timer] = next;
        now = timer.at;
        if (timer.repeat) timer.at += timer.repeat;
        else timers.delete(id);
        timer.run();
        await flush();
      }
      now = until;
      await flush();
    },
    listenerCount: () => registered.size,
    timerCount: () => timers.size,
    close() { stop(); unsubscribe(); },
  };
}

test('presence sends one private bodyless POST and throttles ordinary browser activity for 180 seconds', async () => {
  const page = harness();
  try {
    assert.equal(page.api.presenceServerSnapshot(), null);
    assert.equal(page.api.presenceSnapshot(), null);
    await page.flush();
    assert.equal(page.api.presenceSnapshot(), 101);
    assert.equal(page.requests.length, 1);
    const { url, init } = page.requests[0];
    assert.equal(url, '/api/presence');
    assert.equal(init.method, 'POST');
    assert.equal(init.body, undefined);
    assert.equal(init.credentials, 'same-origin');
    assert.equal(init.cache, 'no-store');
    assert.equal(init.referrerPolicy, 'no-referrer');
    assert.ok(init.signal instanceof AbortSignal);
    assert.deepEqual(page.snapshots, [101]);
    for (const event of ['scroll', 'keydown', 'pointerdown']) page.activity(event);
    await page.advance(179_999);
    assert.equal(page.requests.length, 1);
    await page.advance(1);
    assert.equal(page.requests.length, 2);
    assert.deepEqual(page.snapshots, [101], 'unchanged live values do not notify React unnecessarily');
  } finally { page.close(); }
});

test('a quick visible return restores only a fresh confirmed count without another poll', async () => {
  const page = harness();
  try {
    await page.flush();
    page.visibility(false);
    assert.equal(page.api.presenceSnapshot(), null);
    await page.advance(20_000);
    page.visibility(true);
    assert.equal(page.api.presenceSnapshot(), 101, 'confirmed count returns synchronously during the throttle window');
    await page.flush();
    assert.equal(page.requests.length, 1);
  } finally { page.close(); }
});

test('hidden, offline and inactive browsers hide status and pause polls until real activity resumes', async () => {
  const page = harness();
  try {
    await page.flush();
    page.visibility(false);
    await page.advance(600_000);
    assert.equal(page.api.presenceSnapshot(), null);
    assert.equal(page.requests.length, 1);
    page.visibility(true);
    await page.flush();
    assert.equal(page.requests.length, 2);
    assert.equal(page.api.presenceSnapshot(), 101);
    page.online(false);
    assert.equal(page.api.presenceSnapshot(), null);
    await page.advance(360_000);
    assert.equal(page.requests.length, 2);
    page.online(true);
    await page.flush();
    assert.equal(page.requests.length, 3);
    await page.advance(300_000);
    assert.equal(page.api.presenceSnapshot(), null, 'five minutes without activity removes the count');
    const before = page.requests.length;
    await page.advance(360_000);
    assert.equal(page.requests.length, before, 'inactivity never sends idle heartbeats indefinitely');
    page.activity('scroll');
    await page.flush();
    assert.equal(page.requests.length, before + 1);
    assert.equal(page.api.presenceSnapshot(), 101);
  } finally { page.close(); }
});

test('503 responses stay hidden and back off for 600 seconds even under continuous activity', async () => {
  const page = harness({ replies: [async () => Response.json({ available: false }, { status: 503 })] });
  try {
    await page.flush();
    assert.equal(page.api.presenceSnapshot(), null);
    for (let step = 0; step < 5; step++) { page.activity(); await page.advance(100_000); }
    page.activity();
    await page.advance(99_999);
    assert.equal(page.requests.length, 1);
    await page.advance(1);
    assert.equal(page.requests.length, 2);
    assert.equal(page.api.presenceSnapshot(), 101);
  } finally { page.close(); }
});

test('a network failure invalidates the prior confirmed cache before a quick visible return', async () => {
  let completeFirst!: (response: Response) => void;
  const page = harness({ replies: [
    () => new Promise(resolve => { completeFirst = resolve; }),
    async () => { throw new TypeError('network unavailable'); },
  ] });
  try {
    await page.advance(5_000);
    completeFirst(Response.json({ available: true, active: 101, windowSeconds: 300 }));
    await page.flush();
    assert.equal(page.api.presenceSnapshot(), 101);
    await page.advance(175_000);
    assert.equal(page.requests.length, 2);
    assert.equal(page.api.presenceSnapshot(), null);
    page.visibility(false);
    page.visibility(true);
    assert.equal(page.api.presenceSnapshot(), null, 'known failed transport must not restore an older count from cache');
    await page.flush();
    assert.equal(page.requests.length, 2, 'failure still honors the quota backoff');
  } finally { page.close(); }
});

test('DNT and global privacy control suppress presence requests and activity listeners', async () => {
  for (const options of [{ dnt: '1' }, { dnt: 'yes' }, { dnt: 'YES' }, { windowDnt: '1' }, { windowDnt: 'yes' }, { gpc: true }]) {
    const page = harness(options);
    try {
      page.activity();
      page.visibility(false);
      page.visibility(true);
      await page.advance(900_000);
      assert.equal(page.requests.length, 0);
      assert.equal(page.api.presenceSnapshot(), null);
      assert.equal(page.listenerCount(), 2, 'only preference synchronization remains');
      assert.equal(page.timerCount(), 0);
    } finally { page.close(); }
  }
});

test('cleanup aborts an in-flight request and removes every timer and browser listener', async () => {
  const page = harness({ replies: [signal => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true }))] });
  assert.equal(page.requests.length, 1);
  assert.equal(page.requests[0].init.signal?.aborted, false);
  assert.equal(page.listenerCount(), 8);
  page.close();
  await page.flush();
  assert.equal(page.requests[0].init.signal?.aborted, true);
  assert.equal(page.api.presenceSnapshot(), null);
  assert.equal(page.listenerCount(), 0);
  assert.equal(page.timerCount(), 0);
  page.activity();
  page.visibility(false);
  page.visibility(true);
  page.online(true);
  await page.advance(900_000);
  assert.equal(page.requests.length, 1);
});

test('presence defaults off, follows saved choices across tabs and aborts the current request on opt-out', async () => {
  const page = harness({ saved: null, replies: [signal => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
  })] });
  try {
    assert.equal(page.api.presencePreferenceSnapshot(), 'disabled');
    page.activity();
    await page.advance(900_000);
    assert.equal(page.requests.length, 0);
    assert.equal(page.api.setPresencePreference(true), true);
    assert.equal(page.requests.length, 1);
    page.storage('disabled');
    assert.equal(page.requests[0].init.signal?.aborted, true);
    await page.flush();
    assert.equal(page.api.presenceSnapshot(), null);
    assert.equal(page.timerCount(), 0);
    page.storage('enabled');
    await page.flush();
    assert.equal(page.api.presenceSnapshot(), 101);
    assert.equal(page.api.setPresencePreference(false), true);
    assert.equal(page.api.presenceSnapshot(), null);
    page.activity();
    await page.advance(900_000);
    assert.equal(page.requests.length, 2);
  } finally { page.close(); }
});

test('a blocked presence preference write stops heartbeats even if the old choice remains readable', async () => {
  const page = harness({ writesBlocked: true });
  try {
    await page.flush();
    assert.equal(page.api.presenceSnapshot(), 101);
    assert.equal(page.api.setPresencePreference(false), false);
    assert.equal(page.api.presencePreferenceSnapshot(), 'unavailable');
    assert.equal(page.api.presenceSnapshot(), null);
    await page.advance(900_000);
    assert.equal(page.requests.length, 1);
  } finally { page.close(); }
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import guides from '../src/data/guides.json' with { type: 'json' };
import type { ReadingPosition } from '../src/lib/guide-reading-position.ts';

const guideRevision = (id: string) => guides.find(guide => guide.id === id)!.updatedAt;
const first = { guideId: 'project-overview', updatedAt: guideRevision('project-overview'), section: 'section-2', ratio: 0.4 };
const second = { guideId: 'node-basics', updatedAt: guideRevision('node-basics'), section: 'section-2', ratio: 0.2 };
type Subscription = (listener: () => void) => () => void;
let sequence = 0;

// Execute the real hook/store, substituting only React's subscription boundary
// and browser I/O so restoration, invalidation and denied storage are observable.
async function harness(initial: string | null = null) {
  const api = await import(new URL(`../src/lib/guide-reading-position.ts?resume=${sequence++}`, import.meta.url).href) as typeof import('../src/lib/guide-reading-position.ts');
  const source = stripTypeScriptTypes(readFileSync(new URL('../src/components/use-guide-reading-resume.ts', import.meta.url), 'utf8'))
    .replace(/^import[\s\S]*?from ['"][^'"]+['"];\s*/gm, '')
    .replace(/^export /gm, '');
  let raw = initial;
  let blocked = false;
  let visibility = 'visible';
  const events = new EventTarget();
  const documentEvents = new EventTarget();
  const registered = new Set<string>();
  const storage = { getItem: () => raw, setItem: (_key: string, next: string) => { raw = next; } };
  const browser = {
    get localStorage() { if (blocked) throw new DOMException('denied', 'SecurityError'); return storage; },
    dispatchEvent: events.dispatchEvent.bind(events),
    addEventListener(name: string, listener: EventListener) { registered.add(name); events.addEventListener(name, listener); },
    removeEventListener(name: string, listener: EventListener) { registered.delete(name); events.removeEventListener(name, listener); },
  };
  const doc = { get visibilityState() { return visibility; }, addEventListener: documentEvents.addEventListener.bind(documentEvents), removeEventListener: documentEvents.removeEventListener.bind(documentEvents) };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: browser });
  let subscribe!: Subscription;
  let getSnapshot!: () => ReadingPosition | null;
  let getServerSnapshot!: () => ReadingPosition | null;
  const load = new Function('useSyncExternalStore', 'window', 'document', ...Object.keys(api), `${source}\nreturn useGuideReadingResume;`);
  const useResume = load((register: Subscription, get: () => ReadingPosition | null, getServer: () => ReadingPosition | null) => {
    subscribe = register; getSnapshot = get; getServerSnapshot = getServer; return get();
  }, browser, doc, ...Object.values(api)) as () => ReadingPosition | null;
  useResume();
  let unsubscribe = subscribe(() => {});
  return {
    api, snapshot: () => getSnapshot(), serverSnapshot: () => getServerSnapshot(),
    write(value: string | null) { raw = value; }, block() { blocked = true; },
    storageEvent(key: string | null = api.GUIDE_READING_POSITION_KEY, area: unknown = storage) {
      const event = new Event('storage'); Object.defineProperties(event, { key: { value: key }, storageArea: { value: area } }); events.dispatchEvent(event);
    },
    focus() { events.dispatchEvent(new Event('focus')); },
    visibility(value: string) { visibility = value; documentEvents.dispatchEvent(new Event('visibilitychange')); },
    remount() { unsubscribe(); unsubscribe = subscribe(() => {}); },
    listenerCount: () => registered.size,
    close() { unsubscribe(); Reflect.deleteProperty(globalThis, 'window'); },
  };
}

test('guide discovery is empty on SSR and invalid records never create a resume entry', async () => {
  const page = await harness(JSON.stringify([{ ...first, updatedAt: 'stale' }, { ...second, section: 'removed' }]));
  try {
    assert.equal(page.serverSnapshot(), null);
    assert.equal(page.snapshot(), null);
    page.write('{broken'); page.storageEvent();
    assert.equal(page.snapshot(), null);
  } finally { page.close(); }
});

test('mounted resume cues track the latest valid record and clear on genuine external removal', async () => {
  const page = await harness(JSON.stringify([first, second]));
  try {
    assert.deepEqual(page.snapshot(), second);
    const before = page.snapshot(); page.storageEvent();
    assert.equal(page.snapshot(), before, 'unchanged storage keeps a stable React snapshot');
    page.write(JSON.stringify([second, first])); page.storageEvent('unrelated'); page.storageEvent(page.api.GUIDE_READING_POSITION_KEY, {});
    assert.deepEqual(page.snapshot(), second, 'unrelated keys and storage areas are ignored');
    page.storageEvent(); assert.deepEqual(page.snapshot(), first);
    page.write(null); page.storageEvent(null);
    assert.equal(page.snapshot(), null, 'a clear removes both shortcut and row cue');
  } finally { page.close(); }
});

test('same-tab reading and start-over refresh cues through denied-storage route remounts', async () => {
  const page = await harness(JSON.stringify([second]));
  try {
    page.api.saveReadingPosition(first); assert.deepEqual(page.snapshot(), first);
    page.api.clearReadingPosition(first.guideId); assert.deepEqual(page.snapshot(), second);
    page.block();
    assert.equal(page.api.saveReadingPosition(first), false);
    page.remount(); assert.deepEqual(page.snapshot(), first);
    assert.equal(page.api.clearReadingPosition(first.guideId), false);
    assert.deepEqual(page.snapshot(), second);
    assert.equal(page.listenerCount(), 3);
  } finally { page.close(); }
  assert.equal(page.listenerCount(), 0);
});

test('returning focus and visible tabs reconcile missed changes without reviving stale revisions', async () => {
  const page = await harness(JSON.stringify([first]));
  try {
    page.write(JSON.stringify([second])); page.focus(); assert.deepEqual(page.snapshot(), second);
    page.write(JSON.stringify([{ ...second, updatedAt: 'old' }]));
    page.visibility('hidden'); assert.deepEqual(page.snapshot(), second);
    page.visibility('visible'); assert.equal(page.snapshot(), null);
  } finally { page.close(); }
});

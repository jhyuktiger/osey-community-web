import assert from 'node:assert/strict';
import test from 'node:test';
import { createCatalogUrlWriter, shouldFlushCatalogKey } from '../src/i18n/catalog-url-state.ts';

function fixture(url = '/academy') {
  let current = url, now = 0, next = 0, denied = false;
  const tasks = new Map<number, { at: number; run: () => void }>();
  const writes: string[] = [], applied: string[] = [];
  const writer = createCatalogUrlWriter({
    current: () => current,
    replace: value => { if (denied) throw new DOMException('history limited', 'SecurityError'); writes.push(value); current = value; },
    setTimer: (run, delay) => { const id = ++next; tasks.set(id, { at: now + delay, run }); return id; },
    clearTimer: id => { tasks.delete(id); },
    applied: value => applied.push(value),
  });
  const advance = (ms: number) => { now += ms; for (const [id, task] of [...tasks]) if (task.at <= now) { tasks.delete(id); task.run(); } };
  return { writer, writes, applied, advance, navigate: (value: string) => { current = value; }, deny: (value: boolean) => { denied = value; } };
}

// Replacing on every keystroke exceeds native WebKit's finite write window.
test('a continuous search edit coalesces to the latest URL without filtering input', () => {
  const f = fixture();
  for (let index = 0; index < 160; index++) { f.writer.schedule(`/academy?q=q${index}`); f.advance(10); }
  assert.deepEqual(f.writes, []);
  f.advance(300);
  assert.deepEqual(f.writes, ['/academy?q=q159']);
  assert.deepEqual(f.applied, ['/academy?q=q159']);
});

test('navigation can flush the latest source URL once before the debounce finishes', () => {
  const f = fixture('/en/guides?view=grid#guide-results');
  f.writer.schedule('/en/guides?q=node&view=grid#guide-results');
  f.writer.flush(); f.advance(1000);
  assert.deepEqual(f.writes, ['/en/guides?q=node&view=grid#guide-results']);
});

test('queued writes cannot overwrite a destination or an external same-path navigation', () => {
  for (const destination of ['/academy/01', '/academy?q=restored']) {
    const f = fixture(); f.writer.schedule('/academy?q=draft'); f.navigate(destination); f.advance(1000);
    assert.deepEqual(f.writes, [], destination);
  }
});

test('duplicate destinations and disposed pending edits create no history writes', () => {
  const f = fixture('/guides?q=node');
  f.writer.schedule('/guides?q=node'); f.advance(1000);
  f.writer.schedule('/guides?q=other'); f.writer.cancel(); f.advance(1000); f.writer.flush();
  assert.deepEqual(f.writes, []);
});

test('history denial does not throw or claim a URL was applied, and a later edit can recover', () => {
  const f = fixture(); f.deny(true); f.writer.schedule('/academy?q=draft');
  assert.doesNotThrow(() => f.advance(1000));
  assert.deepEqual(f.applied, []);
  f.deny(false); f.writer.schedule('/academy?q=latest'); f.writer.flush();
  assert.deepEqual(f.writes, ['/academy?q=latest']);
  assert.deepEqual(f.applied, ['/academy?q=latest']);
});

test('a catalog writer rejects another path and cancels after its source route changes', () => {
  const f = fixture('/vi/guides');
  f.writer.schedule('/guides?q=wrong-language'); f.advance(1000);
  f.navigate('/vi/academy'); f.writer.schedule('/vi/guides?q=stale'); f.advance(1000);
  assert.deepEqual(f.writes, []);
});

// Keyboard editing must not bypass the timer that protects native History quotas.
test('fast space entry in an editor keeps URL writes coalesced until the debounce ends', () => {
  assert.equal(shouldFlushCatalogKey({ key: ' ', editing: true }), false);
  const f = fixture();
  let q = '';
  for (let index = 0; index < 160; index++) {
    if (shouldFlushCatalogKey({ key: ' ', editing: true })) f.writer.flush();
    q += ' ';
    f.writer.schedule(`/academy?${new URLSearchParams({ q })}`);
    f.advance(10);
  }
  assert.deepEqual(f.writes, []);
  f.advance(300);
  assert.equal(f.writes.length, 1);
  assert.equal(new URL(f.writes[0], 'https://osey.test').searchParams.get('q'), q);
});

test('IME confirmation and ordinary editable Enter never flush, while activation and search shortcuts do', () => {
  for (const event of [
    { key: 'Enter', editing: true }, { key: 'Enter', editing: false, isComposing: true },
    { key: 'Enter', editing: false, keyCode: 229 }, { key: ' ', editing: true },
    { key: 'k', editing: true }, { key: 'ArrowDown', editing: false },
    { key: 'k', editing: true, ctrlKey: true, altKey: true },
  ]) assert.equal(shouldFlushCatalogKey(event), false, JSON.stringify(event));
  for (const event of [
    { key: 'Enter', editing: false }, { key: ' ', editing: false },
    { key: 'k', editing: true, ctrlKey: true }, { key: 'K', editing: true, metaKey: true },
  ]) assert.equal(shouldFlushCatalogKey(event), true, JSON.stringify(event));
});

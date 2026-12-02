import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeferredModule } from '../src/lib/deferred-module.ts';

test('deferred catalog starts only on demand and shares one pending load', async () => {
  let loads = 0;
  let finish!: (value: { query: string }) => void;
  const loader = createDeferredModule(() => {
    loads++;
    return new Promise<{ query: string }>(resolve => { finish = resolve; });
  });
  assert.equal(loads, 0, 'mounting the search shell must not start the catalog');
  const first = loader.load();
  const second = loader.load();
  assert.equal(loads, 1);
  assert.equal(first, second, 'rapid click and keyboard requests share the in-flight import');
  finish({ query: 'node' });
  assert.deepEqual(await first, { query: 'node' });
  assert.deepEqual(await loader.load(), { query: 'node' });
  assert.equal(loads, 1, 'reopening a ready dialog uses its existing catalog');
});

test('a failed deferred catalog can retry without retaining a rejected promise', async () => {
  let loads = 0;
  const loader = createDeferredModule(async () => {
    if (++loads === 1) throw new Error('offline');
    return 'ready';
  });
  await assert.rejects(loader.load(), /offline/);
  assert.equal(await loader.load(), 'ready');
  assert.equal(loads, 2);
});

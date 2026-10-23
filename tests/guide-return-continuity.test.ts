import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import type { GuideListPosition } from '../src/lib/guide-return.ts';

type ReturnModel = typeof import('../src/lib/guide-return.ts');

let instance = 0;
const target = '/guides?q=OneAI&stage=understand&view=grid';
const original: GuideListPosition = { id: 'project-overview', target, scrollY: 1350, offset: 126 };

async function freshReturnModel(): Promise<ReturnModel> {
  return await import(`../src/lib/guide-return.ts?continuity-test=${++instance}`);
}

async function browserModel(t: TestContext, storage = new Map<string, string>(), blocked = false) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const location = { pathname: '/guides/project-overview' };
  const browser = {
    location,
    get sessionStorage() {
      if (blocked) throw new DOMException('Blocked', 'SecurityError');
      return {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => { storage.set(key, value); },
      };
    },
  };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: browser });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  const model = await freshReturnModel();
  return { model, storage, navigate(id: string) { location.pathname = `/guides/${id}`; } };
}

test('an explicit return from the original detail keeps its recorded source row', async t => {
  const { model } = await browserModel(t);
  model.rememberGuideListPosition(original);
  model.requestGuideListRestore(target);
  assert.deepEqual(model.takeGuideListRestore(target), original);
  assert.equal(model.takeGuideListRestore(target), null, 'one return must consume the scroll request');
});

test('only a published related edge carries a validated library query in its href', async t => {
  const { model } = await browserModel(t);
  assert.equal(model.guideRelatedHref('oneai-overview', 'project-overview', target), '/guides/oneai-overview?from=%2Fguides%3Fq%3DOneAI%26stage%3Dunderstand%26view%3Dgrid');
  assert.equal(model.guideRelatedHref('oneai-overview', 'project-overview', '/guides?view=grid&q=OneAI&stage=understand&unknown=drop'), '/guides/oneai-overview?from=%2Fguides%3Fq%3DOneAI%26stage%3Dunderstand%26view%3Dgrid');
  assert.equal(model.guideRelatedHref('node-basics', 'project-overview', target), '/guides/node-basics');
  assert.equal(model.guideRelatedHref('../nodes', 'project-overview', target), '/guides');
  for (const from of [null, '', '//example.com/guides', '/guides/../nodes', '/en/guides?q=OneAI', '%2Fguides']) {
    assert.equal(model.guideRelatedHref('oneai-overview', 'project-overview', from), '/guides/oneai-overview', String(from));
  }
});

test('a deliberate related navigation restores the original filtered row rather than the related guide', async t => {
  const { model, navigate } = await browserModel(t);
  model.rememberGuideListPosition(original);
  model.continueGuideListRestore('oneai-overview', 'project-overview', target);
  navigate('oneai-overview');
  model.requestGuideListRestore(target);
  assert.deepEqual(model.takeGuideListRestore(target), { id: 'project-overview', target, scrollY: 1350, offset: 126 });
});

test('multiple related hops and loops retain the original row without changing its coordinates', async t => {
  const { model, navigate } = await browserModel(t);
  const source = { id: 'node-basics', target: '/guides?topic=nodes', scrollY: 2040, offset: 93 };
  model.rememberGuideListPosition(source);
  navigate('node-basics');
  for (let loop = 0; loop < 30; loop++) {
    for (const [current, next] of [['node-basics', 'node-conditions'], ['node-conditions', 'node-purchase'], ['node-purchase', 'node-basics']]) {
      model.continueGuideListRestore(next, current, '/guides?topic=nodes');
      navigate(next);
    }
  }
  model.continueGuideListRestore('node-conditions', 'node-basics', '/guides?topic=nodes');
  navigate('node-conditions');
  model.continueGuideListRestore('node-purchase', 'node-conditions', '/guides?topic=nodes');
  navigate('node-purchase');
  model.requestGuideListRestore('/guides?topic=nodes');
  assert.deepEqual(model.takeGuideListRestore('/guides?topic=nodes'), { id: 'node-basics', target: '/guides?topic=nodes', scrollY: 2040, offset: 93 });
});

test('a source path, published edge and matching library origin are all required for continuation', async t => {
  const { model, navigate } = await browserModel(t);
  for (const attempt of [
    { path: 'wallet-check', current: 'project-overview', next: 'oneai-overview', from: target },
    { path: 'project-overview', current: 'project-overview', next: 'node-basics', from: target },
    { path: 'wallet-check', current: 'wallet-check', next: 'signup-guide', from: target },
    { path: 'project-overview', current: 'project-overview', next: 'oneai-overview', from: '/guides?topic=nodes' },
    { path: 'project-overview', current: 'project-overview', next: 'oneai-overview', from: '//example.com/guides' },
  ]) {
    model.rememberGuideListPosition(original);
    navigate(attempt.path);
    model.continueGuideListRestore(attempt.next, attempt.current, attempt.from);
    navigate(attempt.next);
    model.requestGuideListRestore(target);
    assert.equal(model.takeGuideListRestore(target), null, JSON.stringify(attempt));
  }
});

test('native Back and Forward can return through earlier authorized related details', async t => {
  const { model, navigate } = await browserModel(t);
  model.rememberGuideListPosition(original);
  model.continueGuideListRestore('oneai-overview', 'project-overview', target);
  navigate('oneai-overview');
  model.continueGuideListRestore('signup-guide', 'oneai-overview', target);
  navigate('signup-guide');
  for (const id of ['oneai-overview', 'project-overview', 'oneai-overview', 'signup-guide']) {
    navigate(id);
    assert.equal(model.takeGuideListRestore(target), null, 'history alone must not request custom scrolling');
    model.requestGuideListRestore(target);
    assert.deepEqual(model.takeGuideListRestore(target), original, id);
  }
});

test('a new list choice clears old related permission even when its filter target is identical', async t => {
  const { model, navigate } = await browserModel(t);
  model.rememberGuideListPosition(original);
  model.continueGuideListRestore('oneai-overview', 'project-overview', target);
  const next = { id: 'wallet-check', target, scrollY: 550, offset: 80 };
  model.rememberGuideListPosition(next);
  navigate('oneai-overview');
  model.requestGuideListRestore(target);
  assert.equal(model.takeGuideListRestore(target), null);
  navigate('wallet-check');
  model.requestGuideListRestore(target);
  assert.deepEqual(model.takeGuideListRestore(target), { id: 'wallet-check', target, scrollY: 550, offset: 80 });
});

test('direct, modified-click and global-search entry do not acquire related row permission', async t => {
  const { model, navigate } = await browserModel(t);
  model.rememberGuideListPosition(original);
  navigate('oneai-overview');
  model.requestGuideListRestore(target);
  assert.equal(model.takeGuideListRestore(target), null, 'only the onNavigate action may grant related permission');
  navigate('project-overview');
  model.continueGuideListRestore('oneai-overview', 'project-overview', target);
  navigate('oneai-overview');
  for (const from of [null, '//example.com', '/guides?topic=nodes']) {
    model.requestGuideListRestore(from);
    assert.equal(model.takeGuideListRestore(target), null, String(from));
  }
});

test('reload or a separate tab retains a safe filtered href but gains no persisted related permission', async t => {
  const storage = new Map<string, string>();
  const first = await browserModel(t, storage);
  first.model.rememberGuideListPosition(original);
  first.model.continueGuideListRestore('oneai-overview', 'project-overview', target);
  const fresh = await freshReturnModel();
  first.navigate('oneai-overview');
  assert.equal(fresh.guideRelatedHref('signup-guide', 'oneai-overview', target), '/guides/signup-guide?from=%2Fguides%3Fq%3DOneAI%26stage%3Dunderstand%26view%3Dgrid');
  fresh.requestGuideListRestore(target);
  assert.equal(fresh.takeGuideListRestore(target), null);
  fresh.continueGuideListRestore('signup-guide', 'oneai-overview', target);
  first.navigate('signup-guide');
  fresh.requestGuideListRestore(target);
  assert.equal(fresh.takeGuideListRestore(target), null, 'a reloaded related detail cannot mint a new chain');
});

test('storage changes cannot attach an old related chain to a different recorded row', async t => {
  const { model, navigate, storage } = await browserModel(t);
  model.rememberGuideListPosition(original);
  model.continueGuideListRestore('oneai-overview', 'project-overview', target);
  storage.set(model.GUIDE_LIST_POSITION_KEY, JSON.stringify({ id: 'wallet-check', target, scrollY: 800, offset: 70 }));
  navigate('oneai-overview');
  model.requestGuideListRestore(target);
  assert.equal(model.takeGuideListRestore(target), null);
});

test('blocked session storage preserves the original row through same-tab related hops', async t => {
  const { model, navigate } = await browserModel(t, new Map(), true);
  model.rememberGuideListPosition(original);
  model.continueGuideListRestore('oneai-overview', 'project-overview', target);
  navigate('oneai-overview');
  model.continueGuideListRestore('signup-guide', 'oneai-overview', target);
  navigate('signup-guide');
  model.requestGuideListRestore(target);
  assert.deepEqual(model.takeGuideListRestore(target), { id: 'project-overview', target, scrollY: 1350, offset: 126 });
});

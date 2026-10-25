import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test, type TestContext } from 'node:test';
import vm from 'node:vm';
import type { ReactElement } from 'react';
import guides from '../src/data/guides.json' with { type: 'json' };
import * as checklist from '../src/lib/participation-checklist.ts';

const require = createRequire(import.meta.url);
type LinkElement = ReactElement<{ href: string; onNavigate?: () => void }>;
type TargetElement = ReactElement<Record<string, unknown>, (props: Record<string, unknown>) => LinkElement>;
type RelatedLink = (props: { id: string; currentId: string }) => ReactElement<{ children: TargetElement }> | null;
let instance = 0;

async function componentModel(t: TestContext) {
  const { loadBindings, transform } = require('next/dist/build/swc');
  await loadBindings();
  const source = await readFile(new URL('../src/components/related-guide-link.tsx', import.meta.url), 'utf8');
  const { code } = await transform(source, {
    filename: 'related-guide-link.tsx',
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
    module: { type: 'commonjs' },
  });
  const returns = await import(`../src/lib/guide-return.ts?checklist-component=${++instance}`);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const location = { pathname: '/guides/wallet-check' };
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    location,
    sessionStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
    },
  } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  let query = '';
  const module = { exports: {} as { RelatedGuideLink: RelatedLink } };
  vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
    if (id === '@/data/content') return { guides };
    if (id === '@/lib/guide-return') return returns;
    if (id === '@/lib/participation-checklist') return checklist;
    // Only the router-owned query is substituted; the component and both return models execute unchanged.
    if (id === 'next/navigation') return { useSearchParams: () => new URLSearchParams(query) };
    return require(id);
  } });
  return {
    returns,
    navigate(id: string) { location.pathname = `/guides/${id}`; },
    link(id: string, currentId: string, search: string): LinkElement {
      query = search;
      const wrapper = module.exports.RelatedGuideLink({ id, currentId });
      assert.ok(wrapper);
      const target = wrapper.props.children;
      return target.type(target.props);
    },
  };
}

test('the actual related component carries the original network row across signup and OneAI without library actions', async t => {
  const model = await componentModel(t);
  let currentId = 'wallet-check';
  for (const expected of ['signup-guide', 'oneai-overview', 'signup-guide']) {
    const next = guides.find(guide => guide.id === currentId)?.related;
    assert.equal(next, expected);
    const link = model.link(expected, currentId, '?checklist=network');
    assert.equal(link.props.href, `/guides/${expected}?checklist=network`);
    assert.equal(link.props.onNavigate, undefined, 'checklist continuation must not enter the library restore path');
    assert.deepEqual(checklist.getChecklistReturnTarget(expected, '?checklist=network'), { id: 'network', href: '/start#checklist-network' });
    model.navigate(expected);
    currentId = expected;
  }
});

test('a valid encoded known item normalizes safely at the router boundary while duplicate and learning contexts fail closed', async t => {
  const model = await componentModel(t);
  assert.equal(model.link('signup-guide', 'wallet-check', '?checklist=%6eetwork').props.href, '/guides/signup-guide?checklist=network');
  for (const search of [
    '?checklist=network&checklist=network',
    '?checklist=network&checklist=address',
    '?checklist=network&learning=overview',
    '?learning=overview&checklist=network',
    '?checklist=unknown',
    '?checklist=network%26from%3D%2Fguides',
  ]) {
    assert.equal(model.link('signup-guide', 'wallet-check', search).props.href, '/guides/signup-guide', search);
  }
  assert.equal(model.link('node-basics', 'wallet-check', '?checklist=network').props.href, '/guides/node-basics');
});

test('library and conflicting-query fallbacks retain the actual filtered row through related navigation', async t => {
  const model = await componentModel(t);
  const from = '/guides?q=wallet&stage=start&view=grid';
  const original = { id: 'wallet-check', target: from, scrollY: 920, offset: 114 };
  const query = `?${new URLSearchParams({ from })}`;
  model.returns.rememberGuideListPosition(original);
  for (const [currentId, next] of [['wallet-check', 'signup-guide'], ['signup-guide', 'oneai-overview']]) {
    const link = model.link(next, currentId, query);
    assert.equal(link.props.href, `/guides/${next}?from=%2Fguides%3Fq%3Dwallet%26stage%3Dstart%26view%3Dgrid`);
    assert.equal(typeof link.props.onNavigate, 'function');
    link.props.onNavigate?.();
    model.navigate(next);
  }
  model.returns.requestGuideListRestore(from);
  assert.deepEqual(model.returns.takeGuideListRestore(from), original);
  for (const search of [`${query}&checklist=network`, `?checklist=network&${query.slice(1)}`]) {
    const link = model.link('signup-guide', 'wallet-check', search);
    assert.equal(link.props.href, '/guides/signup-guide?from=%2Fguides%3Fq%3Dwallet%26stage%3Dstart%26view%3Dgrid');
  }
});

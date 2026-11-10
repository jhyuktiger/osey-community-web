import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { bitcoinLessons } from '../src/data/bitcoin-academy.ts';
import { BITCOIN_PROGRESS_KEY, createBitcoinProgressStore, selectBitcoinResume } from '../src/lib/bitcoin-progress.ts';

const require = createRequire(import.meta.url);
const swc = require('next/dist/build/swc');
await swc.loadBindings();

function fixture(readIds: string[], denied = false, server = false) {
  let writes = 0;
  const values = new Map([[BITCOIN_PROGRESS_KEY, JSON.stringify({ readIds, lastVisitedId: null })]]);
  const store = createBitcoinProgressStore(() => {
    if (denied) throw new Error('Storage unavailable');
    return { getItem: (key: string) => values.get(key) ?? null, setItem(key: string, value: string) { writes++; values.set(key, value); } };
  });
  store.refresh();
  if (denied) for (const id of readIds) store.markRead(id);
  const writesBeforeRender = writes;
  const { code } = swc.transformSync(readFileSync(new URL('../src/components/bitcoin-progress.tsx', import.meta.url), 'utf8'), {
    filename: 'bitcoin-progress.tsx', jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' },
  });
  const module = { exports: {} as { BitcoinTopicCompletion?: React.ComponentType } };
  vm.runInNewContext(code, { module, exports: module.exports, require(id: string) {
    if (id === 'react') return { ...React, useEffect() {}, useState: () => [true, () => {}] };
    if (id === './bitcoin-use-progress') return { useBitcoinProgress: () => server ? store.getServerSnapshot() : store.getSnapshot() };
    if (id === '@/data/bitcoin-academy') return { bitcoinLessons };
    if (id === '@/lib/bitcoin-progress') return { selectBitcoinResume };
    if (id === '@/i18n/document-link') return { __esModule: true, default: (props: Record<string, unknown>) => React.createElement('a', props) };
    if (id.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => key }) };
    return require(id);
  } });
  assert.equal(typeof module.exports.BitcoinTopicCompletion, 'function', 'The topic-list arrival needs a conditional completion notice');
  return { store, values, render() {
    const html = renderToStaticMarkup(React.createElement(module.exports.BitcoinTopicCompletion!));
    assert.equal(writes, writesBeforeRender, 'Rendering completion must not write learning records');
    return html;
  } };
}

test('fresh, incomplete, malformed and server snapshots cannot claim the basic course is complete', () => {
  for (const ids of [[], bitcoinLessons.slice(0, 7).map(l => l.id), Array(8).fill(bitcoinLessons[0].id), [...bitcoinLessons.slice(0, 7).map(l => l.id), 'unknown']]) {
    assert.equal(fixture(ids).render(), '');
  }
  assert.equal(fixture(bitcoinLessons.map(l => l.id), false, true).render(), '');
});

test('all eight explicit read marks show a non-mutating completion notice at the topic list', () => {
  const f = fixture(bitcoinLessons.map(l => l.id));
  const before = f.values.get(BITCOIN_PROGRESS_KEY);
  const html = f.render();
  assert.match(html, /data-bitcoin-topic-complete/);
  assert.match(html, /role="status"/);
  assert.match(html, /8편을 모두 읽음으로 표시했어요\./);
  assert.equal(f.values.get(BITCOIN_PROGRESS_KEY), before);
});

test('completed learners can open three first topics from familiar questions', () => {
  const html = fixture(bitcoinLessons.map(l => l.id)).render();
  assert.match(html, /data-bitcoin-topic-choices/);
  assert.deepEqual(Array.from(html.matchAll(/href="([^"]+)"/gu), match => match[1]), [
    '/academy/bitcoin/topics/custody-and-backups',
    '/academy/bitcoin/topics/myths-and-limits',
    '/academy/bitcoin/topics/bitcoin-origins',
  ]);
  assert.equal((html.match(/\?<\/span>/gu) ?? []).length, 3);
});

test('a newer explicit unmark removes completion after the shared store refresh', () => {
  const f = fixture(bitcoinLessons.map(l => l.id));
  assert.match(f.render(), /data-bitcoin-topic-complete/);
  f.values.set(BITCOIN_PROGRESS_KEY, JSON.stringify({ readIds: bitcoinLessons.slice(0, 7).map(l => l.id), lastVisitedId: null }));
  f.store.refresh();
  assert.equal(f.render(), '');
});

test('temporary in-tab completion retains the honest storage-unavailable note', () => {
  const f = fixture(bitcoinLessons.map(l => l.id), true);
  const html = f.render();
  assert.match(html, /data-bitcoin-topic-complete/);
  assert.match(html, /저장 공간을 사용할 수 없어 이 탭에서만 체크가 유지됩니다\./);
  assert.doesNotMatch(html, /학습 체크는 이 기기에만 저장됩니다\./);
});

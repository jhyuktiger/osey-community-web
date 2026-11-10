import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import * as react from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BITCOIN_PROGRESS_KEY, createBitcoinProgressStore } from '../src/lib/bitcoin-progress.ts';
import { loadDocumentLink } from './helpers/document-link.ts';

const require = createRequire(import.meta.url);
const first = 'btc-money-and-trust';
const last = 'btc-reading-and-verifying';
type NextProps = { id: string; href: string; title: string; final?: boolean };
type Tree = react.ReactElement<Record<string, unknown>>;

async function fixture({ ready = true, readIds = [] as string[], denied = false } = {}) {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const values = new Map([[BITCOIN_PROGRESS_KEY, JSON.stringify({ readIds, lastVisitedId: null })]]);
  const store = createBitcoinProgressStore(() => {
    if (denied) throw new Error('Storage denied');
    return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
  });
  store.refresh();
  const DocumentLink = loadDocumentLink().default;
  const file = new URL('../src/components/bitcoin-next-lesson.tsx', import.meta.url);
  const { code } = transformSync(readFileSync(file, 'utf8'), {
    filename: 'bitcoin-next-lesson.tsx',
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
    module: { type: 'commonjs' },
  });
  const module = { exports: {} as { BitcoinNextLesson: (props: NextProps) => Tree } };
  vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
    // Keep the real store, component, DocumentLink and Next Link. Only supply
    // hydration readiness and the current store snapshot to this render.
    if (id === 'react') return { ...react, useState: () => [ready, () => {}], useEffect() {} };
    if (id === './bitcoin-use-progress') return { useBitcoinProgress: () => ({ ...store.getSnapshot(), markRead: store.markRead }) };
    if (id === '@/i18n/document-link') return { __esModule: true, default: DocumentLink };
    if (id.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, name) => name }) };
    return require(id);
  } });
  function render(props: Partial<NextProps> = {}) {
    const tree = module.exports.BitcoinNextLesson({ id: first, href: '/academy/bitcoin/what-is-bitcoin', title: '비트코인은 무엇인가요?', ...props });
    const links: Tree[] = [];
    function collect(value: unknown) {
      if (Array.isArray(value)) return value.forEach(collect);
      if (!react.isValidElement(value)) return;
      const element = value as Tree;
      if (element.type === DocumentLink) links.push(element);
      collect(element.props.children);
    }
    collect(tree);
    return { html: renderToStaticMarkup(tree), primary: links[0], secondary: links[1] };
  }
  return { store, values, render };
}

test('SSR and no-JavaScript continuation keep an honest destination without promising a saved mark', async () => {
  const f = await fixture({ ready: false });
  const { html, primary, secondary } = f.render();
  assert.match(html, /data-bitcoin-next/);
  assert.match(html, /href="\/academy\/bitcoin\/what-is-bitcoin"/);
  assert.match(html, /다음 학습/);
  assert.match(html, /비트코인은 무엇인가요\?/);
  assert.doesNotMatch(html, /읽음 표시하고|표시하지 않고/);
  assert.equal(primary.props.onNavigate, undefined);
  assert.equal(secondary, undefined);
  assert.deepEqual(f.store.getSnapshot().readIds, []);
});

test('explicit next navigation marks only the current lesson and repeated activation never undoes it', async () => {
  const f = await fixture();
  const { html, primary, secondary } = f.render();
  assert.match(html, /읽음 표시하고 다음 글/);
  assert.match(html, /표시하지 않고 다음 글/);
  assert.equal(primary.props.href, '/academy/bitcoin/what-is-bitcoin');
  assert.equal(secondary.props.href, primary.props.href);
  assert.deepEqual(f.store.getSnapshot().readIds, [], 'Rendering and exposing the action cannot mark a lesson');
  (primary.props.onNavigate as () => void)();
  (primary.props.onNavigate as () => void)();
  assert.deepEqual(f.store.getSnapshot(), { readIds: [first], lastVisitedId: null, storageAvailable: true });
  const read = f.render();
  assert.match(read.html, /다음 학습/);
  assert.doesNotMatch(read.html, /읽음 표시하고|표시하지 않고/);
  assert.equal(read.secondary, undefined);
});

test('skip and native click intent have no mutation handler; marking belongs only to client navigation', async () => {
  const f = await fixture();
  const { primary, secondary } = f.render();
  assert.equal(primary.props.onClick, undefined);
  assert.equal(primary.props.onAuxClick, undefined);
  assert.equal(secondary.props.onClick, undefined);
  assert.equal(secondary.props.onAuxClick, undefined);
  assert.equal(secondary.props.onNavigate, undefined);
  assert.deepEqual(f.store.getSnapshot().readIds, []);
});

test('a current lesson marked in a newer tab stays read when a stale next action is activated', async () => {
  const f = await fixture();
  const { primary } = f.render();
  f.values.set(BITCOIN_PROGRESS_KEY, JSON.stringify({ readIds: [first, last], lastVisitedId: last }));
  (primary.props.onNavigate as () => void)();
  assert.deepEqual(f.store.getSnapshot(), { readIds: [first, last], lastVisitedId: last, storageAvailable: true });
});

test('ordinary next navigation from an already-read lesson preserves a newer explicit unmark', async () => {
  const f = await fixture({ readIds: [first] });
  const { html, primary, secondary } = f.render();
  assert.match(html, /다음 학습/);
  assert.equal(secondary, undefined);
  f.values.set(BITCOIN_PROGRESS_KEY, JSON.stringify({ readIds: [last], lastVisitedId: last }));
  (primary.props.onNavigate as (() => void) | undefined)?.();
  f.store.refresh();
  assert.deepEqual(f.store.getSnapshot(), { readIds: [last], lastVisitedId: last, storageAvailable: true });
  assert.equal(primary.props.onNavigate, undefined, 'A plain next label cannot promise or perform a mark');
});

test('the final lesson offers topic navigation and cannot imply earlier unread lessons are complete', async () => {
  const f = await fixture();
  const props = { id: last, href: '/academy/bitcoin#bitcoin-topic-list', title: '이어서 읽을 주제', final: true };
  const { html, primary, secondary } = f.render(props);
  assert.match(html, /읽음 표시하고 주제 보기/);
  assert.match(html, /표시하지 않고 주제 보기/);
  assert.equal(secondary.props.href, '/academy/bitcoin#bitcoin-topic-list');
  assert.doesNotMatch(html, /모두|완료|8편/);
  (primary.props.onNavigate as () => void)();
  assert.deepEqual(f.store.getSnapshot().readIds, [last]);
  const read = f.render(props);
  assert.match(read.html, /주제별 더 배우기/);
  assert.doesNotMatch(read.html, /모두|완료|8편|읽음 표시하고|표시하지 않고/);
  assert.equal(read.secondary, undefined);
});

test('denied storage keeps explicit next marks in memory and leaves continuation available', async () => {
  const f = await fixture({ denied: true });
  const { html, primary } = f.render();
  assert.match(html, /읽음 표시하고 다음 글/);
  assert.doesNotMatch(html, /저장 공간을 사용할 수 없어/, 'The existing read toggle owns the shared storage note');
  (primary.props.onNavigate as () => void)();
  f.store.refresh();
  assert.deepEqual(f.store.getSnapshot(), { readIds: [first], lastVisitedId: null, storageAvailable: false });
  const next = f.render();
  assert.match(next.html, /다음 학습/);
  assert.equal(next.primary.props.href, '/academy/bitcoin/what-is-bitcoin');
  assert.equal(next.secondary, undefined);
});

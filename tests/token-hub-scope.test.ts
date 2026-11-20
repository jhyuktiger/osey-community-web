import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import rawGuides from '../src/data/guides.json' with { type: 'json' };
import type { Guide } from '../src/data/content.ts';
import { stockfiReadingUpdate } from '../src/data/stockfi.ts';
import { lessons } from '../src/data/academy.ts';

const require = createRequire(import.meta.url);
const guides = rawGuides as Guide[];

// Exercise the actual About route. Unrelated imported controls do not contribute
// text to the product rows; only their rendering boundary is omitted.
async function aboutTokenRow() {
  const { loadBindings, transform } = require('next/dist/build/swc');
  await loadBindings();
  const { code } = await transform(await readFile(new URL('../src/app/about/page.tsx', import.meta.url), 'utf8'), {
    filename: 'about/page.tsx',
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
    module: { type: 'commonjs' },
  });
  const module = { exports: {} as { default: ComponentType } };
  vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
    if (id.endsWith('.css')) return {};
    if (id === '@/lib/indexing-policy') return { indexingMetadata: () => ({}) };
    if (id === '@/data/stockfi') return { stockfiReadingUpdate };
    // The structural wrapper contains the product rows under test.
    if (id === '@/components/content-disclosure') return { ContentDisclosure: ({ children }: { children: ReactNode }) => createElement('div', null, children) };
    if (id.startsWith('@/components/')) return new Proxy({}, { get: () => () => null });
    return require(id);
  } });
  const html = renderToStaticMarkup(createElement(module.exports.default));
  const row = html.match(/<h3>Token 허브<\/h3><p>([^<]+)<\/p>/u)?.[1];
  assert.ok(row, 'the actual About route renders its Token hub description');
  return row;
}

function unresolvedScope(text: string, label: string) {
  assert.match(text, /V5[^.]*AI[^.]*API/u, `${label}: API interpretation belongs to V5`);
  assert.match(text, /본사 Q&amp;A|본사 Q&A/u, `${label}: the second source is visible`);
  assert.match(text, /2026년 10월/u, `${label}: headquarters context is dated`);
  assert.match(text, /제4장 1번[^.]*7쪽/u, `${label}: headquarters page can be checked`);
  assert.match(text, /Token[^.]*생태계[^.]*유통[^.]*연결/u, `${label}: headquarters scope is preserved`);
  assert.match(text, /범위[^.]*확인/u, `${label}: the difference remains unresolved`);
  assert.doesNotMatch(text, /ODS 코인 거래소를 뜻하지 않습니다|ODS 거래소입니다|ODS 거래소로 확정|ODS 토큰과 같은 항목으로 읽지 않습니다/u, `${label}: neither exchange interpretation is settled`);
}

test('guide product descriptions keep the V5 API interpretation separate from the unresolved headquarters scope', () => {
  const guide: Guide = guides.find(item => item.id === 'project-overview')!;
  const product = guide.sections.find(section => section.table?.rows.some(row => row[0] === 'Token 허브'))!;
  const row = product.table!.rows.find(item => item[0] === 'Token 허브')![1];
  assert.match(row, /V5[^.]*AI[^.]*API/u, 'the compact table does not present API scope as a settled definition');
  assert.match(row, /본사 Q&A[^.]*범위/u);
  unresolvedScope(guide.sections.find(section => section.title === 'Token 허브의 설명 범위')!.text!, 'guide');
  assert.match(guide.source, /제4장 1번[^.]*7쪽/u);
});

test('Academy and About preserve both source scopes without ruling in or out an ODS exchange', async () => {
  const lesson = lessons.find(item => item.id === '07')!;
  unresolvedScope(lesson.summary, 'Academy');
  const point = lesson.points.find(item => item.startsWith('Token 허브:'))!;
  assert.match(point, /V5/u, 'the visible key point is source attributed');
  assert.match(point, /본사 Q&A/u, 'the visible key point acknowledges the other source');
  unresolvedScope(await aboutTokenRow(), 'About');
});

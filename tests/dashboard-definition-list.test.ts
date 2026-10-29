import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));

async function dashboard() {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const cache = new Map<string, Record<string, unknown>>();
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return {};
    if (file.endsWith('.json')) return JSON.parse(readFileSync(file, 'utf8'));
    if (cache.has(file)) return cache.get(file)!;
    const { code } = transformSync(readFileSync(file, 'utf8'), {
      filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module.exports);
    vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve the real dashboard dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  return load(path.join(root, 'src/app/dashboard/page.tsx')).default as ComponentType;
}

// A loose note beside dt/dd breaks the term-description group for assistive
// technology. Render the real page, UI helpers and detail component so either
// balance list regressing to that invalid structure fails this test.
test('dashboard descriptions keep every unqueried value and note inside valid term-description groups', async () => {
  const Dashboard = await dashboard();
  const html = renderToStaticMarkup(createElement(Dashboard));
  const lists = [...html.matchAll(/<dl class="demo-balances">([\s\S]*?)<\/dl>/g)];
  assert.equal(lists.length, 2);
  const groups = lists.flatMap(([, list]) => [...list.matchAll(/<div>([\s\S]*?)<\/div>/g)].map(([, group]) => group));
  assert.equal(groups.length, 8);
  const expected = [
    ['ODS 잔액', '계정 연결 후 확인할 항목'],
    ['스테이킹 수량', '선택 기간과 예치 내역'],
    ['누적 보상', '자산·기간별 집계 내역'],
    ['출금 가능 수량', '적용 조건을 충족한 수량'],
    ['추천인 정보', '계정 권한 확인 후 조회'],
    ['개인 인정 실적', '적용 기간과 인정 기준'],
    ['팀 인정 실적', '접근 권한이 있는 집계 정보'],
    ['VIP 등급', '현재 적용 기준과 변경 이력'],
  ];
  for (const [index, group] of groups.entries()) {
    const [term, note] = expected[index];
    assert.equal(group.match(/^<dt>(.*?)<\/dt>/)?.[1], term);
    const definitions = [...group.matchAll(/<dd(?:\s[^>]*)?>([\s\S]*?)<\/dd>/g)];
    assert.ok(definitions.length >= 1, `${term} retains a definition`);
    const unexpected = group.replace(/<dt>[\s\S]*?<\/dt>|<dd(?:\s[^>]*)?>[\s\S]*?<\/dd>/g, '').trim();
    assert.equal(unexpected, '', `${term}: notes must belong to a definition, with only dt/dd at group level`);
    const description = definitions.map(([, text]) => text.replace(/<[^>]*>/g, '')).join('').trim();
    assert.equal(description, `--${note}`, `${term} retains its placeholder and explanatory note`);
  }
});

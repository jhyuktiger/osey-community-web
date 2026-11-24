import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { parse } = require('next/dist/compiled/babel/parser');
const root = path.resolve(import.meta.dirname, '..');

// This boundary protects an observable cost: loading the closed header must
// never evaluate catalogs or build the unified search index.
function staticModules(entry: string) {
  const found = new Set<string>();
  function visit(file: string) {
    if (found.has(file)) return;
    found.add(file);
    if (!/\.[jt]sx?$/.test(file)) return;
    const ast = parse(readFileSync(path.join(root, file), 'utf8'), { sourceType: 'module', plugins: ['typescript', 'jsx'] });
    for (const node of ast.program.body) {
      if (!['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(node.type) || !node.source || node.importKind === 'type' || node.exportKind === 'type') continue;
      if (node.type === 'ImportDeclaration' && node.specifiers.length && node.specifiers.every((specifier: { importKind?: string }) => specifier.importKind === 'type')) continue;
      const specifier = node.source.value;
      if (!specifier.startsWith('.') && !specifier.startsWith('@/')) continue;
      const target = specifier.startsWith('@/') ? `src/${specifier.slice(2)}` : path.normalize(path.join(path.dirname(file), specifier));
      const resolved = [target, `${target}.ts`, `${target}.tsx`, `${target}.json`, `${target}/index.ts`, `${target}/index.tsx`].find(candidate => existsSync(path.join(root, candidate)));
      if (resolved) visit(resolved);
    }
  }
  visit(entry);
  return found;
}

test('closed header has no static route to the search engine or content catalogs', () => {
  const modules = staticModules('src/components/header.tsx');
  for (const catalog of ['src/lib/global-search.ts', 'src/data/content.ts', 'src/data/guides.json', 'src/data/faqs.json', 'src/data/academy.ts', 'src/data/bitcoin-academy.ts', 'src/data/bitcoin-study.ts']) {
    assert.equal(modules.has(catalog), false, `${catalog} must load only when search is requested`);
  }
});

test('Home continuation controls receive guide labels without importing guide or FAQ bodies', () => {
  for (const entry of ['src/components/home-academy-feature.tsx', 'src/components/home-learning-actions.tsx']) {
    const modules = staticModules(entry);
    for (const catalog of ['src/data/content.ts', 'src/data/guides.json', 'src/data/faqs.json', 'src/data/faq-catalog.ts']) {
      assert.equal(modules.has(catalog), false, `${entry} must receive metadata rather than ${catalog}`);
    }
  }
});

test('all initial Home and layout client boundaries keep guide and FAQ body catalogs deferred', () => {
  const modules = new Set([...staticModules('src/app/page.tsx'), ...staticModules('src/app/layout.tsx')]);
  for (const file of modules) {
    if (!/\.[jt]sx?$/.test(file)) continue;
    const ast = parse(readFileSync(path.join(root, file), 'utf8'), { sourceType: 'module', plugins: ['typescript', 'jsx'] });
    if (!ast.program.directives.some((directive: { value: { value: string } }) => directive.value.value === 'use client')) continue;
    const clientModules = staticModules(file);
    for (const catalog of ['src/data/content.ts', 'src/data/guides.json', 'src/data/faqs.json', 'src/data/faq-catalog.ts']) {
      assert.equal(clientModules.has(catalog), false, `${file} must not ship ${catalog} before search intent`);
    }
  }
});

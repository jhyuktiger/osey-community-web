import { loadDocumentLink } from './helpers/document-link.ts';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { nodeBenefitPolicy } from '../src/data/node-policy.ts';
import { nodePolicyComparisonLabels } from '../src/i18n/node-policy-comparison-labels.ts';

const require = createRequire(import.meta.url);
type Context = { guideId?: string; lessonId?: string };

async function relatedComponent() {
  const filename = new URL('../src/components/related-faqs.tsx', import.meta.url);
  assert.ok(existsSync(filename), 'learning pages need their shared related-question component');
  const catalog = await import('../src/data/faq-catalog.ts');
  const { loadBindings, transform } = require('next/dist/build/swc');
  await loadBindings();
  const { code } = await transform(await readFile(filename, 'utf8'), {
    filename: 'related-faqs.tsx',
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
    module: { type: 'commonjs' },
  });
  const module = { exports: {} as { RelatedFaqs: ComponentType<Context> } };
  vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
    if (id === '@/i18n/document-link') return loadDocumentLink();
    if (id.endsWith('.css')) return {};
    if (id === '@/data/faq-catalog') return catalog;
    return require(id);
  } });
  return { RelatedFaqs: module.exports.RelatedFaqs, catalog };
}

test('existing learning contexts render bounded canonical question links without duplicating answers', async () => {
  const { RelatedFaqs, catalog } = await relatedComponent();
  for (const context of [{ guideId: 'wallet-check' }, { guideId: 'staking-howto' }, { guideId: 'node-conditions' }, { lessonId: '01' }, { lessonId: '04' }, { lessonId: '05' }]) {
    const selected = catalog.getRelatedFaqs(context);
    assert.ok(selected.length > 0 && selected.length <= 3, JSON.stringify(context));
    const html = renderToStaticMarkup(createElement(RelatedFaqs, context));
    const hrefs = [...html.matchAll(/href="([^"]+)"/gu)].map(match => match[1]);
    assert.deepEqual(hrefs, selected.map(item => `/support#${item.id}`));
    for (const item of selected) {
      assert.ok(html.includes(item.q.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;')), item.id);
      assert.equal(html.includes(item.a), false, `answer stays in support: ${item.id}`);
    }
    assert.doesNotMatch(html, /<details|<form|<button/u);
  }
});

test('unknown learning contexts add no empty section or broken question link', async () => {
  const { RelatedFaqs } = await relatedComponent();
  for (const context of [{}, { guideId: 'removed-guide' }, { lessonId: '09' }]) {
    assert.equal(renderToStaticMarkup(createElement(RelatedFaqs, context)), '');
  }
});

test('a compact policy line keeps the postponed November new-node date and both rates visible in every locale', async () => {
  const file = new URL('../src/i18n/faq-policy-line.tsx', import.meta.url);
  assert.ok(existsSync(file), 'the short answer needs the applicable policy alongside the October figure');
  const { loadBindings, transform } = require('next/dist/build/swc'); await loadBindings();
  const { code } = await transform(await readFile(file, 'utf8'), {
    filename: 'faq-policy-line.tsx', jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' },
  });
  const module = { exports: {} as { FaqPolicyLine: ComponentType<{ locale: keyof typeof nodePolicyComparisonLabels }> } };
  vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
    if (id.includes('node-policy-comparison-labels')) return { nodePolicyComparisonLabels };
    if (id.includes('node-policy')) return { nodeBenefitPolicy };
    return require(id);
  } });
  for (const locale of Object.keys(nodePolicyComparisonLabels) as (keyof typeof nodePolicyComparisonLabels)[]) {
    const html = renderToStaticMarkup(createElement(module.exports.FaqPolicyLine, { locale }));
    assert.ok(html.includes(nodeBenefitPolicy.oldRate) && html.includes(nodeBenefitPolicy.newRate));
    assert.match(html, /<time datetime="2026-11-08">2026\.11\.08<\/time>/i);
    assert.ok(html.includes(nodePolicyComparisonLabels[locale].targetSuffix));
  }
});

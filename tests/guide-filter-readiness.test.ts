import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
type ChoiceProps = { name: 'stage'; label: string; options: Record<string, string>; value: string; ready: boolean; onChange: (value: string) => void };

async function loadChoice() {
  const { loadBindings, transform } = require('next/dist/build/swc');
  await loadBindings();
  const source = await readFile(new URL('../src/components/guide-filter-choice.tsx', import.meta.url), 'utf8');
  const { code } = await transform(source, {
    filename: 'guide-filter-choice.tsx',
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
    module: { type: 'commonjs' },
  });
  const module = { exports: {} as { GuideFilterChoice: ComponentType<ChoiceProps> } };
  vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => id.endsWith('.css') ? {} : require(id) });
  return module.exports.GuideFilterChoice;
}

test('filter choices remain unavailable until initialization on both responsive presentations', async () => {
  const Choice = await loadChoice();
  const render = (ready: boolean) => renderToStaticMarkup(createElement(Choice, {
    name: 'stage', label: '학습 단계', options: { all: '전체 단계', start: '처음 시작' }, value: 'start', ready, onChange: () => {},
  }));
  // With app scripts delayed or unavailable, every rendered native control must
  // communicate the same unavailable state instead of offering inert buttons.
  const unavailable = render(false);
  const unavailableControls = unavailable.match(/<(?:select|button)\b[^>]*>/g) ?? [];
  assert.equal(unavailableControls.length, 3);
  assert.ok(unavailableControls.every(tag => /\bdisabled=""/.test(tag)), 'Both native select and desktop choices are disabled before initialization');

  const available = render(true);
  assert.doesNotMatch(available, /\bdisabled=/, 'Initialization enables both presentations');
  for (const html of [unavailable, available]) {
    assert.match(html, /aria-labelledby="guide-stage-label"/);
    assert.match(html, /<option value="start" selected="">처음 시작<\/option>/);
    assert.match(html, /<button[^>]*aria-pressed="true"[^>]*>처음 시작<\/button>/);
  }
});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { lessonSelfChecks } from '../src/data/lesson-self-check.ts';

const require = createRequire(import.meta.url);

async function serverCheck() {
  const { loadBindings, transform } = require('next/dist/build/swc');
  await loadBindings();
  const source = await readFile(new URL('../src/components/lesson-self-check.tsx', import.meta.url), 'utf8');
  const { code } = await transform(source, {
    filename: 'lesson-self-check.tsx',
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
    module: { type: 'commonjs' },
  });
  const module = { exports: {} as { LessonSelfCheck: ComponentType<{ id: string }> } };
  vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
    if (id.endsWith('.css')) return {};
    if (id === '@/data/lesson-self-check') return { lessonSelfChecks };
    return require(id);
  } });
  return module.exports.LessonSelfCheck;
}

test('without JavaScript the optional check keeps an accessible native answer and summary link', async () => {
  const Check = await serverCheck();
  for (const [id, answer] of [
    ['01', 'ODYSSEY 자료를 풀어 설명하는 안내자'],
    ['02', '발표된 기능 구상과 실제 이용 가능한 기능'],
    ['05', '참여금액·OneAI 구독 기간·혜택의 실제 제공 조건 확인하기'],
  ]) {
    const html = renderToStaticMarkup(createElement(Check, { id }));
    assert.match(html, /<details\b[^>]*data-enhanced="false"/);
    assert.match(html, /<details\b[^>]*data-self-check-answer=/);
    assert.ok(html.includes(answer));
    assert.match(html, /href="#lesson-summary"/);
    assert.doesNotMatch(html, /<input|<button|<form|\sopen(?:=|\s|>)/);
  }
});

test('lessons without a self-check, including inherited object keys, render nothing', async () => {
  const Check = await serverCheck();
  for (const id of ['03', '04', '06', '07', '08', '', 'unknown', 'toString', '__proto__']) {
    assert.equal(renderToStaticMarkup(createElement(Check, { id })), '');
  }
});

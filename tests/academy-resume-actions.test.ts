import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { lessons } from '../src/data/academy.ts';
import * as resume from '../src/lib/academy-resume.ts';
import * as returns from '../src/lib/academy-return.ts';

const require = createRequire(import.meta.url);
type State = { lastVisitedId: string | null; context?: { id: string; topic: string } | null; readIds: string[] };

async function renderAction(name: 'AcademyResume' | 'HomeRecentLearning', state: State) {
  const filename = name === 'AcademyResume' ? 'academy-resume.tsx' : 'home-recent-learning.tsx';
  const { loadBindings, transform } = require('next/dist/build/swc');
  await loadBindings();
  const source = await readFile(new URL(`../src/components/${filename}`, import.meta.url), 'utf8');
  const { code } = await transform(source, {
    filename,
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
    module: { type: 'commonjs' },
  });
  const module = { exports: {} as Record<string, ComponentType> };
  vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
    if (id.endsWith('.css')) return {};
    if (id === '@/data/academy') return { lessons };
    if (id === '@/lib/academy-return') return returns;
    if (id === '@/lib/academy-resume') return resume;
    // Storage behavior is exercised by the real hook in academy-resume-storage.
    if (id === './use-academy-resume') return { useAcademyResume: () => ({ ...state, storageAvailable: true }) };
    if (id === './use-reading-progress') return { useReadingProgress: () => ({ readIds: state.readIds }) };
    return require(id);
  } });
  return renderToStaticMarkup(createElement(module.exports[name]));
}

test('Home and Academy recent actions both preserve selected overview02 and choose05 after its read mark', async () => {
  for (const name of ['AcademyResume', 'HomeRecentLearning'] as const) {
    const state = { lastVisitedId: '02', context: { id: '02', topic: 'overview' }, readIds: ['01'] };
    assert.match(await renderAction(name, state), /href="\/academy\/02\?learning=overview#lesson-summary"/);
    state.readIds.push('02');
    const html = await renderAction(name, state);
    assert.match(html, /href="\/academy\/05\?learning=overview#lesson-summary"/);
    assert.doesNotMatch(html, /href="\/academy\/03/);
  }
});

test('selected overview completion has its own checklist action while only eight manual marks claim8read', async () => {
  for (const name of ['AcademyResume', 'HomeRecentLearning'] as const) {
    const html = await renderAction(name, { lastVisitedId: '05', context: { id: '05', topic: 'overview' }, readIds: ['01', '02', '05'] });
    assert.match(html, /href="\/start#participation-checklist"/);
    assert.doesNotMatch(html, /8편 읽음|href="\/academy\/03/);
  }
  assert.match(await renderAction('AcademyResume', { lastVisitedId: '08', readIds: ['01', '02', '03', '04', '05', '06', '07', '08'] }), /8편 읽음/);
});

test('fresh Academy starts the overview while legacy recent actions preserve their ordinary targets', async () => {
  assert.match(await renderAction('AcademyResume', { lastVisitedId: null, readIds: [] }), /href="\/academy\/01\?learning=overview#lesson-summary"/);
  assert.match(await renderAction('AcademyResume', { lastVisitedId: '02', readIds: ['01', '02'] }), /href="\/academy\/03#lesson-summary"/);
  assert.match(await renderAction('HomeRecentLearning', { lastVisitedId: '02', readIds: ['01', '02'] }), /href="\/academy\/02#lesson-summary"/);
});

test('a selected specialist action reaches its guide while a mismatched saved topic retains safe legacy links', async () => {
  for (const name of ['AcademyResume', 'HomeRecentLearning'] as const) {
    assert.match(await renderAction(name, { lastVisitedId: '05', context: { id: '05', topic: 'nodes' }, readIds: ['05'] }), /href="\/guides\/node-basics\?learning=nodes"/);
    const html = await renderAction(name, { lastVisitedId: '05', context: { id: '02', topic: 'overview' }, readIds: [] });
    assert.match(html, /href="\/academy\/05#lesson-summary"/);
    assert.doesNotMatch(html, /learning=/);
  }
});

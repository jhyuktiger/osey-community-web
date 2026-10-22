import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);

async function serverIcon() {
  // Use the application's own JSX compiler, with no DOM globals in the context.
  const { loadBindings, transform } = require('next/dist/build/swc');
  await loadBindings();
  const source = await readFile(new URL('../src/i18n/lucian-icon.tsx', import.meta.url), 'utf8');
  const { code } = await transform(source, {
    filename: 'lucian-icon.tsx',
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
    module: { type: 'commonjs' },
  });
  const module = { exports: {} as { LucianIcon: ComponentType<{ name: string; state?: string; size?: number }> } };
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    require: (id: string) => id.endsWith('.css') ? {} : require(id),
  });
  return module.exports.LucianIcon;
}

test('server rendering needs no browser globals and keeps the icon decorative at its reserved size', async () => {
  const Icon = await serverIcon();
  const html = renderToStaticMarkup(createElement(Icon, { name: 'sun', size: 19 }));
  assert.match(html, /data-lucian-icon="sun"/);
  assert.match(html, /data-icon-ready="false"/);
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /--lucian-icon-size:19px/);
  assert.match(html, /lucide-sun/);
  assert.equal((html.match(/<svg\b/g) ?? []).length, 1);
  assert.doesNotMatch(html, /<lucian-sun|aria-label=|<title/);
});

test('server fallbacks show the selected menu, saved bookmark, and completed copy states', async () => {
  const Icon = await serverIcon();
  const render = (name: string, state: string) => renderToStaticMarkup(createElement(Icon, { name, state }));
  assert.match(render('menu', 'closed'), /lucide-menu/);
  assert.match(render('menu', 'open'), /lucide-x/);
  assert.match(render('bookmark', 'on'), /fill="currentColor"/);
  assert.match(render('bookmark', 'off'), /fill="none"/);
  assert.match(render('copy', 'copied'), /lucide-check/);
  assert.match(render('copy', 'idle'), /lucide-copy/);
});

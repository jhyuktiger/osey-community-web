import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import type { ReactElement } from 'react';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));

async function openedHelp() {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const cache = new Map<string, Record<string, unknown>>();
  const states: unknown[] = [];
  let stateIndex = 0;
  let refIndex = 0;
  let pauses = 0;
  const react = require('react');
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return new Proxy({}, { get: (_target, key) => String(key) });
    if (cache.has(file)) return cache.get(file)!;
    const source = readFileSync(file, 'utf8');
    if (file.endsWith('.json')) return JSON.parse(source);
    const { code } = transformSync(source, { filename: file, jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module.exports);
    vm.runInNewContext(code, { module, exports: module.exports, URL, URLSearchParams, require: (id: string) => {
      if (id === 'react' && file.endsWith('/site-help-video.tsx')) return {
        ...react,
        useId: () => 'help-dialog-test',
        useEffect: () => {},
        useRef: (initial: unknown) => ({ current: refIndex++ === 2 ? { pause: () => { pauses++; } } : initial }),
        useState: (initial: unknown) => {
          const index = stateIndex++;
          states[index] = index === 0 ? true : initial;
          return [states[index], (next: unknown) => { states[index] = next; }];
        },
      };
      if (id === 'next/navigation') return { usePathname: () => '/' };
      if (id === 'next/link' || id === '@/i18n/document-link') return { __esModule: true, default: 'a' };
      if (id === 'next/image') return { __esModule: true, default: 'img' };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve actual dialog dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  const Help = load(path.join(root, 'src/components/site-help-video.tsx')).SiteHelpVideo as (props: { kind: 'entry' }) => ReactElement<{ children: ReactElement[] }>;
  const element = Help({ kind: 'entry' });
  const dialog = element.props.children.find(child => child.type === 'dialog') as ReactElement<{ onClose: (event: { currentTarget: { open: boolean } }) => void }>;
  assert.ok(dialog, 'Use the real native dialog handler, without duplicating its implementation');
  return {
    closeNotification: (nativeOpen: boolean) => dialog.props.onClose({ currentTarget: { open: nativeOpen } }),
    get open() { return states[0]; },
    get pauses() { return pauses; },
  };
}

test('a queued close notification from an earlier opening preserves the reopened help and its player', async () => {
  const help = await openedHelp();
  help.closeNotification(true);
  assert.equal(help.open, true, 'A newly open dialog must survive the previous queued native close event');
  assert.equal(help.pauses, 0, 'The previous event must not pause the new session');
});

test('a close notification for the currently closed help still pauses playback and clears open state', async () => {
  const help = await openedHelp();
  help.closeNotification(false);
  assert.equal(help.open, false);
  assert.equal(help.pauses, 1);
});

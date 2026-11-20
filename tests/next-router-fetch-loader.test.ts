import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const filename = fileURLToPath(new URL('../src/i18n/next-router-fetch-loader.cjs', import.meta.url));
const bridgePath = '/approved source/next-prefetch-transport.ts';
type Transform = (source: string, options: { nextVersion: string; bridgePath: string }) => string;
function transform(): Transform {
  assert.ok(existsSync(filename), 'The version-pinned Next router fetch bridge is implemented');
  return require(filename).transformNextRouterFetch as Transform;
}
const original = (esm = false) => readFileSync(require.resolve(`next/dist/${esm ? 'esm/' : ''}client/components/segment-cache/fetch.js`), 'utf8');

test('the pinned CommonJS router fetch delegates to the owned bridge without changing its arguments or promise', () => {
  const output = transform()(original(), { nextVersion: '16.4.5', bridgePath });
  const calls: unknown[][] = [], token = Promise.resolve(new Response('RSC'));
  const module = { exports: {} as { fetch?: (input: unknown, init?: unknown) => unknown } };
  vm.runInNewContext(output, { exports: module.exports, module, process: { env: {} }, require: (id: string) => {
    if (id === bridgePath) return { fetchWithDocumentLifecycle: (...args: unknown[]) => { calls.push(args); return token; } };
    if (id === './navigation-testing-lock') return { getPreLockFetch: () => null };
    throw new Error(`Unexpected dependency: ${id}`);
  } });
  const input = new URL('https://osey.app/academy/__next._tree.txt');
  const init = { headers: { 'Next-Router-Prefetch': '1' }, credentials: 'same-origin', priority: 'low' };
  assert.equal(module.exports.fetch!(input, init), token);
  assert.deepEqual(calls, [[input, init]]);
  assert.ok(output.startsWith('"use strict";'), 'Keep the original CommonJS strict directive');
  assert.doesNotMatch(output, /sourceMappingURL=/, 'Do not retain the upstream map for transformed source');
});

test('the pinned ESM entry delegates through the same bridge and preserves the optional testing-lock branch', async () => {
  const output = transform()(original(true), { nextVersion: '16.4.5', bridgePath });
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const { code } = transformSync(output, { filename: 'fetch.js', jsc: { parser: { syntax: 'ecmascript' }, target: 'es2022' }, module: { type: 'commonjs' } });
  const token = Promise.resolve(new Response('RSC')), locked = Promise.resolve(new Response('locked'));
  let bridgeCalls = 0;
  const module = { exports: {} as { fetch?: (input: unknown, init?: unknown) => unknown } };
  const process = { env: { __NEXT_EXPOSE_TESTING_API: false } };
  vm.runInNewContext(code, { module, exports: module.exports, process, require: (id: string) => {
    if (id === bridgePath) return { fetchWithDocumentLifecycle: () => { bridgeCalls++; return token; } };
    if (id === './navigation-testing-lock') return { getPreLockFetch: () => () => locked };
    throw new Error(`Unexpected dependency: ${id}`);
  } });
  assert.equal(module.exports.fetch!('/academy'), token);
  process.env.__NEXT_EXPOSE_TESTING_API = true;
  assert.equal(module.exports.fetch!('/academy'), locked);
  assert.equal(bridgeCalls, 1);
});

test('framework upgrades and unexpected source changes fail closed instead of silently patching a different module', () => {
  const patch = transform();
  for (const nextVersion of ['16.4.3', '16.4.4', '16.4.6']) {
    assert.throws(() => patch(original(), { nextVersion, bridgePath }), /Next.*review/i);
  }
  assert.throws(() => patch(original() + '\n', { nextVersion: '16.4.5', bridgePath }), /source.*review/i);
  assert.throws(() => patch('export const fetch = window.fetch;', { nextVersion: '16.4.5', bridgePath }), /source.*review/i);
});

test('the actual loader connects the copied source through a module-relative import', () => {
  transform();
  const loader = require(filename) as (this: { resourcePath: string; cacheable: () => void }, source: string) => string;
  for (const esm of [false, true]) {
    const resourcePath = require.resolve(`next/dist/${esm ? 'esm/' : ''}client/components/segment-cache/fetch.js`);
    let cacheable = false;
    const output = loader.call({ resourcePath, cacheable: () => { cacheable = true; } }, original(esm));
    const specifier = JSON.parse(output.match(esm ? /_oseyRouterFetch } from ("[^"]+")/ : /_oseyRouterFetch } = require\(("[^"]+")\)/)![1]);
    assert.ok(specifier.startsWith('.'), 'Turbopack runtime imports must be module-relative, not OS-absolute');
    assert.equal(path.resolve(path.dirname(resourcePath), specifier), path.join(path.dirname(filename), 'next-prefetch-transport.ts'));
    assert.equal(cacheable, true);
  }
});

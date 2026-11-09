import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import * as lifecycle from '../../src/i18n/document-prefetch-lifecycle.ts';

const require = createRequire(import.meta.url);
let cached: Record<string, unknown> | undefined;
export function loadDocumentLink(nextLink?: unknown): Record<string, unknown> {
  if (!nextLink && cached) return cached;
  const { transformSync } = require('next/dist/build/swc');
  const { code } = transformSync(readFileSync(new URL('../../src/i18n/document-link.tsx', import.meta.url), 'utf8'), {
    filename: 'document-link.tsx',
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
    module: { type: 'commonjs' },
  });
  const module = { exports: {} as Record<string, unknown> };
  vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
    if (id === './document-prefetch-lifecycle') return lifecycle;
    if (id === 'next/link' && nextLink) return { __esModule: true, default: nextLink };
    return require(id);
  } });
  if (!nextLink) cached = module.exports;
  return module.exports;
}

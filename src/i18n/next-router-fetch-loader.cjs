const { createHash } = require('node:crypto');
const path = require('node:path');

// Build-only, colocated with the shared lifecycle so every generated locale
// delegates to the same transport. Never write to node_modules at build time.
// 16.4.5 preserves the reviewed fetch entries and their prefetch callers byte-for-byte.
const reviewedVersion = '16.4.5';
const commonJS = '378770d930578c5103083c029f8e388c4315ec67666d5843b2ddfc8af9469061';
const esm = 'c654815886065d532207f212ad58a2198fa2c58cef9ca13d7a6bc66fa4c5abdb';

function transformNextRouterFetch(source, { nextVersion, bridgePath }) {
  if (nextVersion !== reviewedVersion) throw new Error('Next router fetch version changed; review the lifecycle bridge before building.');
  const digest = createHash('sha256').update(source).digest('hex');
  if (digest !== commonJS && digest !== esm) throw new Error('Next router fetch source changed; review the lifecycle bridge before building.');
  const target = JSON.stringify(bridgePath);
  const importBridge = digest === commonJS
    ? `const { fetchWithDocumentLifecycle: _oseyRouterFetch } = require(${target});`
    : `import { fetchWithDocumentLifecycle as _oseyRouterFetch } from ${target};`;
  const result = source.replace('return fetch(input, init);', 'return _oseyRouterFetch(input, init);')
    .replace(/\n\/\/# sourceMappingURL=fetch\.js\.map\s*$/, '\n');
  return digest === commonJS
    ? result.replace('"use strict";', `"use strict";\n${importBridge}`)
    : `${importBridge}\n${result}`;
}

module.exports = function nextRouterFetchLoader(source) {
  this.cacheable?.();
  const bridge = path.join(__dirname, 'next-prefetch-transport.ts');
  const relativeBridge = path.relative(path.dirname(this.resourcePath), bridge).split(path.sep).join('/');
  return transformNextRouterFetch(source, {
    nextVersion: require('next/package.json').version,
    bridgePath: relativeBridge.startsWith('.') ? relativeBridge : `./${relativeBridge}`,
  });
};
module.exports.transformNextRouterFetch = transformNextRouterFetch;

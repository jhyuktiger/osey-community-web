import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { checkPresenceConfig } = createRequire(import.meta.url)('../scripts/check-presence-config.mjs') as { checkPresenceConfig: (config: unknown) => void };
const config = JSON.parse(fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
test('reviewed free hosting isolates API and MP4 paths with only the existing SQLite binding', () => {
  assert.doesNotThrow(() => checkPresenceConfig(config));
  for (const cpu_ms of [10, 100, 30000]) assert.throws(() => checkPresenceConfig({ ...config, limits: { cpu_ms } }), /Free uses its built-in CPU limit/);
  assert.throws(() => checkPresenceConfig({ ...config, assets: { ...config.assets, run_worker_first: true } }));
  assert.throws(() => checkPresenceConfig({ ...config, assets: { ...config.assets, run_worker_first: ['/api/*'] } }));
  for (const broadRoute of ['/media/*', '/*']) assert.throws(() => checkPresenceConfig({ ...config, assets: { ...config.assets, run_worker_first: ['/api/presence', '/api/usage', broadRoute] } }));
  assert.throws(() => checkPresenceConfig({ ...config, assets: { ...config.assets, run_worker_first: ['/api/presence'] } }));
  assert.throws(() => checkPresenceConfig({ ...config, durable_objects: { bindings: [...config.durable_objects.bindings, { name: 'UNREVIEWED', class_name: 'Extra' }] } }));
  assert.throws(() => checkPresenceConfig({ ...config, migrations: [{ tag: 'presence-sqlite-v1', new_classes: ['PresenceCounter'] }] }));
  assert.throws(() => checkPresenceConfig({ ...config, observability: { enabled: true } }));
  assert.throws(() => checkPresenceConfig({ ...config, routes: [{ pattern: 'other.example', custom_domain: true }] }));
  assert.throws(() => checkPresenceConfig({ ...config, kv_namespaces: [{ binding: 'KV', id: 'unreviewed' }] }));
});

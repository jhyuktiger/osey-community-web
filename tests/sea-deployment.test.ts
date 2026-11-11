import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { checkPresenceConfig } = createRequire(import.meta.url)('../scripts/check-presence-config.mjs') as { checkPresenceConfig: (config: unknown) => void };
const base = JSON.parse(fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
test('sea room runtime is additive and restricted to the explicit API prefix', () => {
  const reviewed = { ...base,
    assets: { ...base.assets, run_worker_first: ['/api/presence', '/api/usage', '/api/sea/*', '/media/*.mp4'] },
    durable_objects: { bindings: [{ name: 'PRESENCE', class_name: 'PresenceCounter' }, { name: 'SEA_ROOMS', class_name: 'SeaRoom' }, { name: 'SEA_OPERATIONS', class_name: 'SeaOperations' }] },
    migrations: [{ tag: 'presence-sqlite-v1', new_sqlite_classes: ['PresenceCounter'] }, { tag: 'sea-rooms-sqlite-v1', new_sqlite_classes: ['SeaRoom'] }, { tag: 'sea-operations-sqlite-v1', new_sqlite_classes: ['SeaOperations'] }],
  };
  assert.doesNotThrow(() => checkPresenceConfig(reviewed));
  assert.throws(() => checkPresenceConfig({ ...reviewed, assets: { ...reviewed.assets, run_worker_first: ['/api/*'] } }));
  assert.throws(() => checkPresenceConfig({ ...reviewed, durable_objects: { bindings: [{ name: 'SEA_ROOMS', class_name: 'SeaRoom' }, { name: 'SEA_OPERATIONS', class_name: 'SeaOperations' }] } }));
  assert.throws(() => checkPresenceConfig({ ...reviewed, migrations: [{ tag: 'sea-rooms-sqlite-v1', new_classes: ['SeaRoom'] }] }));
});

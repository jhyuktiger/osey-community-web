import assert from 'node:assert/strict';

export function checkPresenceConfig(config) {
  assert.deepEqual(Object.keys(config).sort(), ['$schema', 'assets', 'compatibility_date', 'durable_objects', 'main', 'migrations', 'name', 'observability', 'routes', 'workers_dev'].sort(), 'Only reviewed static hosting and presence runtime are allowed; Free uses its built-in CPU limit');
  assert.equal(config.name, 'osey-community-web');
  assert.equal(config.main, 'worker/index.ts');
  assert.deepEqual(config.assets, { directory: './out', binding: 'ASSETS', run_worker_first: ['/api/presence', '/api/usage', '/api/sea/*', '/media/*.mp4'], html_handling: 'drop-trailing-slash', not_found_handling: '404-page' });
  assert.deepEqual(config.durable_objects, { bindings: [
    { name: 'PRESENCE', class_name: 'PresenceCounter' },
    { name: 'SEA_ROOMS', class_name: 'SeaRoom' },
    { name: 'SEA_OPERATIONS', class_name: 'SeaOperations' },
  ] });
  assert.deepEqual(config.migrations, [
    { tag: 'presence-sqlite-v1', new_sqlite_classes: ['PresenceCounter'] },
    { tag: 'sea-rooms-sqlite-v1', new_sqlite_classes: ['SeaRoom'] },
    { tag: 'sea-operations-sqlite-v1', new_sqlite_classes: ['SeaOperations'] },
  ], 'Keep the existing presence migration and add only reviewed SQLite room and operator storage');
  assert.deepEqual(config.observability, { enabled: false });
  assert.deepEqual(config.routes, [{ pattern: 'osey.app', custom_domain: true }, { pattern: 'www.osey.app', custom_domain: true }]);
}

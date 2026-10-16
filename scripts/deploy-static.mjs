import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
assert.ok(args.length === 0 || (args.length === 1 && args[0] === '--dry-run'), 'Only --dry-run is supported; service and domains come from wrangler.jsonc');
if (process.env.WRANGLER_CI_OVERRIDE_NAME) assert.equal(process.env.WRANGLER_CI_OVERRIDE_NAME, 'osey-community-web', 'Cloudflare Builds must target the existing service');
const config = JSON.parse(await fs.readFile(path.join(root, 'wrangler.jsonc'), 'utf8'));
assert.equal(config.name, 'osey-community-web', 'Keep the existing Cloudflare service');
assert.deepEqual(Object.keys(config).sort(), ['$schema', 'assets', 'compatibility_date', 'name', 'routes', 'workers_dev'].sort(), 'Static assets only; review any runtime or binding change before release');
assert.deepEqual(config.routes, [
  { pattern: 'osey.app', custom_domain: true },
  { pattern: 'www.osey.app', custom_domain: true },
]);
assert.deepEqual(config.assets, { directory: './out', html_handling: 'drop-trailing-slash', not_found_handling: '404-page' });
const env = { ...process.env, SITE_URL: 'https://osey.app', SITE_INDEXING: 'public-guides', WRANGLER_SEND_METRICS: 'false' };
async function run(file, arguments_) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(root, file), ...arguments_], { cwd: root, env, stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve() : reject(new Error(`${file} exited with ${code}`)));
  });
}
// A preview build fails this production metadata check instead of being published.
await run('scripts/verify-static-export.mjs', []);
await run('node_modules/wrangler/bin/wrangler.js', ['deploy', '--config', path.join(root, 'wrangler.jsonc'), '--env', '', ...args]);

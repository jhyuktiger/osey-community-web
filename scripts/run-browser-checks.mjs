import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scripts = fileURLToPath(new URL('.', import.meta.url));
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/full-review');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
if (engine !== 'chromium' && engine !== 'webkit') throw new Error(`Unsupported TEST_BROWSER_ENGINE: ${engine}`);
const checks = (await fs.readdir(scripts)).filter(name => /^verify-.+\.mjs$/.test(name) || name === 'verify-usage-client.ts').sort();
const results = [];
await fs.mkdir(output, { recursive: true });

for (const file of checks) {
  const directory = path.join(output, file.replace(/^verify-|\.(?:mjs|ts)$/g, ''));
  await fs.mkdir(directory, { recursive: true });
  console.log(`\nRunning ${file}`);
  const started = Date.now();
  let log = '';
  const code = await new Promise(resolve => {
    const args = file === 'verify-usage-client.ts' ? ['--experimental-strip-types', '--test', path.join(scripts, file)] : [path.join(scripts, file)];
    const child = spawn(process.execPath, args, {
      env: { ...process.env, TEST_BASE_URL: base, TEST_CASE: '', TEST_SCREENSHOT_DIR: directory, TEST_REPORT_DIR: directory },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => {
      log += chunk.toString();
      process.stdout.write(chunk);
    });
    child.on('error', error => { log += error.message; resolve(1); });
    child.on('close', code => resolve(code ?? 1));
  });
  await fs.writeFile(path.join(directory, 'command.log'), log);
  results.push({ file, status: code === 0 ? 'PASS' : 'FAIL', exitCode: code, durationMs: Date.now() - started,
    passedGroups: (log.match(/^PASS /gm) || []).length });
  await fs.writeFile(path.join(output, 'summary.json'), JSON.stringify({ base, engine, checkedAt: new Date().toISOString(), results }, null, 2));
}

const failed = results.filter(result => result.status === 'FAIL');
console.log(`\n${results.length - failed.length}/${results.length} verification scripts passed; ${results.reduce((sum, result) => sum + result.passedGroups, 0)} passed groups. Reports: ${output}`);
if (failed.length) process.exitCode = 1;

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('..', import.meta.url));
const artifacts = path.join(root, 'test-results/acquisition-quality/check-runner');
const runnerEnvironment = { ...process.env };
// The CLI runner starts outside node:test; do not mark its children as nested tests.
delete runnerEnvironment.NODE_TEST_CONTEXT;

async function fixture(failExisting = false) {
  await mkdir(artifacts, { recursive: true });
  const directory = await mkdtemp(path.join(artifacts, 'fixture-'));
  for (const file of ['run-browser-checks.mjs', 'run-webkit-checks.mjs']) {
    await copyFile(path.join(root, 'scripts', file), path.join(directory, file));
  }
  await writeFile(path.join(directory, 'verify-existing.mjs'), `
    console.log('PASS existing check');
    ${failExisting ? 'process.exitCode = 7;' : ''}
  `);
  await writeFile(path.join(directory, 'verify-usage-client.ts'), `
    import assert from 'node:assert/strict';
    import test from 'node:test';
    const engine: string = process.env.TEST_BROWSER_ENGINE || 'chromium';
    test('usage fixture receives the TypeScript test runner arguments', () => {
      assert.ok(process.execArgv.includes('--experimental-strip-types'));
      assert.equal(process.env.NODE_TEST_CONTEXT, 'child-v8');
      console.log('PASS usage check ' + engine);
    });
  `);
  // An unrelated TypeScript script must not become an implicit browser check.
  await writeFile(path.join(directory, 'verify-unrelated.ts'), "throw new Error('must not run');");
  return directory;
}

for (const engine of ['chromium', 'webkit']) {
  test(`${engine} full checks select the usage TypeScript test once and preserve existing mjs checks`, async () => {
    const directory = await fixture();
    try {
      const output = path.join(directory, 'output');
      const result = spawnSync(process.execPath, [path.join(directory, engine === 'webkit' ? 'run-webkit-checks.mjs' : 'run-browser-checks.mjs')], {
        env: { ...runnerEnvironment, TEST_BROWSER_ENGINE: 'chromium', TEST_SCREENSHOT_DIR: output },
        encoding: 'utf8', timeout: 15000,
      });
      assert.equal(result.status, 0, result.stdout + result.stderr);
      const summary = JSON.parse(await readFile(path.join(output, 'summary.json'), 'utf8'));
      assert.equal(summary.engine, engine);
      assert.deepEqual(summary.results.map((entry: { file: string; status: string }) => [entry.file, entry.status]), [
        ['verify-existing.mjs', 'PASS'],
        ['verify-usage-client.ts', 'PASS'],
      ]);
      const log = await readFile(path.join(output, 'usage-client/command.log'), 'utf8');
      assert.equal(log.match(new RegExp(`PASS usage check ${engine}`, 'g'))?.length, 1);
      assert.equal(await readFile(path.join(output, 'existing/command.log'), 'utf8'), 'PASS existing check\n');
    } finally { await rm(directory, { recursive: true, force: true }); }
  });
}

test('a failed existing check keeps its nonzero exit, separate log, and later usage check', async () => {
  const directory = await fixture(true);
  try {
    const output = path.join(directory, 'output');
    const result = spawnSync(process.execPath, [path.join(directory, 'run-browser-checks.mjs')], {
      env: { ...runnerEnvironment, TEST_BROWSER_ENGINE: 'chromium', TEST_SCREENSHOT_DIR: output },
      encoding: 'utf8', timeout: 15000,
    });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    const summary = JSON.parse(await readFile(path.join(output, 'summary.json'), 'utf8'));
    assert.deepEqual(summary.results.map((entry: { file: string; status: string; exitCode: number }) => [entry.file, entry.status, entry.exitCode]), [
      ['verify-existing.mjs', 'FAIL', 7],
      ['verify-usage-client.ts', 'PASS', 0],
    ]);
    assert.match(await readFile(path.join(output, 'usage-client/command.log'), 'utf8'), /PASS usage check chromium/);
    assert.equal(await readFile(path.join(output, 'existing/command.log'), 'utf8'), 'PASS existing check\n');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

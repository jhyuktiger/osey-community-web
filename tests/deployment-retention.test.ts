import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import {
  planDeploymentPrune, applyDeploymentPrune, withDeploymentLock, recordCurrentDeployment,
} from '../scripts/deployment-retention.ts';
import { replaceStaticOutput } from '../scripts/static-output.ts';

async function fixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'osey-retention-test-'));
  const artifacts = path.join(root, 'deploy-artifacts');
  await fs.mkdir(artifacts);
  await fs.mkdir(path.join(root, 'node_modules'));
  return { root, artifacts };
}

async function preview(root: string, suffix: string, day: number) {
  const directory = path.join(root, 'deploy-artifacts', `odyssey-preview-${suffix}`);
  const files: Record<string, string> = {};
  for (const file of ['src/app/page.tsx', 'public/brand.webp', 'licenses/notice.txt', 'THIRD_PARTY_NOTICES.md', 'next.config.ts', 'tsconfig.json', 'next-env.d.ts', 'package-lock.json', 'package.json']) {
    await fs.mkdir(path.dirname(path.join(directory, file)), { recursive: true });
    await fs.writeFile(path.join(directory, file), file);
    files[file] = createHash('sha256').update(file).digest('hex');
  }
  await fs.writeFile(path.join(directory, 'DEPLOYMENT_MANIFEST.json'), JSON.stringify({
    format: 1, runtime: 'Node.js', createdAt: `2026-10-${String(day).padStart(2, '0')}T00:00:00.000Z`, files,
  }));
  await fs.symlink(path.join(root, 'node_modules'), path.join(directory, 'node_modules'));
  await fs.mkdir(path.join(directory, '.next/cache'), { recursive: true });
  await fs.writeFile(path.join(directory, '.next/cache/build'), 'generated build cache');
  return directory;
}

test('dry-run plans are repeatable and only reviewed old generated snapshots are removed', async () => {
  const f = await fixture();
  try {
    await fs.writeFile(path.join(f.root, 'node_modules', 'keep'), 'dependency bytes');
    for (const tree of ['src', 'public', 'assets', 'backups', 'private-reports', '.git']) {
      await fs.mkdir(path.join(f.root, tree));
      await fs.writeFile(path.join(f.root, tree, 'original'), 'authored original');
    }
    for (let day = 1; day <= 8; day++) await preview(f.root, `old00${day}`, day);
    const first = await planDeploymentPrune(f.root);
    assert.deepEqual(first.remove.map(item => item.name), ['odyssey-preview-old001', 'odyssey-preview-old002', 'odyssey-preview-old003']);
    assert.deepEqual(await planDeploymentPrune(f.root), first);
    assert.equal((await fs.readdir(f.artifacts)).length, 8, 'planning must not delete');
    const result = await applyDeploymentPrune(f.root, first);
    assert.equal(result.removed.length, 3);
    assert.deepEqual(await fs.readdir(f.artifacts), ['odyssey-preview-old004', 'odyssey-preview-old005', 'odyssey-preview-old006', 'odyssey-preview-old007', 'odyssey-preview-old008']);
    assert.equal(await fs.readFile(path.join(f.root, 'node_modules', 'keep'), 'utf8'), 'dependency bytes');
    for (const tree of ['src', 'public', 'assets', 'backups', 'private-reports', '.git']) {
      assert.equal(await fs.readFile(path.join(f.root, tree, 'original'), 'utf8'), 'authored original');
    }
    assert.deepEqual((await applyDeploymentPrune(f.root, first)).removed, [], 'reapplying a completed plan is harmless');
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('current output, explicit rollback snapshots, malformed and unknown material survive cleanup', async () => {
  const f = await fixture();
  try {
    const current = await preview(f.root, 'old001', 1);
    await preview(f.root, 'old002', 2);
    await preview(f.root, 'old003', 3);
    await preview(f.root, 'old004', 4);
    const invalid = await preview(f.root, 'bad001', 1);
    const manifest = JSON.parse(await fs.readFile(path.join(invalid, 'DEPLOYMENT_MANIFEST.json'), 'utf8'));
    manifest.files['../source/private.txt'] = 'a'.repeat(64);
    await fs.writeFile(path.join(invalid, 'DEPLOYMENT_MANIFEST.json'), JSON.stringify(manifest));
    const worktree = await preview(f.root, 'git001', 1);
    await fs.writeFile(path.join(worktree, '.git'), 'gitdir: /outside/worktrees/keep');
    const uploads = await preview(f.root, 'up0001', 1);
    await fs.mkdir(path.join(uploads, 'user-uploads'));
    await fs.mkdir(path.join(f.artifacts, 'unknown-backup'));
    await fs.symlink(path.join(f.root, 'node_modules'), path.join(f.artifacts, 'odyssey-preview-link01'));
    const nested = await preview(f.root, 'link02', 1);
    await fs.symlink(path.join(f.root, 'node_modules'), path.join(nested, 'src/external'));
    await withDeploymentLock(f.artifacts, lock => recordCurrentDeployment(f.root, current, lock));
    const plan = await planDeploymentPrune(f.root, { keep: 1, protect: ['odyssey-preview-old002'] });
    assert.deepEqual(plan.remove.map(item => item.name), ['odyssey-preview-old003']);
    await applyDeploymentPrune(f.root, plan);
    for (const name of ['old001', 'old002', 'old004', 'bad001', 'git001', 'up0001', 'link01', 'link02']) {
      assert.ok(await fs.lstat(path.join(f.artifacts, `odyssey-preview-${name}`)), name);
    }
    assert.ok(await fs.stat(path.join(f.artifacts, 'unknown-backup')));
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('a shared build lock prevents package/prune races and is released after failure', async () => {
  const f = await fixture();
  try {
    await preview(f.root, 'old001', 1);
    const plan = await planDeploymentPrune(f.root, { keep: 0 });
    await assert.rejects(withDeploymentLock(f.artifacts, async () => {
      await assert.rejects(applyDeploymentPrune(f.root, plan), /lock/i);
      await assert.rejects(withDeploymentLock(f.artifacts, async () => {}), /lock/i);
      assert.ok(await fs.stat(path.join(f.artifacts, 'odyssey-preview-old001')));
      throw new Error('build failed');
    }), /build failed/);
    assert.deepEqual((await applyDeploymentPrune(f.root, plan)).removed, ['odyssey-preview-old001']);
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('localized generated routes remain eligible while unknown nested source directories are retained', async () => {
  const f = await fixture();
  try {
    const localized = await preview(f.root, 'old001', 1);
    await fs.rename(path.join(localized, 'src/app'), path.join(localized, 'src/app-original'));
    await fs.mkdir(path.join(localized, 'src/app'));
    await fs.rename(path.join(localized, 'src/app-original'), path.join(localized, 'src/app/(ko)'));
    await fs.mkdir(path.join(localized, 'src/app/(en)/en'), { recursive: true });
    await fs.writeFile(path.join(localized, 'src/app/(en)/en/page.tsx'), 'translated source');
    await fs.writeFile(path.join(localized, 'src/app/global-not-found.tsx'), 'generated not-found');
    const unknown = await preview(f.root, 'old002', 2);
    await fs.mkdir(path.join(unknown, 'public/personal-originals'));
    const plan = await planDeploymentPrune(f.root, { keep: 0 });
    assert.deepEqual(plan.remove.map(item => item.name), ['odyssey-preview-old001']);
    await applyDeploymentPrune(f.root, plan);
    assert.ok(await fs.stat(path.join(unknown, 'public/personal-originals')));
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('changed artifacts, malformed plans and redirected artifact roots fail closed', async () => {
  const f = await fixture();
  try {
    const old = await preview(f.root, 'old001', 1);
    const plan = await planDeploymentPrune(f.root, { keep: 0 });
    await fs.writeFile(path.join(old, 'user-file.txt'), 'keep');
    await assert.rejects(applyDeploymentPrune(f.root, plan), /changed|stale/i);
    await assert.rejects(applyDeploymentPrune(f.root, { ...plan, remove: [{ ...plan.remove[0], name: '../node_modules' }] }), /plan/i);
    await fs.rename(f.artifacts, path.join(f.root, 'original-artifacts'));
    await fs.symlink(path.join(f.root, 'original-artifacts'), f.artifacts);
    await assert.rejects(planDeploymentPrune(f.root), /symlink|real directory/i);
    assert.equal(await fs.readFile(path.join(f.root, 'original-artifacts', 'odyssey-preview-old001', 'user-file.txt'), 'utf8'), 'keep');
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('a malformed current-output pointer refuses the entire cleanup instead of losing its protection', async () => {
  const f = await fixture();
  try {
    const directory = await preview(f.root, 'old001', 1);
    await fs.writeFile(path.join(f.artifacts, '.deployment-state.json'), JSON.stringify({ format: 1, current: ['odyssey-preview-old001'] }));
    await assert.rejects(planDeploymentPrune(f.root, { keep: 0 }), /state/i);
    assert.ok(await fs.stat(directory));
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('failed output preparation preserves the previous complete output and success replaces it', async () => {
  const f = await fixture();
  try {
    const source = path.join(f.root, 'built');
    await fs.mkdir(source);
    await fs.writeFile(path.join(source, 'index.html'), 'new output');
    await fs.mkdir(path.join(f.root, 'out'));
    await fs.writeFile(path.join(f.root, 'out/index.html'), 'last good output');
    await assert.rejects(replaceStaticOutput(f.root, source, async pending => {
      await fs.writeFile(path.join(pending, '_headers'), 'prepared');
      throw new Error('header preparation failed');
    }), /header preparation failed/);
    assert.equal(await fs.readFile(path.join(f.root, 'out/index.html'), 'utf8'), 'last good output');
    assert.deepEqual((await fs.readdir(f.root)).filter(name => name.startsWith('out-')), []);
    await replaceStaticOutput(f.root, source);
    assert.equal(await fs.readFile(path.join(f.root, 'out/index.html'), 'utf8'), 'new output');
    assert.deepEqual((await fs.readdir(f.root)).filter(name => name.startsWith('out-')), []);
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

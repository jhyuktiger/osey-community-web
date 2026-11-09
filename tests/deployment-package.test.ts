import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { prepareDeployment } from '../scripts/package-deployment.ts';
import { withDeploymentLock } from '../scripts/deployment-retention.ts';

async function fixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'odyssey-deploy-test-'));
  const source = path.join(root, 'source');
  const output = path.join(root, 'output');
  await fs.mkdir(path.join(source, 'src/app'), { recursive: true });
  await fs.mkdir(path.join(source, 'public/brand'), { recursive: true });
  await fs.mkdir(path.join(source, 'licenses'), { recursive: true });
  await fs.writeFile(path.join(source, 'src/app/page.tsx'), 'approved page');
  await fs.writeFile(path.join(source, 'public/brand/osey.webp'), 'approved portrait');
  await fs.writeFile(path.join(source, 'THIRD_PARTY_NOTICES.md'), 'MIT notice: licenses/lucian-uxui-MIT.txt');
  await fs.writeFile(path.join(source, 'licenses/lucian-uxui-MIT.txt'), 'Copyright (c) 2026 Seokwoooo. Permission is hereby granted.');
  for (const name of ['next.config.ts', 'tsconfig.json', 'next-env.d.ts', 'package-lock.json']) {
    await fs.writeFile(path.join(source, name), '{}');
  }
  await fs.writeFile(path.join(source, 'package.json'), JSON.stringify({
    name: 'odyssey-test', private: true, type: 'module',
    dependencies: { next: '16.4.0' }, devDependencies: { typescript: '7.0.2' },
    scripts: { build: 'next build', start: 'next start --hostname 127.0.0.1', postinstall: 'unexpected side effect', test: 'missing-file' },
  }));
  return { root, source, output };
}

test('deployment package copies executable source and approved assets while excluding private project material', async () => {
  const f = await fixture();
  try {
    for (const name of ['.env.local', 'private-notes.md', 'AGENTS.md']) await fs.writeFile(path.join(f.source, name), 'private');
    await fs.mkdir(path.join(f.source, 'backups'));
    await fs.writeFile(path.join(f.source, 'backups/original.html'), 'private original');
    const { directory } = await prepareDeployment(f.source, f.output);
    assert.deepEqual((await fs.readdir(directory)).sort(), [
      'DEPLOYMENT_MANIFEST.json', 'THIRD_PARTY_NOTICES.md', 'licenses', 'next-env.d.ts', 'next.config.ts', 'package-lock.json', 'package.json', 'public', 'src', 'tsconfig.json',
    ].sort());
    assert.equal(await fs.readFile(path.join(directory, 'src/app/page.tsx'), 'utf8'), 'approved page');
    assert.equal(await fs.readFile(path.join(directory, 'public/brand/osey.webp'), 'utf8'), 'approved portrait');
    assert.equal(await fs.readFile(path.join(directory, 'THIRD_PARTY_NOTICES.md'), 'utf8'), 'MIT notice: licenses/lucian-uxui-MIT.txt');
    assert.equal(await fs.readFile(path.join(directory, 'licenses/lucian-uxui-MIT.txt'), 'utf8'), 'Copyright (c) 2026 Seokwoooo. Permission is hereby granted.');
    const pkg = JSON.parse(await fs.readFile(path.join(directory, 'package.json'), 'utf8'));
    assert.deepEqual(pkg.scripts, { build: 'next build', start: 'next start --hostname 0.0.0.0' });
    assert.deepEqual(pkg.dependencies, { next: '16.4.0' });
    assert.deepEqual(pkg.devDependencies, { typescript: '7.0.2' });
    const manifest = JSON.parse(await fs.readFile(path.join(directory, 'DEPLOYMENT_MANIFEST.json'), 'utf8'));
    assert.equal(manifest.files['public/brand/osey.webp'], createHash('sha256').update('approved portrait').digest('hex'));
    assert.equal(manifest.files['.env.local'], undefined);
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('deployment package fails before producing an artifact when required source is missing', async () => {
  const f = await fixture();
  try {
    await fs.unlink(path.join(f.source, 'package-lock.json'));
    await assert.rejects(prepareDeployment(f.source, f.output), /package-lock.json/);
    assert.deepEqual(await fs.readdir(f.output).catch(() => []), []);
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('deployment package rejects symlinks so a public asset cannot pull in a private file', async () => {
  const f = await fixture();
  try {
    await fs.writeFile(path.join(f.root, 'secret.txt'), 'private');
    await fs.symlink(path.join(f.root, 'secret.txt'), path.join(f.source, 'public/leak.txt'));
    await assert.rejects(prepareDeployment(f.source, f.output), /symlink/i);
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('deployment package rejects accidental credential files inside source and public trees', async () => {
  for (const name of ['public/.env.production', 'src/.dev.vars', 'public/certificate.pem', 'public/private.key']) {
    const f = await fixture();
    try {
      await fs.writeFile(path.join(f.source, name), 'private');
      await assert.rejects(prepareDeployment(f.source, f.output), /credential/i, name);
    } finally { await fs.rm(f.root, { recursive: true, force: true }); }
  }
});

test('deployment package keeps previous artifacts and does not mutate original package scripts', async () => {
  const f = await fixture();
  try {
    const before = await fs.readFile(path.join(f.source, 'package.json'), 'utf8');
    const first = await prepareDeployment(f.source, f.output);
    const second = await prepareDeployment(f.source, f.output);
    assert.notEqual(first.directory, second.directory);
    assert.equal(await fs.readFile(path.join(f.source, 'package.json'), 'utf8'), before);
    assert.equal(await fs.readFile(path.join(first.directory, 'src/app/page.tsx'), 'utf8'), 'approved page');
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('deployment package rejects output inside copied trees instead of recursively copying artifacts', async () => {
  const f = await fixture();
  try {
    await assert.rejects(prepareDeployment(f.source, path.join(f.source, 'public/deploy')), /output/i);
    await assert.rejects(prepareDeployment(f.source, path.join(f.source, 'src/deploy')), /output/i);
    await assert.rejects(prepareDeployment(f.source, path.join(f.source, 'licenses/deploy')), /output/i);
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

test('deployment packaging refuses to create a snapshot while cleanup or another build owns its lock', async () => {
  const f = await fixture();
  try {
    await withDeploymentLock(f.output, async () => {
      await assert.rejects(prepareDeployment(f.source, f.output), /lock/i);
      assert.deepEqual((await fs.readdir(f.output)).filter(name => name.startsWith('odyssey-preview-')), []);
    });
    assert.ok((await prepareDeployment(f.source, f.output)).directory);
  } finally { await fs.rm(f.root, { recursive: true, force: true }); }
});

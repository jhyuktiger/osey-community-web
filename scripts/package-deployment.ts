import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { applyDeploymentPrune, assertDeploymentLock, planDeploymentPrune, withDeploymentLock } from './deployment-retention.ts';
import type { DeploymentLock } from './deployment-retention.ts';

const sourceItems = ['src', 'public', 'licenses', 'THIRD_PARTY_NOTICES.md', 'next.config.ts', 'tsconfig.json', 'next-env.d.ts', 'package-lock.json', 'package.json'];

async function filesIn(directory: string, relative: string): Promise<string[]> {
  const file = path.join(directory, relative);
  const info = await fs.lstat(file);
  if (info.isSymbolicLink()) throw new Error(`Deployment source contains a symlink: ${relative}`);
  if (/^(\.env|\.dev\.vars)/i.test(path.basename(relative)) || /\.(pem|key)$/i.test(relative)) {
    throw new Error(`Deployment source contains a credential file: ${relative}`);
  }
  if (info.isDirectory()) {
    const groups = await Promise.all((await fs.readdir(file)).sort().map(name => filesIn(directory, path.join(relative, name))));
    return groups.flat();
  }
  if (!info.isFile()) throw new Error(`Unsupported deployment source: ${relative}`);
  return [relative];
}

export async function prepareDeployment(sourceRoot: string, outputRoot: string, options: { lock?: DeploymentLock } = {}) {
  const source = await fs.realpath(sourceRoot);
  const files = (await Promise.all(sourceItems.map(item => filesIn(source, item)))).flat();
  const pkg = JSON.parse(await fs.readFile(path.join(source, 'package.json'), 'utf8'));
  pkg.scripts = { build: 'next build', start: 'next start --hostname 0.0.0.0' };
  await fs.mkdir(outputRoot, { recursive: true });
  const output = await fs.realpath(outputRoot);
  for (const tree of ['src', 'public', 'licenses']) {
    const relative = path.relative(path.join(source, tree), output);
    if (!relative || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))) {
      throw new Error('Deployment output must be outside copied source trees');
    }
  }
  const copy = async (lock: DeploymentLock) => {
    assertDeploymentLock(lock, output);
    const directory = await fs.mkdtemp(path.join(output, 'odyssey-preview-'));
    try {
      for (const file of files) {
        await fs.mkdir(path.dirname(path.join(directory, file)), { recursive: true });
        await fs.copyFile(path.join(source, file), path.join(directory, file));
      }
      await fs.writeFile(path.join(directory, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
      const hashes: Record<string, string> = {};
      for (const file of files.sort()) {
        hashes[file.split(path.sep).join('/')] = createHash('sha256').update(await fs.readFile(path.join(directory, file))).digest('hex');
      }
      await fs.writeFile(path.join(directory, 'DEPLOYMENT_MANIFEST.json'), JSON.stringify({
        format: 1, runtime: 'Node.js', createdAt: new Date().toISOString(), files: hashes,
      }, null, 2) + '\n');
      return { directory, fileCount: files.length };
    } catch (error) {
      await fs.rm(directory, { recursive: true, force: true });
      throw error;
    }
  };
  if (options.lock) return copy(options.lock);
  return withDeploymentLock(output, copy);
}

if (import.meta.main) {
  const source = fileURLToPath(new URL('../', import.meta.url));
  await withDeploymentLock(path.join(source, 'deploy-artifacts'), async lock => {
    const result = await prepareDeployment(source, lock.root, { lock });
    console.log(`Deployment source prepared: ${result.directory}`);
    console.log(`${result.fileCount} files; SHA-256 manifest included. No upload or deployment performed.`);
    const plan = await planDeploymentPrune(source, { lock, protect: [path.basename(result.directory)] });
    console.log(`Artifact retention: ${plan.retained.length} kept, ${plan.remove.length} old generated snapshots eligible, ${plan.ignored.length} unknown entries preserved.`);
    await applyDeploymentPrune(source, plan, { lock });
  });
}

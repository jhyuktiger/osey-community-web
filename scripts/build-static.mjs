import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import sharp from 'sharp';
import { prepareDeployment } from './package-deployment.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(root, 'public/brand/osey-white-shirt-front.webp');
const generated = path.join(root, 'public/brand/static');
await fs.mkdir(generated, { recursive: true });
for (const width of [640, 1086]) {
  await sharp(source).resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(generated, `osey-white-shirt-front-${width}.webp`));
}

// Next16.4 always uses .next internally for export. Build a checked source copy
// so creating the static site cannot replace the still-running legacy build.
const { directory } = await prepareDeployment(root, path.join(root, 'deploy-artifacts'));
await fs.symlink(path.join(root, 'node_modules'), path.join(directory, 'node_modules'), 'dir');
console.log(`Isolated static build: ${directory}`);
await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'build'], {
    cwd: directory,
    stdio: 'inherit',
    env: { ...process.env, NEXT_STATIC_EXPORT: '1', ODYSSEY_BUILD_ROOT: root, SITE_URL: process.env.SITE_URL || 'https://osey.app' },
  });
  child.once('error', reject);
  child.once('exit', code => code === 0 ? resolve() : reject(new Error(`Static build exited with ${code}`)));
});
const pending = path.join(root, 'out-pending');
await fs.rm(pending, { recursive: true, force: true });
await fs.cp(path.join(directory, 'out'), pending, { recursive: true });
await fs.rm(path.join(root, 'out'), { recursive: true, force: true });
await fs.rename(pending, path.join(root, 'out'));
console.log('Static assets ready in out/. The legacy .next build was not changed.');

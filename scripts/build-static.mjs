import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import sharp from 'sharp';
import { prepareDeployment } from './package-deployment.ts';
import { indexingMetadata, isPublicIndexingEnabled } from '../src/lib/indexing-policy.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
// The fallback public origin is for share-image URLs only. It must not opt an
// incompletely configured preview into public indexing.
const publicIndexing = isPublicIndexingEnabled(process.env.SITE_URL, process.env.SITE_INDEXING);
const source = path.join(root, 'assets/brand/osey-white-shirt-open-source.png');
const generated = path.join(root, 'public/brand/static');
await fs.mkdir(generated, { recursive: true });
for (const width of [640, 1086]) {
  await sharp(source).resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(generated, `osey-white-shirt-open-${width}.webp`));
}

// Prepare the current Academy photo while retaining all prior portrait assets.
await import('./prepare-osey-academy-gesture.mjs');

// Next16.4 always uses .next internally for export. Build a checked source copy
// so creating the static site cannot replace the still-running legacy build.
const { directory } = await prepareDeployment(root, path.join(root, 'deploy-artifacts'));
await fs.symlink(path.join(root, 'node_modules'), path.join(directory, 'node_modules'), 'dir');
console.log(`Isolated static build: ${directory}`);
await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'build'], {
    cwd: directory,
    stdio: 'inherit',
    env: { ...process.env, NEXT_STATIC_EXPORT: '1', ODYSSEY_BUILD_ROOT: root, SITE_URL: process.env.SITE_URL || 'https://osey.app', SITE_INDEXING: publicIndexing ? 'public-guides' : 'disabled' },
  });
  child.once('error', reject);
  child.once('exit', code => code === 0 ? resolve() : reject(new Error(`Static build exited with ${code}`)));
});
const pending = path.join(root, 'out-pending');
await fs.rm(pending, { recursive: true, force: true });
await fs.cp(path.join(directory, 'out'), pending, { recursive: true });
await fs.rm(path.join(root, 'out'), { recursive: true, force: true });
await fs.rename(pending, path.join(root, 'out'));
const siteUrl = process.env.SITE_URL || 'https://osey.app';
if (publicIndexing) {
  const headerFile = path.join(root, 'out/_headers');
  let headers = await fs.readFile(headerFile, 'utf8');
  const blocked = '  X-Robots-Tag: noindex, nofollow\n';
  if (!headers.includes(blocked)) throw new Error('Expected the default preview indexing header before preparing public routes');
  // A global noindex would override page-level permission. Use exact route rules
  // so approved informational pages and excluded pages have consistent headers.
  headers = headers.replace(blocked, '');
  for (const file of (await fs.readdir(path.join(root, 'out'), { recursive: true })).filter(file => file.endsWith('.html')).sort()) {
    const route = file === 'index.html' ? '/' : '/' + file.slice(0, -5).split(path.sep).join('/');
    const allowed = indexingMetadata(route, siteUrl, process.env.SITE_INDEXING).robots.index;
    headers += `\n${route}\n  X-Robots-Tag: ${allowed ? 'index, follow' : 'noindex, nofollow'}\n`;
  }
  headers += '\n/sources/*\n  X-Robots-Tag: noindex, nofollow\n\n/brand/*\n  X-Robots-Tag: noindex, nofollow\n\n/*.txt\n  X-Robots-Tag: noindex, nofollow\n';
  await fs.writeFile(headerFile, headers);
}
console.log('Static assets ready in out/. The legacy .next build was not changed.');

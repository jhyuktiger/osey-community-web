import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { prepareDeployment } from './package-deployment.ts';
import { prepareLocalizedSource, foreignLocales } from './localize-source.mjs';
import { isPublicIndexingEnabled } from '../src/lib/indexing-policy.ts';
import { createStaticHeaders } from './static-headers.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
// The fallback public origin is for share-image URLs only. It must not opt an
// incompletely configured preview into public indexing.
const publicIndexing = isPublicIndexingEnabled(process.env.SITE_URL, process.env.SITE_INDEXING);
await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[path.join(root,'scripts/verify-locales.mjs')],{cwd:root,env:process.env,stdio:'inherit'});
  child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(new Error(`Translation coverage failed: ${code}`)));
});
// Ship reviewed, committed image bytes. Encoding again on another build platform
// can change a resized image and silently replace its provenance before checks.
await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [path.join(root, 'scripts/verify-approved-portrait.mjs'), '--assets-only'], { cwd: root, stdio: 'inherit' });
  child.once('error', reject);
  child.once('exit', code => code === 0 ? resolve() : reject(new Error(`Approved image verification exited with ${code}`)));
});

// Next16.4 always uses .next internally for export. Build a checked source copy
// so creating the static site cannot replace the still-running legacy build.
const { directory } = await prepareDeployment(root, path.join(root, 'deploy-artifacts'));
await prepareLocalizedSource(directory, process.env.SITE_LOCALES ? process.env.SITE_LOCALES.split(',').filter(locale => foreignLocales.includes(locale)) : foreignLocales);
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
  const headers = createStaticHeaders(await fs.readFile(headerFile, 'utf8'), await fs.readdir(path.join(root, 'out'), { recursive: true }), siteUrl, process.env.SITE_INDEXING);
  await fs.writeFile(headerFile, headers);
}
console.log('Static assets ready in out/. The legacy .next build was not changed.');

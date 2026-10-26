import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { prepareDeployment } from './package-deployment.ts';
import { prepareLocalizedSource, foreignLocales } from './localize-source.mjs';
import { stripLocale } from '../src/i18n/locales.ts';
import { indexingMetadata, isPublicIndexingEnabled } from '../src/lib/indexing-policy.ts';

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
  let headers = await fs.readFile(headerFile, 'utf8');
  const blocked = '  X-Robots-Tag: noindex, nofollow\n';
  if (!headers.includes(blocked)) throw new Error('Expected the default preview indexing header before preparing public routes');
  // A global noindex would override page-level permission. Use exact route rules
  // so approved informational pages and excluded pages have consistent headers.
  headers = headers.replace(blocked, '');
  const rules = new Map();
  for (const file of (await fs.readdir(path.join(root, 'out'), { recursive: true })).filter(file => file.endsWith('.html')).sort()) {
    const route = file === 'index.html' ? '/' : '/' + file.slice(0, -5).split(path.sep).join('/');
    const allowed = indexingMetadata(stripLocale(route), siteUrl, process.env.SITE_INDEXING).robots.index;
    // Collapse the identical localized route rules using Cloudflare's single-segment
    // placeholder, while keeping locale roots explicit. This stays below100 rules.
    const rule = route.replace(/^\/(?:en|zh-CN|ja|es|id|vi)(?=\/)/, '/:language');
    if (rules.has(rule) && rules.get(rule) !== allowed) throw new Error(`Conflicting locale headers: ${rule}`);
    rules.set(rule, allowed);
  }
  for (const [route, allowed] of rules) headers += `\n${route}\n  X-Robots-Tag: ${allowed ? 'index, follow' : 'noindex, nofollow'}\n`;
  headers += '\n/sources/*\n  X-Robots-Tag: noindex, nofollow\n\n/brand/*\n  X-Robots-Tag: noindex, nofollow\n\n/*.txt\n  X-Robots-Tag: noindex, nofollow\n';
  if (headers.split('\n').filter(line => line && !line.startsWith(' ')).length > 100) throw new Error('Cloudflare header rule limit exceeded');
  await fs.writeFile(headerFile, headers);
}
console.log('Static assets ready in out/. The legacy .next build was not changed.');

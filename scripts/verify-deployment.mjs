import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { LOCALES, localePath } from '../src/i18n/locales.ts';
import { indexablePaths, PRIMARY_SITE_URL } from '../src/lib/indexing-policy.ts';
import { deploymentAssetBytes } from './minify-sea-export.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const staticSite = process.env.TEST_STATIC_EXPORT === '1';
const approvedIndexPaths = indexablePaths(PRIMARY_SITE_URL, process.env.TEST_SITE_INDEXING || 'disabled');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/deployment');
const results = [];
async function request(route) {
  return fetch(new URL(route, base), { signal: AbortSignal.timeout(15000), redirect: 'manual' });
}
function securityHeaders(response) {
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(response.headers.get('permissions-policy'), 'camera=(), microphone=(), geolocation=(), payment=()');
  assert.equal(response.headers.get('x-powered-by'), null);
}
async function check(name, run) {
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}

await check('primary routes serve HTML with the selected indexing policy and security headers', async () => {
  for (const route of ['/', '/about', '/start', '/academy', '/academy/01', '/academy/08', '/nodes', '/staking', '/guides', '/guides/node-basics', '/support', '/dashboard', '/search?q=node']) {
    const response = await request(route);
    assert.equal(response.status, 200, route);
    assert.match(response.headers.get('content-type'), /text\/html/);
    securityHeaders(response);
    const html = await response.text();
    const indexed = approvedIndexPaths.includes(new URL(route, base).pathname);
    const expectedRobots = indexed ? 'index, follow' : 'noindex, nofollow';
    assert.ok(html.includes(`<meta name="robots" content="${expectedRobots}"`), route);
    if (staticSite) assert.equal(response.headers.get('x-robots-tag'), indexed ? null : expectedRobots, route);
    assert.match(html, /<h1(?:\s|>)/);
  }
});
await check(staticSite ? 'static search shell retains useful links and an honest JavaScript-free fallback' : 'server search renders query-specific results without JavaScript', async () => {
  const found = await request('/search?q=node');
  const foundHtml = await found.text();
  assert.match(foundHtml, /class="search-page-result /);
  if (staticSite) {
    assert.match(foundHtml, /<noscript>/);
    assert.match(foundHtml, /JavaScript/);
    assert.doesNotMatch(foundHtml, /\/_next\/image\?/);
    const empty = await request('/search');
    assert.equal(empty.status, 200);
    assert.equal(await empty.text(), foundHtml, 'Static hosting must not pretend to server-filter query input');
    return;
  }
  assert.match(foundHtml, /href="\/guides\/node-basics"/);
  const missing = await request('/search?q=odyssey_no_matching_result_73');
  assert.equal(missing.status, 200);
  const missingHtml = await missing.text();
  assert.match(missingHtml, /일치하는 내용을 찾지 못했어요/);
  assert.doesNotMatch(missingHtml, /class="search-page-result /);
});
await check('approved public assets preserve their reviewed source or static export bytes and headers', async () => {
  for (const file of await fs.readdir('public', { recursive: true })) {
    const original = path.join('public', file);
    if (!(await fs.stat(original)).isFile()) continue;
    // Hosting control files configure responses and are never public assets.
    if (file === '_headers' || file === '_redirects') continue;
    const response = await request('/' + file.split(path.sep).map(encodeURIComponent).join('/'));
    assert.equal(response.status, 200, file);
    securityHeaders(response);
    const actual = createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex');
    const expectedBytes = await deploymentAssetBytes(file.split(path.sep).join('/'), await fs.readFile(original), staticSite);
    const expected = createHash('sha256').update(expectedBytes).digest('hex');
    assert.equal(actual, expected, file);
  }
});
await check(staticSite ? 'prebuilt OSEY image is smaller and needs no image server' : 'OSEY image optimization returns a smaller real image', async () => {
  const response = await request(staticSite ? '/brand/static/osey-academy-guide-seal-v2-640.webp' : '/_next/image?url=%2Fbrand%2Fosey-academy-guide-seal-v2.webp&w=640&q=75');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^image\//);
  const image = Buffer.from(await response.arrayBuffer());
  assert.ok(image.length > 1000 && image.length < (await fs.stat('public/brand/osey-academy-guide-seal-v2.webp')).size);
  if (staticSite) assert.equal((await request('/_next/image?url=%2Fbrand%2Fosey-academy-guide-seal-v2.webp&w=640&q=75')).status, 404);
});
if (staticSite) await check('static flight payloads retain text MIME, clean routes and real missing-file responses', async () => {
  for (const route of ['/academy/01.txt', '/academy/01/__next._tree.txt', '/guides/node-basics.txt']) {
    const response = await request(route);
    assert.equal(response.status, 200, route);
    assert.match(response.headers.get('content-type'), /^text\/plain/, route);
    assert.doesNotMatch((await response.text()).slice(0, 100), /<!DOCTYPE|<html/i);
  }
  for (const route of ['/academy/99.txt', '/_headers', '/nonexistent.js']) assert.equal((await request(route)).status, 404, route);
  const slash = await request('/academy/');
  assert.equal(slash.status, 307);
  assert.equal(new URL(slash.headers.get('location'), base).pathname, '/academy');
});
await check('unknown detail pages and private project paths return 404', async () => {
  for (const route of ['/academy/99', '/guides/unknown', '/.env.local', '/AGENTS.md', '/package.json', '/DEPLOYMENT_MANIFEST.json', '/backups/2026-10-11/SHA256SUMS']) {
    assert.equal((await request(route)).status, 404, route);
  }
});
await check('robots and sitemap match the approved public scope or the private preview mode', async () => {
  const response = await request('/robots.txt');
  assert.equal(response.status, 200);
  const robots = await response.text();
  if (approvedIndexPaths.length) {
    assert.match(robots, /User-Agent: \*\s+Allow: \/\s/i);
    assert.ok(robots.includes(`Sitemap: ${PRIMARY_SITE_URL}/sitemap.xml`));
  } else assert.match(robots, /User-Agent: \*\s+Disallow: \//i);
  const sitemap = await request('/sitemap.xml');
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.headers.get('content-type'), /xml/);
  const locations = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.deepEqual(locations, approvedIndexPaths.flatMap(route => LOCALES.map(locale => `${PRIMARY_SITE_URL}${localePath(route, locale)}`)));
  for (const route of approvedIndexPaths) {
    const page = await request(route);
    const html = await page.text();
    assert.ok(html.includes('<meta name="robots" content="index, follow"'), route);
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    assert.ok(canonical, route);
    assert.equal(new URL(canonical).href, new URL(route, PRIMARY_SITE_URL).href, route);
    if (staticSite) assert.equal(page.headers.get('x-robots-tag'), null, route);
  }
});
await fs.mkdir(output, { recursive: true });
await fs.writeFile(path.join(output, 'deployment-results.json'), JSON.stringify({ base, staticSite, checkedAt: new Date().toISOString(), results }, null, 2));

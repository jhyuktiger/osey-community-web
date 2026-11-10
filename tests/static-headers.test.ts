import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createStaticHeaders } from '../scripts/static-headers.mjs';
import * as headerModel from '../scripts/static-headers.mjs';

const base = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
// The release export contains these 49 routes in all seven languages, plus two
// global error documents. The former per-route strategy required 112 rules.
const routes = [
  '/', '/about', '/academy', '/academy/01', '/academy/02', '/academy/03', '/academy/04', '/academy/05', '/academy/06', '/academy/07', '/academy/08',
  '/academy/bitcoin', '/academy/bitcoin/blocks-miners-and-nodes', '/academy/bitcoin/lightning-payments', '/academy/bitcoin/money-and-trust',
  '/academy/bitcoin/reading-and-verifying', '/academy/bitcoin/resources', '/academy/bitcoin/risks-and-scams',
  '/academy/bitcoin/transactions-and-fees', '/academy/bitcoin/wallets-and-keys', '/academy/bitcoin/what-is-bitcoin',
  '/analytics', '/dashboard', '/guides', '/guides/botchain-carypact', '/guides/computing-power', '/guides/issuance-supply',
  '/guides/market-connection', '/guides/node-basics', '/guides/node-conditions', '/guides/node-purchase', '/guides/oneai-overview',
  '/guides/project-overview', '/guides/reading-sources', '/guides/return-pool', '/guides/reward-weights', '/guides/rewards-and-withdrawals',
  '/guides/signup-guide', '/guides/staking-howto', '/guides/staking-terms', '/guides/update-check', '/guides/vip-rewards', '/guides/wallet-check',
  '/nodes', '/search', '/share/osey', '/staking', '/start', '/support',
];
const prefixes = ['', '/en', '/zh-CN', '/ja', '/es', '/id', '/vi'];
const htmlFiles = ['404.html', '_not-found.html', ...prefixes.flatMap(prefix => routes.map(route => {
  const localized = `${prefix}${route === '/' && prefix ? '' : route}`;
  return localized === '/' ? 'index.html' : localized.slice(1) + '.html';
}))];
const approved = new Set([
  '/', '/about', '/start', '/guides', '/guides/project-overview', '/guides/botchain-carypact', '/guides/wallet-check',
  '/guides/reading-sources', '/academy', '/academy/01', '/academy/bitcoin', '/academy/bitcoin/resources',
  '/academy/bitcoin/money-and-trust', '/academy/bitcoin/what-is-bitcoin', '/academy/bitcoin/blocks-miners-and-nodes',
  '/academy/bitcoin/wallets-and-keys', '/academy/bitcoin/transactions-and-fees', '/academy/bitcoin/lightning-payments',
  '/academy/bitcoin/risks-and-scams', '/academy/bitcoin/reading-and-verifying',
]);

function value(headers: string, route: string, name = 'X-Robots-Tag') {
  assert.equal(typeof headerModel.staticHeaderValue, 'function', 'verification must resolve every matching Cloudflare rule');
  return headerModel.staticHeaderValue(headers, route, name);
}

test('the seven-language Bitcoin release fits Cloudflare headers without widening indexing permission', () => {
  assert.equal(htmlFiles.length, 345);
  let headers = '';
  assert.doesNotThrow(() => { headers = createStaticHeaders(base, htmlFiles, 'https://osey.app', 'public-guides'); });
  assert.ok(headers.split('\n').filter(line => line && !line.startsWith(' ')).length <= 100);
  assert.doesNotMatch(headers, /X-Robots-Tag: index, follow/, 'approved HTML already supplies exact metadata; broad positive response rules are unnecessary');
});

test('preview and nonproduction configurations retain the original global noindex and every existing header', () => {
  for (const [siteUrl, mode] of [
    ['https://osey.app', 'disabled'], ['https://preview.example', 'public-guides'], [undefined, undefined],
  ]) assert.equal(createStaticHeaders(base, htmlFiles, siteUrl, mode), base);
});

test('omitted header configuration cannot inherit public indexing from the release environment', () => {
  const previousUrl = process.env.SITE_URL;
  const previousMode = process.env.SITE_INDEXING;
  try {
    process.env.SITE_URL = 'https://osey.app';
    process.env.SITE_INDEXING = 'public-guides';
    assert.equal(createStaticHeaders(base, htmlFiles), base);
    assert.equal(createStaticHeaders(base, htmlFiles, undefined, undefined), base);
    assert.equal(createStaticHeaders(base, htmlFiles, 'https://osey.app'), base);
    assert.equal(createStaticHeaders(base, htmlFiles, undefined, 'public-guides'), base);
    assert.equal(value(createStaticHeaders(base, htmlFiles, 'https://osey.app', 'public-guides'), '/academy/bitcoin'), null);
  } finally {
    if (previousUrl === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = previousUrl;
    if (previousMode === undefined) delete process.env.SITE_INDEXING;
    else process.env.SITE_INDEXING = previousMode;
  }
});

test('every exported page preserves its exact indexing decision and all existing security/cache/MIME headers', () => {
  const headers = createStaticHeaders(base, htmlFiles, 'https://osey.app', 'public-guides');
  for (const prefix of prefixes) for (const route of routes) {
    const localized = `${prefix}${route === '/' && prefix ? '' : route}`;
    assert.equal(value(headers, localized), approved.has(route) ? null : 'noindex, nofollow', localized);
    assert.equal(value(headers, localized, 'X-Frame-Options'), 'DENY', localized);
    assert.equal(value(headers, localized, 'X-Content-Type-Options'), 'nosniff', localized);
    assert.equal(value(headers, localized, 'Referrer-Policy'), 'strict-origin-when-cross-origin', localized);
    assert.equal(value(headers, localized, 'Permissions-Policy'), 'camera=(), microphone=(), geolocation=(), payment=()', localized);
  }
  for (const route of ['/404', '/_not-found', '/sources/source.pdf', '/brand/image.webp', '/academy/01.txt', '/vi/academy/bitcoin/what-is-bitcoin.txt']) {
    assert.equal(value(headers, route), 'noindex, nofollow', route);
  }
  assert.equal(value(headers, '/_next/static/chunk.js', 'Cache-Control'), 'public, max-age=31536000, immutable');
  assert.equal(value(headers, '/favicon.ico', 'Content-Type'), 'image/x-icon');
  assert.equal(value(headers, '/sitemap.xml', 'Content-Type'), 'application/xml');
  assert.equal(value(createStaticHeaders(base, htmlFiles, 'https://preview.example', 'public-guides'), '/en/academy/bitcoin'), 'noindex, nofollow');
});

test('new excluded Bitcoin descendants remain noindex rather than inheriting a course-wide index wildcard', () => {
  const additions = prefixes.map(prefix => `${prefix.slice(1)}${prefix ? '/' : ''}academy/bitcoin/not-yet-published.html`);
  const headers = createStaticHeaders(base, [...htmlFiles, ...additions], 'https://osey.app', 'public-guides');
  for (const prefix of prefixes) assert.equal(value(headers, `${prefix}/academy/bitcoin/not-yet-published`), 'noindex, nofollow');
  assert.equal(value(headers, '/academy/bitcoin/what-is-bitcoin'), null);
  assert.equal(value(headers, '/en/academy/bitcoin/what-is-bitcoin'), null);
});

test('header verification joins all matching rules and keeps placeholders within a single complete segment', () => {
  const headers = '/*\n  X-Test: global\n\n/:language/academy/:id\n  X-Test: detail\n\n/sources/*\n  X-Robots-Tag: noindex, nofollow\n';
  assert.equal(value(headers, '/en/academy/01', 'x-test'), 'global, detail');
  assert.equal(value(headers, '/en/academy/bitcoin/what-is-bitcoin', 'x-test'), 'global');
  assert.equal(value(headers, '/en/academy/01-extra/path', 'x-test'), 'global');
  assert.equal(value(headers, '/sources/nested/source.pdf'), 'noindex, nofollow');
  assert.equal(value(headers, '/not-sources/file.pdf'), null);
});

test('standalone directory documents keep their canonical noindex header without changing frame or page permissions', () => {
  const headers = createStaticHeaders(base, [...htmlFiles, 'game/index.html', 'game/player.html'], 'https://osey.app', 'public-guides');
  for (const route of ['/game', '/game/index', '/game/player']) {
    assert.equal(value(headers, route), 'noindex, nofollow', route);
    assert.equal(value(headers, route, 'X-Frame-Options'), 'DENY', route);
  }
  assert.equal(value(headers, '/academy'), null, 'the existing Academy indexing decision stays independent');
  assert.ok(headers.split('\n').filter(line => line && !line.startsWith(' ')).length <= 100);
});

test('public documents retain immediate revalidation and disallow edge HTML transformation in every language', () => {
  const files = [...htmlFiles, 'game/index.html', 'game/player.html', 'new-section/nested/article.html'];
  const headers = createStaticHeaders(base, files, 'https://osey.app', 'public-guides');
  const expected = 'public, max-age=0, must-revalidate, no-transform';
  for (const file of files) {
    const route = file === 'index.html' ? '/' : '/' + file.slice(0, -5);
    assert.equal(value(headers, route, 'Cache-Control'), expected, route);
    assert.equal(value(headers, '/' + file, 'Cache-Control'), expected, `raw HTML: ${file}`);
  }
  assert.equal(value(headers, '/game', 'Cache-Control'), expected);
  assert.equal(value(headers, '/missing/deep/not-a-page', 'Cache-Control'), expected, 'unknown HTML 404 responses need the same protection');
  assert.ok(headerModel.parseStaticHeaderRules(headers).length <= 100);
});

test('public static assets retain default freshness while immutable chunks retain their sole long cache value', () => {
  const headers = createStaticHeaders(base, [...htmlFiles, 'game/index.html', 'game/player.html'], 'https://osey.app', 'public-guides');
  assert.equal(value(headers, '/_next/static/chunks/app.js', 'Cache-Control'), 'public, max-age=31536000, immutable');
  for (const route of ['/media/tutorial.mp4', '/brand/static/portrait.webp', '/brand/motion.mp4', '/sources/notice.pdf', '/game/audio/bgm_seoul.mp3']) {
    assert.equal(value(headers, route, 'Cache-Control'), 'public, max-age=0, must-revalidate, no-transform', route);
  }
});

test('header removal clears prior matching values before the current rule adds its replacement', () => {
  const headers = '/*\n  Cache-Control: public, max-age=0\n\n/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n  ! Cache-Control\n';
  assert.equal(value(headers, '/_next/static/chunk.js', 'Cache-Control'), 'public, max-age=31536000, immutable');
  assert.equal(value(headers, '/unknown/deep', 'Cache-Control'), 'public, max-age=0');
});

test('a header-only removal is case insensitive and leaves unrelated values intact', () => {
  const headers = '/*\n  X-Test: global\n  X-Keep: retained\n\n/remove\n  ! x-test\n';
  assert.equal(value(headers, '/remove', 'X-Test'), null);
  assert.equal(value(headers, '/remove', 'X-Keep'), 'retained');
  assert.equal(value(headers, '/other', 'X-Test'), 'global');
});

test('content-addressed game media reuse cached bytes without changing document freshness or transformation policy', () => {
  const headers = createStaticHeaders(base, [...htmlFiles, 'game/index.html', 'game/player.html'], 'https://osey.app', 'public-guides');
  const media = `/game/media/${'a'.repeat(64)}.webp`;
  assert.equal(value(headers, media, 'Cache-Control'), 'public, max-age=31536000, immutable, no-transform');
  assert.equal(value(headers, media), 'noindex, nofollow');
  for (const route of ['/game', '/game/player', '/game/runtime.js', '/brand/osey-home-academy-v3-loop.mp4']) {
    assert.equal(value(headers, route, 'Cache-Control'), 'public, max-age=0, must-revalidate, no-transform', route);
  }
  assert.equal(value(headers, '/_next/static/chunk.js', 'Cache-Control'), 'public, max-age=31536000, immutable');
});

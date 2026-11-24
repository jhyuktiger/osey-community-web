import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { stripLocale } from '../src/i18n/locales.ts';
import { indexablePaths, PRIMARY_SITE_URL } from '../src/lib/indexing-policy.ts';
import { LOCALES, languageAlternates } from '../src/i18n/locales.ts';
import { checkPresenceConfig } from './check-presence-config.mjs';
import { parseStaticHeaderRules, staticHeaderValue } from './static-headers.mjs';
import { verifyGameMedia } from './verify-game-media.mjs';
import { verifySeaExport } from './minify-sea-export.mjs';

const output = path.resolve('out');
const files = [];
const unpublishedSourcePaths = [
  'sources/account-guide.pdf',
  'sources/odyssey-headquarters-qa-2026-10.pdf',
  'sources/odyssey-v5.pdf',
  'previews/account-guide-cover.webp',
  'previews/account-guide-summary.webp',
  'previews/headquarters-qa-summary.webp',
  'previews/odyssey-headquarters-qa-2026-10-cover.webp',
  'previews/odyssey-v5-cover.webp',
  'previews/odyssey-v5-summary.webp',
];
async function inspect(directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    assert.ok(!entry.isSymbolicLink(), `No export symlink: ${file}`);
    if (entry.isDirectory()) await inspect(file);
    else {
      assert.ok(entry.isFile());
      const relative = path.relative(output, file).split(path.sep).join('/');
      assert.ok(!/(^|\/)(?:\.env[^/]*|\.git|node_modules|src|backups|private-reports|AGENTS\.md|package(?:-lock)?\.json|DEPLOYMENT_MANIFEST\.json|_worker\.js)(?:\/|$)/i.test(relative), `Private or executable server file: ${relative}`);
      assert.ok(!unpublishedSourcePaths.includes(relative), `Unpublished source in static export: ${relative}`);
      assert.ok(!/\.(?:pem|key|map)$/i.test(relative), `No credentials/source maps: ${relative}`);
      const size = (await fs.stat(file)).size;
      assert.ok(size <= 25 * 1024 * 1024, `Static asset exceeds free limit: ${relative}`);
      files.push({ file: relative, bytes: size });
    }
  }
}
await inspect(output);
await verifySeaExport(output);
assert.ok(files.length > 40 && files.length <= 20000);
for (const file of ['index.html', '404.html', 'search.html', 'academy.html', 'academy/01.html', 'academy/08.html', 'guides/node-basics.html', 'robots.txt', 'sitemap.xml', '_headers', 'academy/01.txt', 'academy/01/__next._tree.txt']) assert.ok(files.some(entry => entry.file === file), `Missing static route/payload: ${file}`);
// A loader rule that silently stops matching would otherwise ship the original
// unload race again. Confirm that the browser bundle contains the owned bridge.
const prefetchBridgeMarker = 'OSEY router prefetch cancelled on document departure';
let hasPrefetchBridge = false;
for (const { file } of files.filter(entry => entry.file.startsWith('_next/static/chunks/') && entry.file.endsWith('.js'))) {
  if ((await fs.readFile(path.join(output, file), 'utf8')).includes(prefetchBridgeMarker)) { hasPrefetchBridge = true; break; }
}
assert.ok(hasPrefetchBridge, 'The version-pinned Next prefetch lifecycle bridge must be emitted in browser chunks');
const config = JSON.parse(await fs.readFile('wrangler.jsonc', 'utf8'));
checkPresenceConfig(config);
assert.equal(config.assets.html_handling, 'drop-trailing-slash');
assert.equal(config.assets.not_found_handling, '404-page');
// The standalone game is a static, first-party package. Verify its exact
// reviewed bytes, including audio, without publishing source provenance.
const gameManifest = JSON.parse(await fs.readFile('assets/games/osey-voyage.json', 'utf8'));
assert.equal(gameManifest.entry, '/game');
assert.equal(gameManifest.source.audio.length, 22);
assert.equal(gameManifest.distributed.files.length, gameManifest.distributed.fileCount);
const gamePaths = gameManifest.distributed.files.map(asset => {
  assert.ok(asset.path.startsWith('public/game/'), `Scoped game asset: ${asset.path}`);
  return asset.path.slice('public/'.length);
});
assert.deepEqual(files.filter(entry => entry.file.startsWith('game/')).map(entry => entry.file).sort(), [...gamePaths].sort(), 'Only the reviewed game package is exported');
for (const asset of gameManifest.distributed.files) {
  const exported = await fs.readFile(path.join(output, asset.path.slice('public/'.length)));
  assert.equal(exported.length, asset.bytes, `Game export size: ${asset.path}`);
  assert.equal(createHash('sha256').update(exported).digest('hex'), asset.sha256, `Game export bytes: ${asset.path}`);
  assert.deepEqual(exported, await fs.readFile(asset.path), `Reviewed public game bytes: ${asset.path}`);
}
for (const audio of gameManifest.source.audio) {
  const exported = await fs.readFile(path.join(output, 'game', audio.path));
  assert.equal(createHash('sha256').update(exported).digest('hex'), audio.sha256, `Original game audio retained: ${audio.path}`);
}
assert.ok(!files.some(entry => entry.file.includes('osey-voyage.json')), 'Game provenance remains private');
await verifyGameMedia({ directory: path.join(output, 'game') });
const homeProvenance = JSON.parse(await fs.readFile('assets/brand/osey-home-academy-v3-provenance.json', 'utf8'));
for (const asset of [...homeProvenance.outputs, homeProvenance.motion.output]) {
  assert.ok(asset.file.startsWith('public/brand/'), `Public home media path: ${asset.file}`);
  const exported = path.join(output, asset.file.slice('public/'.length));
  const bytes = await fs.readFile(exported);
  assert.equal(bytes.length, asset.bytes, `Home media export size: ${asset.file}`);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, `Home media export matches approved provenance: ${asset.file}`);
  assert.deepEqual(bytes, await fs.readFile(asset.file), `Home media export retains public bytes: ${asset.file}`);
}
for (const file of ['brand/osey-white-shirt-front.webp', 'brand/osey-white-shirt-open.webp', 'brand/osey-academy-ivory-v2.jpg', 'brand/osey-academy-guide-gesture-v1.webp', 'brand/static/osey-academy-guide-gesture-v1-640.webp', 'brand/static/osey-academy-guide-gesture-v1-1086.webp', 'brand/osey-academy-guide-seal-v2.webp', 'brand/static/osey-academy-guide-seal-v2-640.webp', 'brand/static/osey-academy-guide-seal-v2-1086.webp', 'brand/osey-academy-bitcoin-v1.webp', 'brand/static/osey-academy-bitcoin-v1-640.webp', 'brand/static/osey-academy-bitcoin-v1-1086.webp', 'brand/osey-academy-bitcoin-v2.webp', 'brand/static/osey-academy-bitcoin-v2-640.webp', 'brand/static/osey-academy-bitcoin-v2-1086.webp']) {
  const hash = data => createHash('sha256').update(data).digest('hex');
  assert.equal(hash(await fs.readFile(path.join(output, file))), hash(await fs.readFile(path.join('public', file))), `Approved original bytes: ${file}`);
}
assert.ok(!files.some(entry => /osey-white-shirt-open-source|osey-academy-guide-(?:gesture-v1|seal-v2)-(?:reference|generated|prompt)|osey-academy-bitcoin-v[12]-(?:generated|prompt)|osey-home-academy-v3-(?:generated|prompt|motion-original|motion-prompt|loop\.gif|loop-(?:contact-sheet|first|last))|provenance/.test(entry.file)), 'Private portrait sources, prompts, motion original and GIF excluded');
const helpVideoSources = JSON.parse(await fs.readFile('assets/video/site-help-videos.json', 'utf8'));
for (const video of helpVideoSources.videos) {
  for (const [asset, expected] of [[video.publicFile, video.sha256], [video.poster, video.posterSha256]]) {
    const relative = asset.replace(/^\//, '');
    assert.ok(files.some(entry => entry.file === relative), `Missing help video asset: ${relative}`);
    for (const directory of ['public', output]) assert.equal(createHash('sha256').update(await fs.readFile(path.join(directory, relative))).digest('hex'), expected, `Unmodified approved help media: ${directory}/${relative}`);
  }
}
const html = await fs.readFile(path.join(output, 'index.html'), 'utf8');
assert.doesNotMatch(html, /\/_next\/image\?/);
assert.match(html, /brand\/static\/osey-home-academy-v3-/);
const academyHtml = await fs.readFile(path.join(output, 'academy.html'), 'utf8');
for (const page of [html, academyHtml]) {
  assert.equal((page.match(/alt="한 손을 펼쳐 학습을 안내하는 오세이"/g) || []).length, 1, 'One active gesture image per page');
  assert.doesNotMatch(page, /\/_next\/image\?/);
}
assert.match(academyHtml, /brand\/static\/osey-academy-guide-seal-v2-/);
for (const locale of LOCALES) {
  const prefix = locale === 'ko' ? '' : `${locale}/`;
  const home = await fs.readFile(path.join(output, locale === 'ko' ? 'index.html' : `${locale}.html`), 'utf8');
  const academy = await fs.readFile(path.join(output, `${prefix}academy.html`), 'utf8');
  const bitcoin = await fs.readFile(path.join(output, `${prefix}academy/bitcoin.html`), 'utf8');
  assert.equal((home.match(/<img\b[^>]*osey-home-academy-v3[^>]*>/g) || []).length, 1, `${locale}: one approved home image`);
  assert.doesNotMatch(home, /<img\b[^>]*osey-academy-guide-seal-v2/);
  assert.doesNotMatch(home, /<(?:video|source)\b[^>]*src="[^"]*osey-home-academy-v3-loop\.mp4/, `${locale}: no motion request in server HTML`);
  assert.match(academy, /<img\b[^>]*osey-academy-guide-seal-v2/, `${locale}: Academy keeps its approved seal portrait`);
  assert.match(bitcoin, /<img\b[^>]*osey-academy-bitcoin-v2/, `${locale}: Bitcoin keeps its approved portrait`);
  for (const page of [academy, bitcoin]) assert.doesNotMatch(page, /osey-home-academy-v3/);
}
assert.match(html, /https:\/\/osey\.app\/brand\/osey-academy-ivory-v2\.jpg/);
const approved = indexablePaths(process.env.SITE_URL, process.env.SITE_INDEXING);
const sitemap = await fs.readFile(path.join(output, 'sitemap.xml'), 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
assert.equal(sitemapUrls.length, approved.length * LOCALES.length, 'Every approved path in every supported language, or no preview sitemap URLs');
const headerText = await fs.readFile(path.join(output, '_headers'), 'utf8');
assert.ok(parseStaticHeaderRules(headerText).length <= 100, 'Cloudflare accepts at most 100 header rules');
for (const media of gameManifest.extractedMedia.files) {
  const route = media.path.slice('public'.length);
  assert.equal(staticHeaderValue(headerText, route, 'Cache-Control'), 'public, max-age=31536000, immutable, no-transform', `Content-addressed media cache: ${route}`);
  assert.equal(staticHeaderValue(headerText, route, 'X-Robots-Tag'), 'noindex, nofollow', `Media remains excluded from indexing: ${route}`);
}
for (const entry of files.filter(entry => entry.file.endsWith('.html'))) {
  const route = entry.file === 'index.html' ? '/' : '/' + entry.file.slice(0, -5);
  const page = await fs.readFile(path.join(output, entry.file), 'utf8');
  for (const asset of unpublishedSourcePaths) {
    assert.ok(!page.includes(`/${asset}`), `Unpublished source referenced by ${route}: ${asset}`);
  }
  assert.equal(staticHeaderValue(headerText, route, 'Cache-Control'), 'public, max-age=0, must-revalidate, no-transform', `Document freshness and edge transformation policy: ${route}`);
  const expectedRobots = approved.includes(stripLocale(route)) ? 'index, follow' : 'noindex, nofollow';
  assert.ok(page.includes(`<meta name="robots" content="${expectedRobots}"`), `Indexing metadata: ${route}`);
  if (approved.includes(stripLocale(route))) {
    const canonical = page.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    assert.ok(canonical, `Canonical: ${route}`);
    assert.equal(new URL(canonical).href, new URL(route, PRIMARY_SITE_URL).href, `Canonical: ${route}`);
    assert.ok(sitemapUrls.some(url => new URL(url).href === new URL(canonical).href), `Sitemap includes approved canonical: ${route}`);
    const alternates = new Map([...page.matchAll(/<link rel="alternate" hrefLang="([^"]+)" href="([^"]+)"/g)].map(match => [match[1], match[2]]));
    for (const [locale, href] of Object.entries(languageAlternates(stripLocale(route)))) {
      assert.ok(alternates.has(locale), `Language alternate ${locale}: ${route}`);
      assert.equal(new URL(alternates.get(locale)).href, new URL(href).href, `Language alternate URL ${locale}: ${route}`);
    }
  }
  assert.equal(staticHeaderValue(headerText, route, 'X-Robots-Tag'), approved.includes(stripLocale(route)) ? null : 'noindex, nofollow', `Combined indexing headers: ${route}`);
}
for (const locale of LOCALES) for (const guide of ['project-overview', 'botchain-carypact']) {
  const prefix = locale === 'ko' ? '' : `/${locale}`;
  const guideHtml = await fs.readFile(path.join(output, `${prefix.slice(1)}${prefix ? '/' : ''}guides/${guide}.html`), 'utf8');
  assert.match(guideHtml, new RegExp(`href="${prefix}/academy/01#video-01"`), `${locale}: ${guide} connects directly to the public introduction video`);
}
await fs.mkdir('test-results/free-static', { recursive: true });
await fs.writeFile('test-results/free-static/export-manifest.json', JSON.stringify({ checkedAt: new Date().toISOString(), files: files.length, bytes: files.reduce((total, entry) => total + entry.bytes, 0), largest: files.toSorted((a, b) => b.bytes - a.bytes).slice(0, 5), staticAssetsOnly: true, optionalPresenceRuntime: true, entries: files }, null, 2) + '\n');
console.log(`PASS static export: ${files.length} public files, no server script in public assets, presence runtime isolated, limits/route payloads/original images verified.`);

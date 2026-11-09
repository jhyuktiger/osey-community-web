import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Read only: check exactly what a social crawler receives without running JS.
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/game-share');
const imagePath = '/game/osey-voyage-share-v1.jpg';
const imageUrl = 'https://osey.app' + imagePath;
const bots = ['kakaotalk-scrap/1.0', 'facebookexternalhit/1.1', 'Twitterbot/1.0', 'TelegramBot'];
const routes = ['/game', ...['ko', 'en', 'zh', 'ja', 'es', 'id', 'vi'].map(lang => '/game?lang=' + lang)];
const results = [];
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const sourceImage = await fs.readFile(new URL('../public' + imagePath, import.meta.url));
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  try { await run(); results.push({ name, pass: true }); }
  catch (error) { results.push({ name, pass: false, error: error.message }); }
}

for (const bot of bots) {
  const headers = { 'User-Agent': bot, DNT: '1', 'Sec-GPC': '1', 'Cache-Control': 'no-cache' };
  for (const route of routes) await check(bot + ' ' + route, async () => {
    const response = await fetch(new URL(route, base), { headers, signal: AbortSignal.timeout(20000) });
    assert.equal(response.status, 200);
    const html = await response.text();
    const head = html.match(/<head>([\s\S]*?)<\/head>/i)?.[1];
    assert.ok(head, 'Metadata must be present in the original HTML head');
    const meta = name => {
      const tags = [...head.matchAll(/<meta\b[^>]*>/gi)].map(match => match[0])
        .filter(tag => tag.includes(`property="${name}"`) || tag.includes(`name="${name}"`));
      assert.equal(tags.length, 1, name + ' must be unique');
      return tags[0].match(/content="([^"]*)"/)?.[1];
    };
    assert.equal(meta('og:title'), '출항! 오세이호');
    assert.equal(meta('og:type'), 'website');
    assert.equal(meta('og:url'), 'https://osey.app/game');
    assert.equal(meta('og:description'), meta('description'));
    assert.equal(meta('og:image'), imageUrl);
    assert.equal(meta('og:image:secure_url'), imageUrl);
    assert.equal(meta('og:image:width'), '1440');
    assert.equal(meta('og:image:height'), '806');
    assert.equal(meta('og:image:type'), 'image/jpeg');
    assert.ok(meta('og:image:alt'));
    assert.equal(meta('twitter:card'), 'summary_large_image');
    assert.equal(meta('twitter:image'), imageUrl);
    assert.equal(meta('robots'), 'noindex, nofollow');
    assert.match(head, /<link rel="canonical" href="https:\/\/osey\.app\/game">/);
  });
  await check(bot + ' public JPEG', async () => {
    const response = await fetch(new URL(imagePath, base), { headers, signal: AbortSignal.timeout(20000) });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^image\/jpeg/);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.equal(hash(bytes), hash(sourceImage), 'Public JPEG matches reviewed asset');
    const image = sharp(bytes);
    const metadata = await image.metadata();
    assert.equal(metadata.width, 1440);
    assert.equal(metadata.height, 806);
    assert.equal(metadata.format, 'jpeg');
    assert.ok(bytes.length < 5 * 1024 * 1024);
    await image.raw().toBuffer(); // Decode the image, not just its header.
  });
}
await check('social crawlers are allowed by robots.txt', async () => {
  const response = await fetch(new URL('/robots.txt', base), { headers: { DNT: '1', 'Sec-GPC': '1' }, signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200);
  const groups = (await response.text()).split(/\n\s*\n/);
  for (const bot of ['kakaotalk-scrap', 'facebookexternalhit', 'Twitterbot']) {
    assert.ok(groups.some(group => group.toLowerCase().includes('user-agent: ' + bot.toLowerCase()) && /^allow:\s*\/$/im.test(group) && !/^disallow:\s*\/$/im.test(group)));
  }
});

const failed = results.filter(result => !result.pass);
await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, at: new Date().toISOString(), imageSha256: hash(sourceImage), passed: results.length - failed.length, total: results.length, results, limits: ['HTTP crawler and JPEG decode verification; this does not invoke a messaging provider or invalidate its existing cached previews.'] }, null, 2));
console.log(JSON.stringify({ base, passed: results.length - failed.length, total: results.length, failures: failed }));
if (failed.length) process.exitCode = 1;

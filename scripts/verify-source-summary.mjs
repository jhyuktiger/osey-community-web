import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { sourcePublicationCopy } from '../src/i18n/source-publication.ts';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3001').replace(/\/$/u, '');
const origin = new URL(base).origin;
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Interactive checks are loopback-only');
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/discovery-ep01/source-summary');
const guides = JSON.parse(await fs.readFile(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const destinations = [
  { label: '공식 자료·링크 확인', href: '/support#resources-title' },
  { label: `가이드 ${guides.length}개`, href: '/guides' },
];
const privateAssets = [
  '/sources/account-guide.pdf',
  '/sources/odyssey-headquarters-qa-2026-10.pdf',
  '/sources/odyssey-v5.pdf',
  '/previews/account-guide-cover.webp',
  '/previews/account-guide-summary.webp',
  '/previews/headquarters-qa-summary.webp',
  '/previews/odyssey-headquarters-qa-2026-10-cover.webp',
  '/previews/odyssey-v5-cover.webp',
  '/previews/odyssey-v5-summary.webp',
];
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}

const browser = await launchBrowser();
async function withPage(viewport, theme, run) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' }, serviceWorkers: 'block' });
  await context.addInitScript(value => localStorage.setItem('odyssey-concept-theme', value), theme);
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin || url.pathname.startsWith('/api/') || request.method() !== 'GET') return route.abort();
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => errors.push(error.message));
  try {
    await assertDocumentResponse(await navigateDocument(page, `${base}/`, { waitUntil: 'load' }), '/');
    const summary = page.getByRole('group', { name: 'ODYSSEY 학습 자료 둘러보기', exact: true });
    await summary.scrollIntoViewIfNeeded();
    await run(page, summary);
    await waitForDocumentRequests(page);
  } finally { await context.close(); }
}

async function assertNoPrivateAssetLinks(page) {
  const references = await page.locator('[href], [src]').evaluateAll(nodes => nodes.flatMap(node => ['href', 'src'].map(attribute => node.getAttribute(attribute)).filter(Boolean)));
  for (const asset of privateAssets) {
    assert.ok(!references.some(reference => new URL(reference, page.url()).pathname === asset), `${asset} must not be referenced`);
  }
}

try {
  for (const theme of ['light', 'dark']) {
    for (const width of [320, 390, 1440]) {
      await check(`materials destinations and touch targets at ${width}px ${theme}`, async () => {
        await withPage({ width, height: 900 }, theme, async (page, summary) => {
          for (const { label, href } of destinations) {
            assert.equal(await summary.getByRole('link', { name: label, exact: true }).getAttribute('href'), href);
          }
          assert.equal(await summary.getByRole('link').count(), destinations.length);
          assert.equal(await page.locator('#home-learning a[href="/academy"]').count(), 1);
          assert.equal(await summary.locator('img').count(), 0);
          await assertNoPrivateAssetLinks(page);
          const geometry = await summary.evaluate(element => ({
            box: element.getBoundingClientRect().toJSON(),
            links: [...element.querySelectorAll('a')].map(item => item.getBoundingClientRect().toJSON()),
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
          }));
          assert.equal(geometry.overflow, false);
          assert.ok(geometry.box.x >= 0 && geometry.box.right <= width + 1);
          assert.ok(geometry.links.every(box => box.width >= 44 && box.height >= 44), 'Every summary destination keeps a touch target');
          await summary.screenshot({ path: path.join(output, `source-summary-${width}-${theme}.png`) });
        });
      });
    }
  }
  await check('official materials link focuses the public source section and private assets stay unavailable', async () => {
    await withPage({ width: 390, height: 844 }, 'light', async (page, summary) => {
      const sourceLink = summary.getByRole('link', { name: destinations[0].label, exact: true });
      await sourceLink.focus();
      await pressKey(page, 'Enter');
      await page.waitForURL(`${base}${destinations[0].href}`);
      await page.waitForFunction(() => document.activeElement?.id === 'resources-title');
      const resources = page.locator('.support-resources');
      assert.equal(await resources.locator('[data-private-pdf]').innerText(), sourcePublicationCopy('ko').pdfUnavailable);
      assert.equal(await resources.locator('a[href="https://www.odyssey.site/"]').isVisible(), true);
      await assertNoPrivateAssetLinks(page);
      for (const asset of privateAssets) {
        const response = await page.request.get(`${base}${asset}`);
        assert.ok([404, 410].includes(response.status()), `${asset}: ${response.status()}`);
        await response.dispose();
      }
    });
  });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, results, errors }, null, 2) + '\n');
}

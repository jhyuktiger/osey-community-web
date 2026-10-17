import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/action-clarity/participation');
const results = [], errors = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
const routes = [
  { path: '/nodes', guides: ['/guides/node-conditions', '/guides/vip-rewards'] },
  { path: '/staking', guides: ['/guides/rewards-and-withdrawals', '/guides/return-pool', '/guides/staking-terms'] },
];
try {
  for (const width of [1440, 390, 320]) for (const theme of ['light', 'dark']) {
    for (const route of routes) await check(`${width} ${theme} ${route.path}: usable official-resource action and return`, async () => {
      const height = width === 1440 ? 1000 : 844;
      const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
      await context.addInitScript(theme => localStorage.setItem('odyssey-concept-theme', theme), theme);
      const page = await context.newPage(); page.setDefaultTimeout(5000);
      page.on('pageerror', error => errors.push(error.message));
      try {
        await assertDocumentResponse(await navigateDocument(page, base + route.path, { waitUntil: 'networkidle' }), route.path);
        const ending = page.locator('.participation-next');
        await ending.scrollIntoViewIfNeeded();
        const action = ending.getByRole('link', { name: '공식 사이트·자료 확인', exact: true });
        assert.equal(await action.count(), 1, 'the ending must offer one actual official-resource link');
        assert.equal(await action.getAttribute('href'), '/support#official-links');
        assert.equal(await ending.locator('button:disabled').count(), 0, 'status must not appear as an unusable button');
        assert.deepEqual(await ending.locator('.participation-guide-links a').evaluateAll(items => items.map(item => item.getAttribute('href'))), route.guides);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
        const bounds = await action.boundingBox();
        assert.ok(bounds && bounds.height >= 44 && bounds.x >= 0 && bounds.x + bounds.width <= width + 1, 'action must retain a mobile touch target within the viewport');
        await action.focus();
        await pressKey(page, 'Tab'); await pressKey(page, 'Shift+Tab');
        assert.equal(await action.evaluate(element => document.activeElement === element), true, 'the action is part of keyboard navigation');
        await page.screenshot({ path: `${output}/${route.path.slice(1)}-${width}-${theme}.png` });
        await pressKey(page, 'Enter');
        await page.waitForURL(base + '/support#official-links');
        await page.waitForFunction(() => document.activeElement?.id === 'official-links');
        const officialBounds = await page.locator('#official-links').boundingBox();
        const headerBounds = await page.locator('.site-header').boundingBox();
        assert.ok(officialBounds && officialBounds.y >= (headerBounds?.height || 0) && officialBounds.y + officialBounds.height <= height, 'official destination must be visible below the header');
        const official = page.getByRole('link', { name: /ODYSSEY 공식 홈페이지/u });
        assert.equal(await official.getAttribute('href'), 'https://www.odyssey.site/');
        await page.goBack(); await page.waitForURL(base + route.path);
        assert.ok(await page.locator('.participation-next').getByRole('link', { name: '공식 사이트·자료 확인', exact: true }).isVisible());
      } finally { await context.close(); }
    });
  }
  await check('no browser runtime errors', async () => assert.deepEqual(errors, []));
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, results, errors }, null, 2));
  await browser.close();
}

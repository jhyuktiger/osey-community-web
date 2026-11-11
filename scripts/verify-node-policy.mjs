import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { launchBrowser, navigateDocument, assertDocumentResponse } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = process.env.TEST_REPORT_DIR || 'test-results/node-policy/local-chrome';
const source = '/sources/odyssey-node-benefits-postponement-notice.jpg';
const historicalSource = '/sources/odyssey-node-benefits-notice-2026-10-16.png';
const browser = await launchBrowser();
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });
try {
  for (const width of [1440, 390, 320]) for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
    await context.addInitScript(value => localStorage.setItem('odyssey-concept-theme', value), theme);
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    try {
      await assertDocumentResponse(await navigateDocument(page, `${base}/nodes`, { waitUntil: 'networkidle' }));
      assert.equal(await page.locator('#node-reference-details').evaluate(element => element.open), false, 'Supporting notices start folded after the comparison');
      await page.locator('#node-reference-summary').click();
      const policy = page.locator('#node-policy');
      assert.equal(await policy.count(), 1, 'node guidance retains the dated policy alongside the comparison sources');
      assert.match(await policy.innerText(), /2026\.11\.08/u);
      assert.match(await policy.innerText(), /2026\.11\.01.*연기/u);
      assert.match(await policy.innerText(), /신규.*가입/u);
      assert.match(await policy.innerText(), /기존 조정 공고.*기타.*혜택.*유지/u);
      assert.match(await policy.innerText(), /현금.*수익률/u);
      const disclosure = policy.locator('details');
      assert.equal(await disclosure.count(), 1);
      assert.equal(await disclosure.getAttribute('open'), null, 'detailed criteria must start collapsed');
      const rows = policy.locator('tbody tr');
      assert.equal(await rows.count(), 2);
      assert.deepEqual(await rows.locator('th[scope="row"]').allTextContents(), ['ODYSSEY 컴퓨팅 파워 인센티브', 'BOT 클라우드 컴퓨팅 파워 혜택']);
      for (const row of await rows.all()) {
        assert.ok(await row.isVisible(), 'Both changes are visible without opening context');
        assert.deepEqual(await row.locator('td').allTextContents(), ['25%', '20%']);
      }
      const summary = policy.locator('summary');
      assert.equal(await summary.innerText(), '적용 기준·공고 원문');
      assert.ok((await summary.boundingBox()).height >= 44);
      await summary.click();
      assert.notEqual(await disclosure.getAttribute('open'), null);
      assert.match(await disclosure.innerText(), /개인.*적용.*최신/su);
      const original = policy.locator('[data-policy-source]');
      assert.equal(await original.getAttribute('href'), source);
      assert.equal(await original.getAttribute('target'), '_blank');
      assert.match(await original.getAttribute('rel'), /noopener/u);
      assert.ok((await original.boundingBox()).height >= 44);
      assert.equal(await disclosure.locator(`a[href="${historicalSource}"]`).count(), 1);
      assert.equal(await disclosure.locator('time[datetime="2026-10-16"]').count(), 1);
      await policy.scrollIntoViewIfNeeded();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      assert.equal(await policy.evaluate(el => el.scrollWidth > el.clientWidth + 1), false);
      const accessibility = await new AxeBuilder({ page }).include('#node-policy').withRules(['color-contrast', 'link-name', 'heading-order']).analyze();
      assert.deepEqual(accessibility.violations, []);
      await policy.screenshot({ path: `${output}/policy-${width}-${theme}.png` });
      const full = page.getByRole('button', { name: '전체 8항목 보기', exact: true });
      if (await full.count()) await full.click();
      for (const label of ['Odyssey 컴퓨팅 파워 인센티브', 'BOT 클라우드 컴퓨팅 파워 혜택']) {
        const row = page.locator('.node-comparison-table tbody tr').filter({ has: page.getByRole('rowheader', { name: new RegExp(label) }) });
        assert.deepEqual(await row.locator('td').allTextContents(), ['25% → 20%', '25% → 20%']);
        assert.match(await row.locator('th').innerText(), /2026\.11\.08로 연기/u);
      }
      assert.ok(!(await page.locator('.site-footer').innerText()).includes('비공식 정보 공유'));
      results.push({ width, theme, status: 'PASS' });
      console.log(`PASS ${width}/${theme}: two dated rate changes, source, comparison, readable mobile layout`);
    } finally { await context.close(); }
  }
  const context = await browser.newContext({ viewport: { width: 390, height: 1000 } });
  try {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    for (const route of ['/', '/guides/node-basics', '/guides/node-conditions', '/guides/computing-power', '/guides/update-check', '/academy/05']) {
      await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }));
      assert.match(await page.locator('main').innerText(), route === '/' ? /11\.08로 연기/u : /2026[.년\s]+11/u, `${route} must explain the effective period`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${route} must fit the mobile viewport`);
      assert.ok(!(await page.locator('.site-footer').innerText()).includes('비공식 정보 공유'));
      if (route === '/') {
        const portrait = page.getByAltText('한 손을 펼쳐 학습을 안내하는 오세이', { exact: true });
        assert.equal(await portrait.count(), 1); await portrait.evaluate(img => img.decode());
        assert.ok(!(await page.locator('meta[name="description"]').getAttribute('content')).includes('비공식'));
        assert.ok(!(await page.locator('meta[property="og:description"]').getAttribute('content')).includes('비공식'));
        await page.screenshot({ path: `${output}/home-390.png`, fullPage: true });
      } else {
        assert.match(await page.locator('main').innerText(), /25%.*20%/su);
        const links = page.locator(`main a[href="${source}"]`);
        assert.ok(await links.count() > 0, `${route} must link the new source independently of V5`);
      }
    }
    await assertDocumentResponse(await navigateDocument(page, `${base}/support#faq-11`, { waitUntil: 'networkidle' }));
    assert.match(await page.locator('#faq-11').innerText(), /25%.*20%/su);
    assert.match(await page.locator('#faq-11').innerText(), /2026.*11.*8/u);
    const response = await context.request.get(base + source);
    assert.equal(response.status(), 200);
    assert.match(response.headers()['content-type'], /image\/jpeg/);
    results.push({ name: 'home, learning, guides, stable FAQ anchor, metadata and postponement source agree', status: 'PASS' });
    console.log('PASS home, learning, guides, stable FAQ anchor, metadata and postponement source agree');
  } finally { await context.close(); }
  const plain = await browser.newContext({ viewport: { width: 320, height: 1000 }, javaScriptEnabled: false });
  try {
    const page = await plain.newPage();
    await assertDocumentResponse(await navigateDocument(page, `${base}/nodes`, { waitUntil: 'networkidle' }));
    await page.locator('#node-reference-summary').click();
    const policy = page.locator('#node-policy');
    assert.equal(await policy.locator('details').getAttribute('open'), null);
    assert.match(await policy.innerText(), /2026\.11\.08/u);
    assert.match(await policy.innerText(), /2026\.11\.01.*연기/u);
    assert.match(await policy.innerText(), /신규.*가입/u);
    assert.match(await policy.innerText(), /기존 조정 공고.*기타.*혜택.*유지/u);
    assert.match(await policy.innerText(), /현금.*수익률/u);
    for (const item of await policy.locator('tbody tr').all()) assert.ok(await item.isVisible());
    await policy.locator('summary').click();
    assert.notEqual(await policy.locator('details').getAttribute('open'), null, 'native disclosure must open without JavaScript');
    assert.equal(await policy.locator('tbody tr').count(), 2);
    assert.deepEqual(await policy.locator('tbody td').allTextContents(), ['25%', '20%', '25%', '20%']);
    assert.equal(await policy.locator('[data-policy-source]').getAttribute('href'), source);
    assert.equal(await policy.locator(`details a[href="${historicalSource}"]`).count(), 1);
    assert.equal(await page.locator('.node-comparison-table tbody tr:visible').count(), 8);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    results.push({ name: 'dated policy and all comparison rows remain available without JavaScript', status: 'PASS' });
    console.log('PASS dated policy and all comparison rows remain available without JavaScript');
  } finally { await plain.close(); }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, results, errors }, null, 2));
}

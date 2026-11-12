import { selectTheme } from './native-theme-driver.mjs';
import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument, scrollHorizontally } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/refero-refinements');
const guides = JSON.parse(await fs.readFile('src/data/guides.json', 'utf8'));
const portraitPath = 'public/brand/osey-white-shirt-front.webp';
const portraitHash = '3345932b488326c7de1fff535da43aaeb9a20d2ece54bc4d077bb99afa41a0eb';
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
// This suite exercises the clipboard fallback; verify-native-share covers supported devices.
await context.addInitScript(() => {
  Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
  window.clipboardFixture = { mode: 'pending', writes: [] };
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
    writeText(value) {
      const fixture = window.clipboardFixture;
      fixture.writes.push(value);
      if (fixture.mode === 'success') return Promise.resolve();
      if (fixture.mode === 'error') return Promise.reject(new DOMException('denied', 'NotAllowedError'));
      return new Promise((resolve, reject) => { fixture.resolve = resolve; fixture.reject = reject; });
    },
  } });
});
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });
function watch(page) { page.on('pageerror', error => errors.push(error.message)); return page; }
const page = watch(await context.newPage());
page.setDefaultTimeout(5000);
async function check(name, run) { if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return; await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
async function goto(target, route) { const response = await navigateDocument(target, `${base}${route}`, { waitUntil: 'networkidle' }); await assertDocumentResponse(response, route); }
async function overflow(target = page) { return target.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); }
async function copied(button, status) { await button.evaluate((button, status) => button.getAttribute('data-copy-status') === status, status).then(async ready => { if (!ready) await page.waitForFunction(({ selector, status }) => document.querySelector(selector)?.getAttribute('data-copy-status') === status, { selector: '.share-control .copy-feedback-button', status }); }); }
async function audit(name) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  await page.bringToFront();
  await fs.writeFile(`${output}/${name}-accessibility.json`, JSON.stringify(result.violations, null, 2));
  assert.deepEqual(result.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(node => node.target) })), [], name);
}
const normalize = text => text.replace(/\s+/g, ' ').trim();
try {
  await check('Approved portrait matches its recorded hash', async () => {
    assert.equal(createHash('sha256').update(await fs.readFile(portraitPath)).digest('hex'), portraitHash, portraitPath);
  });
  await check('All published guides preserve complete sections, bullets, table cells, sources and related links', async () => {
    for (const guide of guides) {
      await goto(page, `/guides/${guide.id}`);
      assert.equal(await page.locator('h1').innerText(), guide.title);
      assert.equal(await page.locator('.guide-section').count(), guide.sections.length);
      assert.equal(await page.locator('.guide-contents ol a').count(), guide.sections.length);
      for (const [i, section] of guide.sections.entries()) {
        const target = page.locator(`#section-${i + 1}`);
        assert.equal(await target.locator('h2').innerText(), section.title);
        const visible = normalize(await target.innerText());
        for (const text of [section.text, ...(section.bullets || []), ...(section.table?.headers || []), ...(section.table?.rows.flat() || [])].filter(Boolean)) assert.ok(visible.includes(normalize(text)), `${guide.id}: ${text}`);
      }
      assert.ok(normalize(await page.locator('.guide-source').innerText()).includes(normalize(guide.source)));
      if (guide.related) assert.equal(await page.locator('.guide-related a').getAttribute('href'), `/guides/${guide.related}`);
      assert.equal(await overflow(), false, guide.id);
    }
  });
  await check('Contents links support mouse, Enter, focus, history and server-rendered navigation without JavaScript', async () => {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1080 }); await goto(page, '/guides/node-basics');
      const contents = page.getByRole('navigation', { name: '이 가이드에서 확인할 내용', exact: true });
      await contents.locator('a[href="#section-2"]').click();
      await page.waitForFunction(() => document.activeElement?.id === 'section-2');
      assert.equal(new URL(page.url()).hash, '#section-2');
      await contents.locator('a[href="#guide-source"]').focus(); await pressKey(page, 'Enter');
      await page.waitForFunction(() => document.activeElement?.id === 'guide-source');
      await page.goBack(); assert.equal(new URL(page.url()).hash, '#section-2');
      await contents.locator('a[href="#guide-related"]').click();
      await page.waitForFunction(() => document.activeElement?.id === 'guide-related');
    }
    const ssr = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const plain = watch(await ssr.newPage()); await goto(plain, '/guides/node-basics');
    await plain.locator('.guide-contents a[href="#section-3"]').click();
    await plain.waitForFunction(() => document.activeElement?.id === 'section-3');
    assert.equal(new URL(plain.url()).hash, '#section-3'); await ssr.close();
  });
  await check('Share feedback waits for success, rejects safely, retries and discards unmounted completions', async () => {
    await goto(page, '/guides/node-basics');
    const share = page.locator('.share-control').first(), button = share.locator('button');
    await button.click(); assert.equal(await button.isDisabled(), true);
    assert.equal(await button.getAttribute('data-copy-status'), 'pending');
    assert.equal(await share.locator('.lucide-check').count(), 0);
    await button.evaluate(button => button.click());
    assert.deepEqual(await page.evaluate(() => clipboardFixture.writes), [page.url()]);
    await page.evaluate(() => clipboardFixture.resolve()); await copied(button, 'success');
    assert.ok(await share.getByText('이 페이지 주소를 복사했습니다.', { exact: true }).isVisible());
    assert.equal(await share.locator('.lucide-check').count(), 1);
    await page.evaluate(() => { clipboardFixture.mode = 'error'; }); await button.click(); await copied(button, 'error');
    const manual = share.getByRole('textbox', { name: '복사할 페이지 주소', exact: true });
    assert.equal(await manual.inputValue(), page.url()); assert.equal(await manual.getAttribute('readonly'), '');
    await manual.focus(); assert.equal(await manual.evaluate(input => input.selectionEnd - input.selectionStart), page.url().length);
    await page.evaluate(() => { clipboardFixture.mode = 'pending'; }); await button.click();
    assert.equal(await manual.count(), 0);
    await page.locator('.guide-bottom a[href="/guides"]').click(); await page.waitForURL(`${base}/guides`);
    await page.locator('[data-guide-id="oneai-overview"] h3 a').click(); await page.waitForURL(url => url.pathname === '/guides/oneai-overview');
    await page.evaluate(() => clipboardFixture.resolve());
    assert.equal(await page.locator('.share-control').first().locator('button').getAttribute('data-copy-status'), 'idle');
  });
  await check('FAQ reveals answers immediately and inquiry feedback ignores stale topics and retains manual fallback', async () => {
    await goto(page, '/support');
    const first = page.locator('.faq-item').first(); await first.locator('summary').focus(); await pressKey(page, 'Enter');
    assert.equal(await first.evaluate(item => item.open), true); assert.ok(await first.locator('.faq-answer').isVisible());
    assert.match(await first.locator('summary > svg').evaluate(item => getComputedStyle(item).transitionDuration), /0\.18s/);
    await first.locator('summary').press('Space'); assert.equal(await first.evaluate(item => item.open), false);
    const button = page.locator('.inquiry-template .copy-feedback-button');
    const template = '노드 참여 조건에 관해 궁금한 점이 있어요. fixture 📨 & ?';
    assert.equal(await page.locator('#inquiry-template').inputValue(), '', 'questions start empty rather than copying example text');
    await page.locator('#inquiry-template').fill(template);
    const subject = await page.locator('#inquiry-subject').inputValue(); await button.click();
    assert.equal(await button.isDisabled(), true); assert.deepEqual(await page.evaluate(() => clipboardFixture.writes), [`제목: ${subject}\n\n${template}`]);
    await page.locator('#inquiry-topic').selectOption('노드'); await page.evaluate(() => clipboardFixture.resolve());
    await page.waitForFunction(() => !document.querySelector('.inquiry-template .copy-feedback-button').disabled);
    assert.equal(await button.getAttribute('data-copy-status'), 'idle');
    assert.equal(await page.locator('.inquiry-template .lucide-check').count(), 0);
    await page.evaluate(() => { clipboardFixture.mode = 'success'; }); await button.click();
    await page.waitForFunction(() => document.querySelector('.inquiry-template .copy-feedback-button').getAttribute('data-copy-status') === 'success');
    assert.equal((await page.evaluate(() => clipboardFixture.writes)).at(-1), `제목: [OSEY 문의] 노드\n\n${template}`, 'topic changes preserve the written question');
    await page.evaluate(() => { clipboardFixture.mode = 'error'; }); await button.click();
    await page.getByText('자동 복사를 사용할 수 없어요. 제목과 작성 내용을 선택해 직접 복사하세요.', { exact: true }).waitFor();
    assert.equal(await page.locator('#inquiry-template').isEditable(), true);
    await page.locator('#inquiry-template').fill('직접 작성한 문의 본문');
    await page.evaluate(() => { clipboardFixture.mode = 'success'; }); await button.click();
    await page.waitForFunction(() => document.querySelector('.inquiry-template .copy-feedback-button').getAttribute('data-copy-status') === 'success');
    assert.equal((await page.evaluate(() => clipboardFixture.writes)).at(-1), '제목: [OSEY 문의] 노드\n\n직접 작성한 문의 본문');
    await page.locator('#faq-search').fill('no-match-zzzz');
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
    await page.locator('#global-search-input').fill('오디세이와 OneAI는 어떤 관계인가요?'); await pressKey(page, 'Enter');
    await page.waitForFunction(() => document.activeElement === document.querySelector('#faq-1 summary'));
    assert.equal(await page.locator('.faq-item').count(), 20);
  });
  await check('The source section displays the withheld PDF status and public resources', async () => {
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 1080 });
      await goto(page, '/support#resources-title');
      const resources = page.locator('.support-resources');
      assert.ok(await resources.getByText('PDF 원문은 비공개입니다.', { exact: true }).isVisible());
      assert.equal(await resources.locator('a[href^="/sources/"][href*=".pdf"], img[src^="/previews/"]').count(), 0);
      assert.ok(await resources.locator('a[href="/guides/reading-sources"]').isVisible());
      assert.ok(await resources.locator('a[href="https://www.botchain.ai/en/"]').isVisible());
      assert.equal(await overflow(), false);
    }
  });
  await check('Responsive guide tables, reduced motion and light/dark WCAG checks remain accessible', async () => {
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1080 });
      for (const route of ['/guides/node-basics', '/support', '/']) { await goto(page, route); assert.equal(await overflow(), false, `${route}@${width}`); }
      await goto(page, '/guides/node-basics');
      const table = page.locator('.guide-table-scroll').first();
      if (width <= 390) assert.ok(await table.evaluate(item => item.scrollWidth > item.clientWidth));
      await scrollHorizontally(page, table);
      if (width <= 390) await page.waitForFunction(() => document.querySelector('.guide-table-scroll').scrollLeft > 0);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') await selectTheme(page, 'dark');
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 1080 }); await goto(page, '/guides/node-basics'); await audit(`guide-${theme}-${width}`);
        await goto(page, '/support');
        await page.locator('.faq-item summary').first().click();
        assert.equal(await page.locator('.faq-item summary > svg').first().evaluate(item => getComputedStyle(item).transitionDuration), '0s');
        await audit(`support-${theme}-${width}`);
      }
    }
    await selectTheme(page, 'light');
  });
  await check('Desktop/mobile screenshots show guide contents, FAQ, successful copy and the public source guidance', async () => {
    for (const [device, width] of [['desktop', 1440], ['mobile', 390]]) {
      await page.setViewportSize({ width, height: 1080 }); await goto(page, '/guides/node-basics');
      await page.screenshot({ path: `${output}/guide-${device}.png`, fullPage: true }); await page.screenshot({ path: `${output}/guide-${device}-preview.png` });
      await goto(page, '/support'); await page.locator('.faq-item summary').first().click();
      await page.locator('.faq-section').evaluate(section => scrollTo({ top: section.getBoundingClientRect().top + scrollY - 110, behavior: 'instant' }));
      await page.screenshot({ path: `${output}/faq-${device}.png` });
      await page.locator('#inquiry-template').fill('노드 참여 전에 확인할 조건이 궁금해요.');
      await page.evaluate(() => { clipboardFixture.mode = 'success'; }); await page.locator('.inquiry-template .copy-feedback-button').click();
      await page.getByText('문의 준비 문구를 복사했어요.', { exact: true }).waitFor();
      await page.locator('.inquiry-template').screenshot({ path: `${output}/copy-${device}.png` });
      await page.locator('.support-resources').scrollIntoViewIfNeeded();
      await page.locator('.support-resources').screenshot({ path: `${output}/resources-${device}.png` });
      await goto(page, '/'); assert.equal(await page.getByAltText('한 손을 펼쳐 학습을 안내하는 오세이').count(), 1);
      await page.screenshot({ path: `${output}/home-${device}.png` });
    }
    assert.deepEqual(errors, []);
  });
  assert.deepEqual(errors, []);
} catch (error) {
  console.error(error); results.push({ name: 'failure', status: 'FAIL', message: error.message }); process.exitCode = 1;
} finally {
  await fs.writeFile(`${output}/verification-results.json`, JSON.stringify({ base, capturedAt: new Date().toISOString(), clipboardTest: 'isolated deferred Promise fixture; no system clipboard changes', results, runtimeErrors: errors }, null, 2));
  await browser.close();
}

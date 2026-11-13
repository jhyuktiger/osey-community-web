import { selectTheme } from './native-theme-driver.mjs';
import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';
import { revealInquirySubject } from './inquiry-fixture.mjs';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots');
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 }, reducedMotion: 'reduce' });
// Keep deterministic local UI checks separate from actual YouTube service observation.
await context.route('https://www.youtube-nocookie.com/embed/*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>YouTube fixture</title><body>Video player</body></html>' }));
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const results = [];
async function check(name, fn) { await fn(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
async function goto(route) { const response = await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }); await assertDocumentResponse(response, route); }
async function overflow() { return page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); }
try {
  await check('All primary routes render with one h1 and no runtime errors', async () => {
    for (const route of ['/', '/about', '/start', '/academy', '/academy/01', '/academy/08', '/nodes', '/staking', '/guides', '/guides/node-basics', '/support', '/dashboard', '/search?q=node']) {
      await goto(route); assert.equal(await page.locator('h1').count(), 1, route); assert.ok(await page.title()); assert.equal(await overflow(), false, route);
    }
    assert.deepEqual(errors, []);
  });
  await check('Node comparison supports zero/all selection, invalid IDs and browser back', async () => {
    await goto('/nodes?nodes=explorer,invalid');
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 1);
    await page.getByRole('button', { name: '전체 비교', exact: true }).click();
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 4);
    await page.getByRole('button', { name: '선택 지우기', exact: true }).click();
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 0);
    assert.ok(await page.getByText('비교할 노드를 선택해 주세요.', { exact: true }).isVisible());
    await page.goBack(); assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 4);
    await page.locator('.node-choice').nth(3).click(); assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 3);
  });
  await check('Staking periods show sourced multipliers and cannot place a stake', async () => {
    await goto('/staking?period=540');
    await page.waitForFunction(() => document.querySelector('input[name="staking-period"]:checked')?.value === '540');
    await page.locator('.staking-period').filter({ hasText: '360일' }).click();
    assert.equal(await page.getByRole('radio', { checked: true }).inputValue(), '360');
    assert.match(await page.locator('.staking-selected-value').innerText(), /2\.5/);
    assert.ok(await page.getByText('이 사이트에서는 지갑 연결이나 예치·출금을 진행하지 않습니다', { exact: true }).isVisible());
    assert.equal(await page.getByRole('link', { name: '공식 사이트·자료 확인', exact: true }).getAttribute('href'), '/support#official-links');
    assert.equal(await page.locator('main form').count(), 0);
    assert.equal(await page.getByRole('button', { name: /지갑 연결|예치 신청|출금 신청/ }).count(), 0);
    assert.equal(await page.locator('input[type=number]').count(), 0);
  });
  await check('Preserved guide search, filters, reset, grid, URL and empty state work', async () => {
    await goto('/guides?q=staking&view=grid');
    assert.equal(await page.locator('#guide-search').inputValue(), 'staking');
    assert.ok(await page.locator('.library-guide').count() > 0);
    assert.ok(await page.locator('.library-guide').count() < 19);
    assert.ok(await page.locator('.library-grid').count());
    await page.locator('#guide-search').fill('no-match-zzzz');
    assert.equal(await page.locator('.library-guide').count(), 0);
    await page.getByRole('button', { name: '전체 자료 보기', exact: true }).click();
    assert.equal(await page.locator('.library-guide').count(), 19);
    await page.getByRole('button', { name: 'ODS·스테이킹', exact: true }).click();
    assert.ok(await page.locator('.library-guide').count() > 0);
    await page.locator('.library-reset').click();
    assert.equal(await page.locator('.library-guide').count(), 19);
    await page.locator('#guide-sort').selectOption('title');
    await waitForDocumentRequests(page);
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
    await page.locator('#guide-search').fill('headers'); assert.equal(await page.locator('.library-guide').count(), 0);
  });
  await check('Academy has 8 reading pages, a published first video and local reading progress', async () => {
    await goto('/academy'); assert.equal(await page.locator('.lesson-list article').count(), 8);
    await page.locator('#academy-search').fill('노드'); assert.ok(await page.locator('.lesson-list article').count() > 0);
    await goto('/academy/01'); assert.equal(await page.getByRole('button', { name: '영상 불러오기', exact: true }).count(), 0); assert.equal(await page.locator('iframe').count(), 1);
    await page.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
    await waitForDocumentRequests(page);
    await page.reload({ waitUntil: 'networkidle' }); assert.ok(await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).isVisible());
    await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).click();
    assert.ok(await page.getByRole('button', { name: '읽음으로 표시', exact: true }).isVisible());
    assert.equal(await page.locator('.lesson-pagination a').last().getAttribute('href'), '/academy/02');
  });
  await check('FAQ can search and expand; inquiry sends no data; dashboard labels all samples', async () => {
    await goto('/support'); assert.equal(await page.locator('.faq-item').count(), 20);
    await page.locator('#faq-search').fill('출금'); assert.ok(await page.locator('.faq-item').count() > 0); assert.ok(await page.locator('.faq-item').count() < 20);
    await page.locator('.faq-item summary').first().click(); assert.equal(await page.locator('.faq-item[open]').count(), 1);
    assert.equal(await page.locator('#inquiry-template').isEditable(), true);
    await revealInquirySubject(page);
    assert.equal(await page.locator('#inquiry-subject').isEditable(), true);
    await page.locator('#inquiry-subject').fill('문의 & 📨');
    await page.locator('#inquiry-template').fill('첫 줄\n다음 줄 + %');
    const draft = new URL(await page.getByRole('link', { name: '작성한 내용으로 이메일 열기', exact: true }).getAttribute('href'));
    assert.equal(draft.searchParams.get('subject'), '문의 & 📨');
    assert.equal(draft.searchParams.get('body'), '첫 줄\r\n다음 줄 + %');
    assert.equal(await page.locator('button[type=submit]').count(), 0);
    await goto('/dashboard'); assert.ok(await page.getByText('DEMO / 샘플', { exact: true }).isVisible());
    const values = await page.locator('.demo-balances dd > span').allTextContents();
    assert.equal(values.length, 8);
    for (const value of values) assert.equal(value, '--');
    assert.ok(await page.getByRole('heading', {name:'추천·팀 관리 구성',exact:true}).isVisible());
    assert.equal(await page.getByRole('link', {name:'문의 준비 가이드',exact:true}).getAttribute('href'),'/support#inquiry');
  });
  await check('Unknown detail routes return 404', async () => {
    for (const route of ['/academy/99', '/guides/unknown']) { const response = await navigateDocument(page, `${base}${route}`); assert.equal(response.status(), 404); }
  });
  await check('Desktop screenshots and WCAG A/AA automated audit', async () => {
    for (const [route, name] of [['/', 'home'], ['/academy', 'academy'], ['/nodes', 'nodes'], ['/staking', 'staking']]) {
      await goto(route); await page.screenshot({ path: `${output}/${name}-desktop.png`, fullPage: true });
      if (route === '/') await page.screenshot({ path: `${output}/home-desktop-preview.png` });
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      await fs.writeFile(`${output}/${name}-accessibility.json`, JSON.stringify(audit.violations, null, 2));
      assert.deepEqual(audit.violations.map(item => ({ id: item.id, impact: item.impact, nodes: item.nodes.map(node=>node.target) })), [], name);
    }
  });
  await check('Mobile menu, keyboard escape and 320/390/768px responsive layouts', async () => {
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      for (const route of ['/', '/about', '/academy', '/academy/01', '/nodes', '/staking', '/guides', '/guides/node-basics', '/support', '/dashboard']) { await goto(route); assert.equal(await overflow(), false, `${route} @${width}`); }
    }
    await page.setViewportSize({ width: 390, height: 844 }); await goto('/');
    await page.getByRole('button', { name: '메뉴 열기', exact: true }).click();
    assert.ok(await page.locator('#mobile-navigation').isVisible());
    await pressKey(page, 'Escape'); assert.equal(await page.locator('#mobile-navigation').count(), 0);
    await page.getByRole('button', { name: '메뉴 열기', exact: true }).click();
    await page.locator('#mobile-navigation').getByRole('link', { name: 'OSEY Academy', exact: true }).click();
    await page.waitForURL(`${base}/academy`);
    assert.equal(new URL(page.url()).pathname, '/academy');
    await page.waitForFunction(() => document.activeElement?.id === 'main-content');
    await goto('/'); await pressKey(page, 'Tab');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), '본문으로 바로가기');
    await pressKey(page, 'Enter'); assert.equal(await page.evaluate(() => document.activeElement.id), 'main-content');
  });
  await check('Mobile screenshots and dark theme persist without overflow', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [route, name] of [['/', 'home'], ['/academy', 'academy'], ['/nodes', 'nodes'], ['/staking', 'staking']]) { await goto(route); await page.screenshot({ path: `${output}/${name}-mobile.png`, fullPage: true }); }
    await goto('/'); await page.getByRole('button', { name: '메뉴 열기', exact: true }).click();
    await selectTheme(page, 'dark');
    await pressKey(page, 'Escape');
    await waitForDocumentRequests(page); await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '메뉴 열기', exact: true }).click();
    assert.ok(await page.locator('#mobile-navigation fieldset[data-theme-toggle="menu"]').isVisible());
    assert.equal(await page.locator('#mobile-navigation fieldset[data-theme-toggle="menu"]').getAttribute('data-theme-mode'), 'dark');
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    await pressKey(page, 'Escape'); assert.equal(await overflow(), false);
    const darkAudit = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    assert.deepEqual(darkAudit.violations.map(item=>({id:item.id,impact:item.impact,nodes:item.nodes.map(node=>node.target)})), [], 'dark home');
    await page.getByRole('button', { name: '메뉴 열기', exact: true }).click();
    await selectTheme(page, 'light');
    await pressKey(page, 'Escape');
  });
  assert.deepEqual(errors, []);
} catch (error) {
  console.error(error);
  results.push({ name: 'failure', status: 'FAIL', message: error.message });
  process.exitCode = 1;
} finally {
  await fs.writeFile(`${output}/verification-results.json`, JSON.stringify({ base, capturedAt: new Date().toISOString(), results, runtimeErrors: errors }, null, 2));
  await browser.close();
}

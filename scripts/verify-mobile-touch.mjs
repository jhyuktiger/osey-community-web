import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/mobile-touch');
// These are explicit Playwright emulation settings, not a physical phone or Safari run.
const emulation = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 3,
  reducedMotion: 'reduce',
};
const results = [], runtimeErrors = [], consoleErrors = [], inputDiagnostics = [], requestFailures = [], navigationDiagnostics = [];
let browser, browserInfo, failures = 0;
await fs.mkdir(output, { recursive: true });

async function goto(page, route = '/') {
  navigationDiagnostics.push({ phase: 'start', route, at: new Date().toISOString() });
  const response = await navigateDocument(page, new URL(route, base).href, { waitUntil: 'networkidle' });
  navigationDiagnostics.push({ phase: 'response', route, status: response?.status(), at: new Date().toISOString() });
  await assertDocumentResponse(response, route);
}
async function noOverflow(page, label = page.url()) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${label} must not overflow the viewport`);
}
async function focused(page, selector) {
  await page.waitForFunction(selector => document.activeElement === document.querySelector(selector), selector);
  assert.ok(await page.locator(selector).isVisible(), `Focused ${selector} remains visible`);
}
async function fill(page, selector, value) {
  await page.locator(selector).tap();
  await page.locator(selector).fill(value);
}
async function screenshot(page, name, fullPage = false) {
  await page.screenshot({ path: path.join(output, `${name}.png`), fullPage });
}
async function recordInput(page, selector) {
  inputDiagnostics.push(await page.locator(selector).evaluate(element => ({
    route: location.pathname,
    selector: `#${element.id}`,
    fontSize: getComputedStyle(element).fontSize,
    viewport: { width: innerWidth, height: innerHeight },
    visualViewportScale: window.visualViewport?.scale ?? null,
    maxTouchPoints: navigator.maxTouchPoints,
  })));
}
async function searchClosed(page) {
  await page.locator('#global-search-dialog').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.body.style.overflow === '');
}
async function openSearch(page, query) {
  await page.getByRole('button', { name: '통합 검색 열기', exact: true }).tap();
  await focused(page, '#global-search-input');
  await fill(page, '#global-search-input', query);
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  const context = await browser.newContext(emulation);
  await context.route('https://www.youtube-nocookie.com/embed/*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>YouTube fixture</title><body>Video player</body></html>' }));
  context.setDefaultTimeout(7000);
  context.setDefaultNavigationTimeout(20000);
  const page = await context.newPage();
  const initialErrors = runtimeErrors.length;
  page.on('pageerror', error => runtimeErrors.push({ group: name, url: page.url(), message: error.message, stack: error.stack, at: new Date().toISOString() }));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push({ group: name, url: page.url(), message: message.text(), location: message.location() }); });
  page.on('requestfailed', request => {
    if (requestFailures.length < 100) requestFailures.push({ group: name, url: request.url(), page: page.url(), resourceType: request.resourceType(), error: request.failure()?.errorText, at: new Date().toISOString() });
  });
  try {
    await run(page);
    assert.equal(runtimeErrors.length, initialErrors, 'No browser runtime errors during this touch group');
    results.push({ name, status: 'PASS' });
    console.log(`PASS ${name}`);
  } catch (error) {
    failures++;
    const failureScreenshot = `failure-${results.length + 1}.png`;
    const capture = await page.screenshot({ path: path.join(output, failureScreenshot) }).then(() => failureScreenshot).catch(() => null);
    results.push({ name, status: 'FAIL', error: error.stack, screenshot: capture });
    console.error(`FAIL ${name}: ${error.message}`);
  } finally {
    await context.close();
  }
}

try {
  browser = await launchBrowser();
  browserInfo = { engine: browser.browserType().name(), version: browser.version(), emulation: true, context: emulation };
  console.log(`Touch emulation: ${browserInfo.engine} ${browserInfo.version} (${emulation.viewport.width}x${emulation.viewport.height}, DPR ${emulation.deviceScaleFactor})`);

  await check('Home portrait, mobile content order and 320px route layouts', async page => {
    await goto(page);
    assert.equal(await page.locator('h1').count(), 1);
    const portrait = page.getByAltText('한 손을 펼쳐 학습을 안내하는 오세이', { exact: true });
    assert.equal(await portrait.count(), 1);
    const portraitURL = new URL(await portrait.getAttribute('src'), base);
    const portraitSource = portraitURL.pathname === '/_next/image' ? portraitURL.searchParams.get('url') : portraitURL.pathname;
    assert.ok(['/brand/osey-home-academy-v3.webp', '/brand/static/osey-home-academy-v3-640.webp', '/brand/static/osey-home-academy-v3-1086.webp'].includes(portraitSource), `Approved portrait source: ${portraitSource}`);
    await portrait.evaluate(image => image.decode());
    assert.equal(await portrait.evaluate(image => getComputedStyle(image).objectFit), 'contain');
    const order = await page.locator('#home-title, .hero-lead, .hero-actions, .home-search, .hero-feature').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().top));
    assert.equal(order.length, 5);
    assert.ok(order.every((top, index) => !index || top > order[index - 1]), 'Title, introduction, actions, search and portrait retain mobile order');
    await noOverflow(page);
    await recordInput(page, '#home-search');
    await screenshot(page, 'home-mobile-390', true);
    await screenshot(page, 'home-mobile-390-preview');
    await page.setViewportSize({ width: 320, height: 844 });
    for (const route of ['/', '/academy', '/academy/01', '/guides', '/guides/node-basics', '/nodes', '/staking', '/support']) {
      await goto(page, route);
      assert.equal(await page.locator('h1').count(), 1, route);
      await noOverflow(page, `${route} at 320px`);
    }
    await screenshot(page, 'support-mobile-320');
  });

  await check('Touch mobile menu opens Academy with all eight reading stories', async page => {
    await goto(page);
    await page.getByRole('button', { name: '메뉴 열기', exact: true }).tap();
    assert.ok(await page.locator('#mobile-navigation').isVisible());
    assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'true');
    await page.locator('#mobile-navigation').getByRole('link', { name: 'OSEY Academy', exact: true }).tap();
    await page.waitForURL(url => url.pathname === '/academy');
    await page.locator('#mobile-navigation').waitFor({ state: 'detached' });
    await focused(page, '#main-content');
    assert.equal(await page.locator('.lesson-list article').count(), 8);
    await recordInput(page, '#academy-search');
    await noOverflow(page);
    await screenshot(page, 'academy-mobile-390', true);
  });

  await check('Home and global search navigate from tapped results and restore dismissal focus', async page => {
    await goto(page);
    await fill(page, '#home-search', '오디세이, 어떤 프로젝트인가요?');
    await page.locator('.home-search').getByRole('button', { name: '통합 검색', exact: true }).tap();
    await focused(page, '#global-search-input');
    assert.equal(await page.locator('#global-search-input').inputValue(), '오디세이, 어떤 프로젝트인가요?');
    await page.locator('#global-search-results a[href="/academy/01"]').tap();
    await page.waitForURL(url => url.pathname === '/academy/01');
    await searchClosed(page);
    await focused(page, '#main-content');
    await openSearch(page, 'node');
    for (const name of ['페이지', '가이드', 'Academy', 'FAQ']) assert.ok(await page.locator('.global-search-kind').filter({ hasText: new RegExp(`^${name}$`) }).count() > 0, name);
    await screenshot(page, 'global-search-mobile-390');
    await page.locator('#global-search-results a[href="/nodes"]').tap();
    await page.waitForURL(url => url.pathname === '/nodes');
    await searchClosed(page);
    await focused(page, '#main-content');
    await openSearch(page, 'no-match-zzzz');
    assert.equal(await page.getByRole('option').count(), 0);
    await page.getByRole('button', { name: '통합 검색어 지우기', exact: true }).tap();
    assert.equal(await page.getByRole('option').count(), 7);
    await focused(page, '#global-search-input');
    await page.getByRole('button', { name: '통합 검색 닫기', exact: true }).tap();
    await searchClosed(page);
    await focused(page, '.global-search-toggle');
  });

  await check('Tapped guide filters preserve query and three results after detail return and browser Back', async page => {
    await goto(page, '/guides?q=node&sort=title&view=grid');
    await page.waitForFunction(() => document.querySelector('#guide-search')?.value === 'node');
    const toggle = page.locator('#guide-filter-toggle');
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    await toggle.tap();
    await page.locator('#guide-topic').selectOption('nodes');
    await page.waitForFunction(() => new URL(location.href).searchParams.get('topic') === 'nodes');
    assert.equal(await page.locator('.library-guide').count(), 3);
    await page.locator('#guide-filter-panel').getByRole('button', { name: '결과 3개 보기', exact: true }).tap();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    await focused(page, '#guide-results-count');
    const filtered = new URL(page.url()).pathname + new URL(page.url()).search;
    const expectedParams = Object.fromEntries(new URL(page.url()).searchParams);
    assert.deepEqual(expectedParams, { q: 'node', topic: 'nodes', sort: 'title', view: 'grid' });
    const openResult = async () => {
      await page.locator('.library-guide h3 a').nth(1).tap();
      await page.locator('.guide-detail h1').waitFor();
      await page.waitForFunction(() => document.querySelector('.guide-breadcrumb a')?.getAttribute('href') === new URLSearchParams(location.search).get('from'));
      assert.equal(await page.locator('.guide-breadcrumb a').getAttribute('href'), filtered);
    };
    const restored = async () => {
      await page.waitForURL(url => url.pathname === '/guides');
      await page.waitForFunction(() => document.querySelector('#guide-search')?.value === 'node');
      assert.deepEqual(Object.fromEntries(new URL(page.url()).searchParams), expectedParams);
      assert.equal(await page.locator('.library-guide').count(), 3);
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    };
    await openResult();
    await page.locator('.guide-breadcrumb a').tap();
    await restored();
    await openResult();
    await page.goBack({ waitUntil: 'networkidle' });
    await restored();
    await noOverflow(page);
    await screenshot(page, 'guide-return-mobile-390');
  });

  await check('Manual touch read mark, undo and Academy resume persist without a video claim', async page => {
    await goto(page, '/academy');
    await page.locator('.academy-resume').getByRole('link', { name: '첫 번째 이야기 읽기', exact: true }).tap();
    await page.waitForURL(url => url.pathname === '/academy/01');
    assert.equal(await page.getByRole('button', { name: '영상 불러오기', exact: true }).count(), 0);
    assert.equal(await page.locator('iframe').count(), 1);
    await page.getByRole('button', { name: '읽음으로 표시', exact: true }).tap();
    assert.equal(await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).getAttribute('aria-pressed'), 'true');
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).tap();
    assert.equal(await page.getByRole('button', { name: '읽음으로 표시', exact: true }).getAttribute('aria-pressed'), 'false');
    await page.locator('.back-link').tap();
    await page.waitForURL(url => url.pathname === '/academy');
    await page.waitForFunction(() => document.querySelector('.academy-reading-track')?.getAttribute('aria-valuenow') === '0');
    await page.locator('.academy-resume').getByRole('link', { name: '이어서 읽기 · 01', exact: true }).tap();
    await page.waitForURL(url => url.pathname === '/academy/01');
    await page.locator('.lesson-pagination a').last().tap();
    await page.waitForURL(url => url.pathname === '/academy/02');
    await page.locator('.back-link').tap();
    await page.waitForURL(url => url.pathname === '/academy');
    const resume = page.locator('.academy-resume').getByRole('link', { name: '이어서 읽기 · 02', exact: true });
    assert.equal(await resume.getAttribute('href'), '/academy/02');
    await screenshot(page, 'academy-resume-mobile-390');
    await resume.tap();
    await page.waitForURL(url => url.pathname === '/academy/02');
  });

  await check('Node and staking touch choices expose URL state and honest disabled financial actions', async page => {
    await goto(page, '/nodes?nodes=explorer,invalid');
    await page.waitForFunction(() => document.querySelectorAll('.node-choice input:checked').length === 1);
    await page.locator('.node-choice').nth(2).tap();
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 2);
    assert.equal(new URL(page.url()).searchParams.get('nodes'), 'explorer,sage');
    await page.getByRole('button', { name: '전체 비교', exact: true }).tap();
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 4);
    await page.getByRole('button', { name: '선택 지우기', exact: true }).tap();
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 0);
    assert.ok(await page.getByText('비교할 노드를 선택해 주세요.', { exact: true }).isVisible());
    await page.getByRole('button', { name: '탐험가·전사 비교하기', exact: true }).tap();
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 2);
    assert.ok(await page.getByRole('button', { name: '공식 노드 서비스 연결 준비 중', exact: true }).isDisabled());
    assert.equal(await page.locator('button[type="submit"], input[type="number"]').count(), 0);
    await noOverflow(page);
    await screenshot(page, 'nodes-mobile-390');
    await goto(page, '/staking?period=540');
    await page.waitForFunction(() => document.querySelector('input[name="staking-period"]:checked')?.value === '540');
    await page.locator('.staking-period').filter({ hasText: '360일' }).tap();
    assert.equal(await page.getByRole('radio', { checked: true }).inputValue(), '360');
    assert.equal(new URL(page.url()).searchParams.get('period'), '360');
    assert.match(await page.locator('.staking-selected-value').innerText(), /2\.5/);
    assert.ok(await page.getByText('기간 선택은 자료의 조건을 확인하는 기능입니다. 예치 신청이나 예상 수익 계산을 진행하지 않습니다.', { exact: true }).isVisible());
    assert.equal(await page.getByRole('link', { name: '공식 사이트·자료 확인', exact: true }).getAttribute('href'), '/support#official-links');
    assert.equal(await page.locator('button[type="submit"], input[type="number"]').count(), 0);
    await noOverflow(page);
    await screenshot(page, 'staking-mobile-390');
  });

  await check('Published source guidance fits phone viewports and leads to the reading guide', async page => {
    for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(viewport);
      await goto(page, '/support#resources-title');
      const resources = page.locator('.support-resources');
      const guide = resources.locator('a[href="/guides/reading-sources"]');
      assert.ok(await resources.getByText('PDF 원문은 비공개입니다.', { exact: true }).isVisible());
      assert.equal(await resources.locator('a[href^="/sources/"][href*=".pdf"], img[src^="/previews/"]').count(), 0);
      assert.ok(await resources.locator('a[href="https://www.botchain.ai/en/"]').isVisible());
      await noOverflow(page);
      await guide.tap();
      await page.waitForURL(url => url.pathname === '/guides/reading-sources');
      assert.ok(await page.locator('h1').isVisible());
      await noOverflow(page);
    }
  });

  await check('FAQ touch clear focus and shortened landscape modal controls remain usable', async page => {
    await goto(page, '/support');
    assert.equal(await page.locator('.faq-item').count(), 20);
    await recordInput(page, '#inquiry-template');
    await fill(page, '#faq-search', '출금');
    const matches = await page.locator('.faq-item').count();
    assert.ok(matches > 0 && matches < 20);
    await page.locator('.faq-item summary').first().tap();
    assert.equal(await page.locator('.faq-item[open]').count(), 1);
    await page.getByRole('button', { name: '질문 검색어 지우기', exact: true }).tap();
    await focused(page, '#faq-search');
    assert.equal(await page.locator('#faq-search').inputValue(), '');
    assert.equal(await page.locator('.faq-item').count(), 20);
    for (const viewport of [{ width: 844, height: 390 }, { width: 320, height: 256 }]) {
      await page.setViewportSize(viewport);
      await goto(page);
      await noOverflow(page);
      await screenshot(page, `home-${viewport.width}x${viewport.height}`);
      await openSearch(page, 'node');
      const geometry = await page.locator('#global-search-dialog').evaluate(dialog => {
        const box = dialog.getBoundingClientRect();
        return { height: innerHeight, width: innerWidth, left: box.left, top: box.top, right: box.right, bottom: box.bottom, resultHeight: document.querySelector('#global-search-results').clientHeight, controlsVisible: [...dialog.querySelectorAll('.global-search-heading, .global-search-field, .global-search-footer')].every(element => { const rect = element.getBoundingClientRect(); return rect.top >= box.top && rect.bottom <= box.bottom; }) };
      });
      assert.ok(geometry.left >= -1 && geometry.top >= -1 && geometry.right <= geometry.width + 1 && geometry.bottom <= geometry.height + 1, 'Search dialog stays inside shortened viewport');
      assert.ok(geometry.resultHeight >= 70, 'Short viewport leaves room to read a result');
      assert.ok(geometry.controlsVisible, 'Search heading, input and dismissal help stay inside dialog');
      await noOverflow(page);
      await screenshot(page, `search-${viewport.width}x${viewport.height}`);
      await page.getByRole('button', { name: '통합 검색 닫기', exact: true }).tap();
      await searchClosed(page);
      await focused(page, '.global-search-toggle');
    }
  });
} catch (error) {
  failures++;
  results.push({ name: 'Touch smoke setup', status: 'FAIL', error: error.stack });
  console.error(error);
} finally {
  await browser?.close();
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ base, capturedAt: new Date().toISOString(), browser: browserInfo ?? null, emulation: true, limitation: 'Playwright touch/mobile emulation. This does not verify physical iPhone hardware, Safari, the software keyboard, or VoiceOver. Input font sizes and visualViewport scale are diagnostics only; physical-device input zoom requires a manual check.', results, runtimeErrors, consoleErrors, inputDiagnostics, requestFailures, navigationDiagnostics }, null, 2)}\n`);
  if (failures || runtimeErrors.length) process.exitCode = 1;
}

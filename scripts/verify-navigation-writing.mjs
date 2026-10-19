import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';
import { revealInquirySubject } from './inquiry-fixture.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/writing-navigation-terms/navigation-writing');
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
await context.addInitScript(() => {
  window.writingFixture = { clicks: [], writes: [] };
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText(text) { writingFixture.writes.push(text); return Promise.resolve(); } } });
  // React's validation runs before the window listener prevents OS mail navigation.
  window.addEventListener('click', event => {
    const anchor = event.target.closest?.('a[href^="mailto:"]');
    if (anchor) { if (!event.defaultPrevented) writingFixture.clicks.push(anchor.href); event.preventDefault(); }
  });
});
const page = await context.newPage();
const results = [], errors = [];
page.setDefaultTimeout(5000);
page.on('pageerror', error => errors.push(error.message));
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function goto(route) {
  const url = `${base}${route}`;
  const response = page.url() === url ? await page.reload({ waitUntil: 'networkidle' }) : await navigateDocument(page, url, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
}
async function openMenu() { await page.locator('#menu-toggle').click(); await page.locator('#mobile-navigation').waitFor({ state: 'visible' }); }
async function closedMenu() { await page.locator('#mobile-navigation').waitFor({ state: 'detached' }); }
async function fits() { assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'document has no horizontal overflow'); }
function assertMailto(href, subject, body) {
  const mail = new URL(href);
  assert.equal(mail.protocol, 'mailto:'); assert.equal(mail.pathname, '0sey7ya@gmail.com');
  assert.deepEqual([...mail.searchParams.keys()], ['subject', 'body']);
  assert.equal(mail.searchParams.get('subject'), subject);
  assert.equal(mail.searchParams.get('body'), body.replace(/\r\n|\r|\n/g, '\r\n'));
}

try {
  await check('desktop unified library navigation fits and marks guide list/detail current', async () => {
    for (const width of [1200, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ['/guides', '/guides/node-basics']) {
        await goto(route);
        const nav = page.locator('.desktop-nav');
        assert.equal(await nav.getByRole('link', { name: '자료·가이드', exact: true }).getAttribute('href'), '/guides');
        assert.equal(await nav.locator('a[href="/guides"]').getAttribute('aria-current'), 'page');
        assert.equal(await nav.locator('a[aria-current="page"]').count(), 1);
        assert.equal(await nav.getByRole('link', { name: '도움말·문의', exact: true }).getAttribute('href'), '/support');
        assert.equal(await page.locator('.site-header a[href="/dashboard"]').count(), 0, 'desktop header reserves emphasis for primary navigation');
        const bounds = await nav.boundingBox(), tools = await page.locator('.header-tools').boundingBox();
        assert.ok(bounds.x + bounds.width <= tools.x + 1, `${width}px navigation clears tools`);
        assert.ok(await nav.locator('a').evaluateAll(links => links.every(link => link.scrollWidth <= link.clientWidth + 1)), 'labels do not clip');
        await fits();
      }
      await page.screenshot({ path: path.join(output, `header-${width}.png`) });
    }
  });
  await check('mobile library is primary once and DEMO remains last with footer access', async () => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 }); await goto('/guides/node-basics'); await openMenu();
      const menu = page.locator('#mobile-navigation');
      assert.equal(await menu.getByRole('link', { name: '자료·가이드', exact: true }).count(), 1);
      assert.equal(await menu.locator('a[href="/guides"]').count(), 1);
      assert.equal(await menu.locator('a[href="/guides"]').getAttribute('aria-current'), 'page');
      assert.equal(await menu.getByRole('link', { name: '도움말·문의', exact: true }).getAttribute('href'), '/support');
      assert.equal(await menu.locator('a').last().getAttribute('href'), '/dashboard');
      assert.match(await menu.locator('a').last().innerText(), /미리보기.*DEMO/);
      await fits();
      await page.screenshot({ path: path.join(output, `menu-${width}.png`) });
      const demo = page.locator('.site-footer a[href="/dashboard"]');
      assert.equal(await demo.count(), 1); assert.match(await demo.innerText(), /미리보기.*DEMO/);
      await pressKey(page, 'Escape'); await closedMenu();
      await demo.click(); await page.waitForURL(url => url.pathname === '/dashboard');
      assert.ok(await page.locator('main').getByText('DEMO / 샘플', { exact: true }).isVisible());
    }
  });
  await check('inquiry arrival keeps compact subject accessible on mobile with semantic writing-before-preparation order', async () => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      // Each width tests a genuine hash arrival, independent of reload scroll restoration.
      await goto('/about');
      await goto('/support#inquiry');
      await page.locator('#inquiry-topic:not(:disabled)').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#inquiry-subject').isVisible(), false, 'auto subject begins compact');
      await page.screenshot({ path: path.join(output, `inquiry-arrival-${width}.png`) });
      await revealInquirySubject(page);
      const subject = await page.locator('#inquiry-subject').boundingBox();
      assert.ok(subject.y >= 74 && subject.y + subject.height <= 844, `${width}px subject ends at ${subject.y + subject.height}`);
      assert.ok(await page.locator('#inquiry').evaluate(section => {
        const card = section.querySelector('.inquiry-template');
        const preparation = section.querySelector('.inquiry-checklist');
        return Boolean(card && preparation && card.compareDocumentPosition(preparation) & Node.DOCUMENT_POSITION_FOLLOWING);
      }), 'writing card precedes optional preparation in source order');
      assert.equal(await page.locator('#inquiry-template').count(), 1); assert.equal(await page.locator('#inquiry-subject').count(), 1);
      assert.equal(await page.evaluate(() => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)), false, 'arrival never opens a keyboard');
      await fits();
    }
  });
  await check('optional native disclosure preserves checks and draft across closing and viewport changes', async () => {
    await page.setViewportSize({ width: 390, height: 844 }); await goto('/support#inquiry');
    const details = page.locator('#inquiry details').filter({ has: page.locator('.inquiry-checklist') });
    assert.equal(await details.count(), 1, 'preparation uses native disclosure');
    assert.equal(await details.getAttribute('open'), null, 'preparation begins optional and closed');
    await revealInquirySubject(page);
    await page.locator('#inquiry-subject').fill('뷰포트 보존 fixture'); await page.locator('#inquiry-template').fill('작성 본문 fixture');
    await details.locator('summary').click();
    const checks = page.locator('.inquiry-checklist input[type="checkbox"]'); assert.equal(await checks.count(), 4);
    await checks.nth(0).check(); await checks.nth(2).check();
    assert.match(await page.locator('.inquiry-status').innerText(), /2 \/ 4/);
    await details.locator('summary').focus(); await pressKey(page, 'Enter');
    assert.equal(await details.getAttribute('open'), null);
    for (const width of [1440, 320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.locator('#inquiry-subject').inputValue(), '뷰포트 보존 fixture');
      assert.equal(await page.locator('#inquiry-template').inputValue(), '작성 본문 fixture');
      assert.equal(await page.locator('.inquiry-checklist input:checked').count(), 2);
    }
    await details.locator('summary').click(); assert.equal(await checks.nth(0).isChecked(), true);
    await page.locator('#inquiry').screenshot({ path: path.join(output, 'preparation-open.png'), style: '.site-header { visibility: hidden !important; }' });
  });
  await check('recipient beside actions uses validated current UTF-8 draft and isolated copy', async () => {
    await goto('/support#inquiry');
    const card = page.locator('.inquiry-template');
    const recipient = card.locator('[data-inquiry-recipient]');
    assert.equal(await recipient.count(), 1, 'recipient is inside writing card near email actions');
    assert.equal(await recipient.innerText(), '0sey7ya@gmail.com');
    assert.equal(await recipient.evaluate(el => el.closest('a') === null && getComputedStyle(el).userSelect === 'text'), true, 'address is selectable text rather than a second send action');
    const email = card.getByRole('link', { name: '작성한 내용으로 이메일 열기', exact: true });
    assert.equal(await card.locator('a[href^="mailto:"]').count(), 1);
    const subject = '안전 fixture 📨 & ? = # % +', body = '본문 fixture 📨 & ? = # % +\n%0D%0ABcc:other@example.com\n마지막 줄';
    await revealInquirySubject(page);
    await page.locator('#inquiry-subject').fill(subject); await page.locator('#inquiry-template').fill(body);
    for (const anchor of await page.locator('#inquiry a[href^="mailto:"]').all()) {
      await anchor.click(); assertMailto((await page.evaluate(() => writingFixture.clicks)).at(-1), subject, body);
    }
    await card.locator('.copy-feedback-button').click();
    await page.waitForFunction(() => document.querySelector('.inquiry-template .copy-feedback-button').dataset.copyStatus === 'success');
    assert.equal((await page.evaluate(() => writingFixture.writes)).at(-1), `제목: ${subject}\n\n${body}`);
    const before = (await page.evaluate(() => writingFixture.clicks)).length;
    await page.locator('#inquiry-subject').fill(' '); await email.click();
    assert.equal(await page.locator('#inquiry-subject').getAttribute('aria-invalid'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'inquiry-subject');
    assert.equal((await page.evaluate(() => writingFixture.clicks)).length, before);
    assert.equal(await page.locator('.inquiry-checklist input:checked').count(), 0, 'preparation does not gate email');
    const persisted = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, href: location.href }));
    assert.ok(!persisted.includes('fixture'), 'draft is not persisted or put in the URL');
  });
  await check('inquiry controls and desktop editorial columns fit both themes', async () => {
    await goto('/support#inquiry');
    await revealInquirySubject(page);
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 844 }); await fits();
        for (const selector of ['#inquiry-topic', '#inquiry-subject', '#inquiry-template', '.inquiry-template .copy-feedback-button', '.inquiry-template a.button', '#inquiry summary']) {
          for (const control of await page.locator(selector).all()) {
            const bounds = await control.boundingBox();
            assert.ok(bounds.height >= 44, `${selector} touch size at ${width}/${theme}`);
            if (selector.startsWith('#inquiry-')) assert.ok(parseFloat(await control.evaluate(el => getComputedStyle(el).fontSize)) >= 16);
          }
        }
        assert.ok((await page.locator('#inquiry-topic').boundingBox()).height >= 56, 'native select keeps WebKit height');
        if (width === 1440) {
          const title = await page.locator('#inquiry-title').boundingBox(), card = await page.locator('.inquiry-template').boundingBox();
          assert.ok(title.x + title.width < card.x, 'desktop retains two editorial columns');
        }
        await page.locator('#inquiry').screenshot({ path: path.join(output, `composer-${theme}-${width}.png`), style: '.site-header { visibility: hidden !important; }' });
      }
    }
  });
  await check('unified navigation preserves Escape route focus and breakpoint focus', async () => {
    await page.setViewportSize({ width: 390, height: 844 }); await goto('/guides/node-basics'); await openMenu();
    await page.locator('#mobile-navigation a[href="/guides"]').focus(); await pressKey(page, 'Escape'); await closedMenu();
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'menu-toggle');
    await openMenu(); await page.locator('#mobile-navigation a[href="/guides"]').focus();
    await page.setViewportSize({ width: 1200, height: 844 }); await closedMenu();
    await page.waitForFunction(() => document.activeElement?.closest('.desktop-nav') && document.activeElement.getAttribute('href') === '/guides');
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForFunction(() => document.activeElement?.id === 'menu-toggle');
    await openMenu(); await page.locator('#mobile-navigation a[href="/support"]').focus(); await pressKey(page, 'Enter');
    await page.waitForURL(url => url.pathname === '/support'); await closedMenu();
    await page.waitForFunction(() => document.activeElement?.id === 'main-content');
  });
  await check('JavaScript off keeps native preparation disclosure and honest recipient guidance', async () => {
    const plainContext = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 844 } });
    try {
      const plain = await plainContext.newPage();
      await assertDocumentResponse(await navigateDocument(plain, `${base}/support#inquiry`, { waitUntil: 'networkidle' }), '/support no JS');
      const details = plain.locator('#inquiry details').filter({ has: plain.locator('.inquiry-checklist') }); assert.equal(await details.count(), 1);
      assert.equal(await details.getAttribute('open'), null); await details.locator('summary').click();
      assert.equal(await plain.locator('.inquiry-checklist').isVisible(), true);
      assert.equal(await plain.locator('#inquiry-subject').isDisabled(), true);
      assert.equal(await plain.locator('.inquiry-template noscript a').getAttribute('href'), 'mailto:0sey7ya@gmail.com');
      assert.match(await plain.locator('.inquiry-template noscript').innerText(), /자동으로 채워지지/);
      await plain.screenshot({ path: path.join(output, 'inquiry-no-js-320.png') });
    } finally { await plainContext.close(); }
  });
  await check('navigation and writing emit no runtime errors', async () => assert.deepEqual(errors, []));
} finally {
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, results, errors, safety: 'Clipboard stubbed; external mailto defaults prevented after React validation. No mail sent.' }, null, 2));
  await browser.close();
}

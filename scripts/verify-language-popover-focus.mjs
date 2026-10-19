import assert from 'node:assert/strict';
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/, '');
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'];
const browser = await launchBrowser();
const selector = 'header [data-language-switcher]';
let failures = 0;

async function check(locale, name, run) {
  const context = await browser.newContext({ viewport: { width: 900, height: 844 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  try {
    const route = locale === 'ko' ? '/academy' : `/${locale}/academy`;
    await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
    await page.locator(`${selector} > summary`).click();
    await page.waitForFunction(selector => document.querySelector(selector)?.open, selector);
    await run(page);
    console.log(`PASS ${locale}: ${name}`);
  } catch (error) {
    failures++;
    console.error(`FAIL ${locale}: ${name}: ${error.stack || error}`);
  } finally {
    try { await waitForDocumentRequests(page); }
    finally { await context.close(); }
  }
}

try {
  for (const locale of locales) {
    await check(locale, 'focused desktop language option returns to the trigger on compact resize', async page => {
      const option = page.locator(`${selector} a[hreflang="es"]`);
      await option.focus();
      assert.equal(await option.evaluate(element => element === document.activeElement), true);
      await page.setViewportSize({ width: 700, height: 844 });
      await page.waitForFunction(selector => !document.querySelector(selector)?.open && document.activeElement === document.querySelector(`${selector} > summary`), selector);
      assert.equal(await page.locator('dialog[data-language-dialog][open]').count(), 0, 'Responsive closure does not launch an unrequested modal');
    });

    await check(locale, 'compact resize preserves focus outside an open desktop language popover', async page => {
      const search = page.locator('.global-search-toggle');
      await search.focus();
      assert.equal(await search.evaluate(element => element === document.activeElement), true);
      await page.setViewportSize({ width: 700, height: 844 });
      await page.waitForFunction(selector => !document.querySelector(selector)?.open, selector);
      assert.equal(await search.evaluate(element => element === document.activeElement), true, 'Closing an unfocused popover does not steal focus');
      assert.equal(await page.locator('dialog[data-language-dialog][open]').count(), 0);
    });
  }
} finally {
  await browser.close();
}
if (failures) process.exitCode = 1;

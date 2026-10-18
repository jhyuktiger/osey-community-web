import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, navigateDocument, assertDocumentResponse, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/about-source-polish');
const topics = ['ecosystem', 'oneai', 'economic-model', 'roadmap'];
async function assertHeadingVisible(page, id) {
  await page.waitForFunction(id => {
    const rect = document.getElementById(id).getBoundingClientRect();
    return rect.top >= document.querySelector('.site-header').getBoundingClientRect().bottom && rect.bottom <= innerHeight;
  }, id);
}

async function assertMobileStatuses(page, width) {
  if (width >= 760) return;
  for (const id of ['ecosystem', 'roadmap']) {
    const heading = page.locator(`#${id}`);
    const h = await heading.boundingBox();
    const status = await heading.locator('xpath=../following-sibling::span').boundingBox();
    assert.ok(status.y >= h.y + h.height, `${id} status follows its heading vertically`);
  }
}

const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });
const results = [];
try {
  for (const javaScriptEnabled of [true, false]) {
    for (const width of [320, 390, 1440]) {
      for (const theme of ['light', 'dark']) {
        const context = await browser.newContext({ javaScriptEnabled, viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: theme });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await assertDocumentResponse(await navigateDocument(page, `${base}/about`));
        await page.evaluate(theme => document.documentElement.dataset.theme = theme, theme);
        const nav = page.getByRole('navigation', { name: '소개 주제', exact: true });
        assert.equal(await nav.locator('a').count(), 4, 'Four local topics are reachable beneath the introduction');
        const arrivals = new Map();
        const departures = new Map();
        for (const [index, id] of topics.entries()) {
          const link = nav.locator(`a[href="#${id}"]`);
          const hit = await link.boundingBox();
          assert.ok(hit.width >= 44 && hit.height >= 44, `${id} has a 44px minimum hit target`);
          await link.scrollIntoViewIfNeeded();
          departures.set(new URL(page.url()).hash, await page.evaluate(() => scrollY));
          if (index % 2) { await link.focus(); await pressKey(page, 'Enter'); }
          else await link.click();
          await page.waitForURL(`**/about#${id}`);
          const target = page.locator(`h2#${id}`);
          await assertHeadingVisible(page, id);
          arrivals.set(`#${id}`, await page.evaluate(() => scrollY));
          assert.equal(await target.evaluate(el => document.activeElement === el), true, `${id} receives native fragment focus`);
          if (index === 1 && javaScriptEnabled && theme === 'light') {
            assert.notEqual(await target.evaluate(el => getComputedStyle(el).outlineStyle), 'none', 'Keyboard fragment focus is visible');
            await page.screenshot({ path: path.join(output, `about-${width}-keyboard-focus.png`) });
          }
          if (index === 0) {
            await pressKey(page, 'Tab');
            assert.equal(await page.locator(':focus').evaluate(el => document.getElementById('ecosystem').compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING), 4, 'Tab continues after the destination');
          }
        }
        async function assertHistoryPosition(hash) {
          // WebKit restores user scroll before leaving; Chromium can re-anchor the fragment.
          const saved = departures.get(hash) ?? arrivals.get(hash);
          const anchored = arrivals.get(hash);
          await page.waitForFunction(({ saved, anchored }) => Math.abs(scrollY - saved) <= 2 || Math.abs(scrollY - anchored) <= 2, { saved, anchored });
          const state = await page.evaluate(() => ({ y: scrollY, focus: document.activeElement?.id || null }));
          if (Math.abs(state.y - anchored) <= 2) await assertHeadingVisible(page, hash.slice(1));
          return { hash, saved, anchored, actual: state.y, focus: state.focus };
        }
        const history = [];
        await page.goBack();
        assert.equal(new URL(page.url()).hash, '#economic-model');
        history.push(await assertHistoryPosition('#economic-model'));
        await page.goForward();
        assert.equal(new URL(page.url()).hash, '#roadmap');
        history.push(await assertHistoryPosition('#roadmap'));
        for (const id of topics) {
          // Enter from another document so this checks incoming hashes, not same-document navigation.
          await navigateDocument(page, 'about:blank');
          await assertDocumentResponse(await navigateDocument(page, `${base}/about#${id}`));
          await assertHeadingVisible(page, id);
          assert.equal(await page.locator(`h2#${id}`).evaluate(el => document.activeElement === el), true, `${id} receives native direct-hash focus`);
        }
        await navigateDocument(page, `${base}/about`);
        await page.evaluate(theme => document.documentElement.dataset.theme = theme, theme);
        await assertMobileStatuses(page, width);
        // Scale the actual fixed-pixel topic, heading and status fonts, not only the root size.
        const fontMeasurements = await page.evaluate(() => {
          const elements = [...document.querySelectorAll('nav[aria-label="소개 주제"] a, h2[id], .section-heading > .quiet-label')];
          return elements.map(el => {
            const before = parseFloat(getComputedStyle(el).fontSize);
            el.style.fontSize = `${before * 2}px`;
            return { text: el.textContent, before, after: parseFloat(getComputedStyle(el).fontSize) };
          });
        });
        for (const font of fontMeasurements) assert.equal(font.after, font.before * 2, `${font.text} font actually doubles`);
        await assertMobileStatuses(page, width);
        for (const id of topics) {
          const link = nav.locator(`a[href="#${id}"]`);
          const hit = await link.boundingBox();
          assert.ok(hit.width >= 44 && hit.height >= 44, `${id} retains a 44px hit target with doubled text`);
          await link.click();
          await assertHeadingVisible(page, id);
          assert.equal(await page.locator(`h2#${id}`).evaluate(el => document.activeElement === el), true, `${id} remains focusable with doubled text`);
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Large text has no horizontal overflow');
        await page.screenshot({ path: path.join(output, `about-${width}-${theme}-${javaScriptEnabled ? 'js' : 'no-js'}.png`), fullPage: true });
        assert.deepEqual(errors, []);
        results.push({ width, theme, javaScriptEnabled, history, status: 'PASS' });
        console.log(`PASS About ${width}px ${theme} JS=${javaScriptEnabled}`);
        await context.close();
      }
    }
  }
} finally {
  await fs.writeFile(path.join(output, 'about-navigation-results.json'), JSON.stringify(results, null, 2));
  await browser.close();
}

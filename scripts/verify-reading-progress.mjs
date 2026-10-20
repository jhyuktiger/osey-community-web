import { assertDocumentResponse, launchBrowser, navigateDocument } from './browser-engine.mjs';
import assert from 'node:assert/strict';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const key = 'odyssey-osey-reading-progress-v1';
const browser = await launchBrowser();
const errors = [];

async function check(name, run) {
  await run();
  console.log(`PASS ${name}`);
}

async function goto(page, route) {
  const response = await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
}

async function fixture() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  context.setDefaultTimeout(10_000);
  // This suite checks our local reading state, independently of YouTube's
  // continuing third-party requests. The immediate embed is covered separately.
  await context.route('https://www.youtube-nocookie.com/embed/*', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Player transport fixture</title><body>Player</body></html>',
  }));
  await context.addInitScript(({ key }) => {
    const state = { hold: false, pending: [], observed: [] };
    window.__readingStorageRegression = state;
    // Defer a real event from the other tab while allowing local UI writes.
    window.addEventListener('storage', event => {
      if (event.key !== key && event.key !== null) return;
      state.observed.push({ key: event.key, newValue: event.newValue });
      if (!state.hold) return;
      state.pending.push({
        key: event.key,
        oldValue: event.oldValue,
        newValue: event.newValue,
        url: event.url,
        storageArea: event.storageArea,
      });
      event.stopImmediatePropagation();
    }, { capture: true });
  }, { key });
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  return { context, target: await context.newPage(), source: await context.newPage() };
}

async function settle(page) {
  await page.bringToFront();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function progress(page, count, ids) {
  await page.waitForFunction(count => document.querySelector('.academy-reading-track')?.getAttribute('aria-valuenow') === String(count), count);
  assert.equal(await page.locator('.lesson-read-badge').count(), count);
  if (ids) {
    assert.deepEqual(await page.locator('.lesson-list article').evaluateAll(articles => articles
      .filter(article => article.querySelector('.lesson-read-badge'))
      .map(article => article.querySelector('.lesson-index').textContent)), ids);
  }
}

async function externalWrite(target, source, raw) {
  const previous = await target.evaluate(() => window.__readingStorageRegression.observed.length);
  await source.evaluate(({ key, raw }) => {
    if (raw === null) localStorage.clear();
    else localStorage.setItem(key, raw);
  }, { key, raw });
  await target.waitForFunction(previous => window.__readingStorageRegression.observed.length > previous, previous);
  await settle(target);
}

try {
  await check('A delayed external event preserves a newer local reading check', async () => {
    const { context, target, source } = await fixture();
    try {
      await goto(target, '/academy/02');
      await goto(source, '/academy/01');
      await target.evaluate(() => { window.__readingStorageRegression.hold = true; });
      await source.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      await target.waitForFunction(() => window.__readingStorageRegression.pending.length === 1);
      assert.equal(await target.locator('.reading-progress button').getAttribute('aria-pressed'), 'false');
      await target.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      assert.equal(await target.locator('.reading-progress button').getAttribute('aria-pressed'), 'true');
      assert.equal(await target.evaluate(key => localStorage.getItem(key), key), '["01","02"]');
      await target.evaluate(() => {
        const state = window.__readingStorageRegression;
        state.hold = false;
        for (const event of state.pending.splice(0)) window.dispatchEvent(new StorageEvent('storage', event));
      });
      await settle(target);
      assert.equal(await target.locator('.reading-progress button').getAttribute('aria-pressed'), 'true', 'a queued older event must not make lesson 02 appear unread');
      assert.equal(await target.evaluate(key => localStorage.getItem(key), key), '["01","02"]');
      await target.locator('.back-link').click();
      await target.waitForURL(`${base}/academy`);
      await progress(target, 2, ['01', '02']);
      await target.locator('.lesson-list [data-lesson-id="02"] > a').click();
      await target.getByRole('button', { name: '읽음 표시 취소', exact: true }).click();
      assert.equal(await target.evaluate(key => localStorage.getItem(key), key), '["01"]', 'undo must preserve the other tab’s reading check');
    } finally {
      await context.close();
    }
  });

  await check('External clear removes the visible reading count and badges', async () => {
    const { context, target, source } = await fixture();
    try {
      await goto(target, '/academy');
      await goto(source, '/academy/01');
      await source.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      await progress(target, 1, ['01']);
      await externalWrite(target, source, null);
      await progress(target, 0, []);
      assert.equal(await target.evaluate(key => localStorage.getItem(key), key), null);
    } finally {
      await context.close();
    }
  });

  await check('External invalid records cannot inflate Academy progress', async () => {
    const { context, target, source } = await fixture();
    try {
      await goto(target, '/academy');
      await goto(source, '/academy');
      for (const [raw, count, ids] of [
        ['["08","03","unknown","01","01",4]', 3, ['01', '03', '08']],
        ['{broken', 0, []],
        ['{"01":true}', 0, []],
        ['["09","unknown",1]', 0, []],
      ]) {
        await externalWrite(target, source, raw);
        await progress(target, count, ids);
      }
    } finally {
      await context.close();
    }
  });

  await check('Blocked storage reads preserve in-memory checks through events and navigation', async () => {
    const { context, target, source } = await fixture();
    try {
      await goto(source, '/academy');
      await source.evaluate(key => localStorage.setItem(key, '["02"]'), key);
      await goto(target, '/academy/01');
      await target.evaluate(key => {
        const getItem = Storage.prototype.getItem;
        Storage.prototype.getItem = function (name) {
          if (name === key) throw new DOMException('Reading storage is blocked', 'SecurityError');
          return getItem.call(this, name);
        };
      }, key);
      await target.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      assert.equal(await target.locator('.reading-progress button').getAttribute('aria-pressed'), 'true');
      await externalWrite(target, source, '["03"]');
      assert.equal(await target.locator('.reading-progress button').getAttribute('aria-pressed'), 'true', 'an unreadable external record must preserve the in-memory check');
      await target.locator('.back-link').click();
      await target.waitForURL(`${base}/academy`);
      await progress(target, 2, ['01', '02']);
      await externalWrite(target, source, null);
      await progress(target, 2, ['01', '02']);
      assert.equal(await source.evaluate(key => localStorage.getItem(key), key), null);
    } finally {
      await context.close();
    }
  });

  assert.deepEqual(errors, [], 'reading progress scenarios must not produce browser runtime errors');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
}

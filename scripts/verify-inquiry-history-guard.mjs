import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser } from './browser-engine.mjs';
import { revealInquirySubject } from './inquiry-fixture.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3003';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/inquiry-history-guard');
const cases = [];
const limitations = [];
const probes = [];
const runtimeErrors = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const engine = browser.browserType().name();

async function fixture() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await context.addInitScript(() => {
    window.historyProbe = [];
    window.navigation?.addEventListener('navigate', event => {
      const snapshot = {
        type: event.navigationType,
        url: event.destination.url,
        sameDocument: event.destination.sameDocument,
        cancelable: event.cancelable,
      };
      // A browser may run a microtask checkpoint between native listeners.
      // Sample after dispatch, once the guard has had its own turn.
      setTimeout(() => window.historyProbe.push({ ...snapshot, prevented: event.defaultPrevented }), 0);
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => runtimeErrors.push(error.message));
  return { context, page };
}

async function dirty(page) {
  await page.locator('#inquiry-topic:not(:disabled)').waitFor();
  await page.locator('#inquiry-template').fill('Unsent history guard fixture');
}

async function state(page) {
  return page.evaluate(() => ({
    url: location.href,
    length: history.length,
    navigationAPI: typeof navigation !== 'undefined',
    activationDocument: performance.getEntriesByType('navigation')[0]?.name,
    currentEntry: window.navigation?.currentEntry ? { key: navigation.currentEntry.key, index: navigation.currentEntry.index } : null,
    entries: window.navigation?.entries().map(entry => ({ key: entry.key, index: entry.index, url: entry.url })),
    events: window.historyProbe,
  }));
}

async function back(page) {
  return page.goBack({ waitUntil: 'commit', timeout: 1500 }).then(() => 'completed', error => error.name);
}

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try {
    await run();
    cases.push({ name, status: 'PASS' });
    console.log(`PASS ${name}`);
  } catch (error) {
    cases.push({ name, status: 'FAIL', message: error.stack });
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

try {
  await check('same-route query navigation rearms the guard for a new draft', async () => {
    const { context, page } = await fixture();
    try {
      await page.goto(`${base}/support?history-fixture=1`, { waitUntil: 'networkidle' });
      await dirty(page);
      await revealInquirySubject(page);
      await page.locator('#inquiry-subject').fill('Custom discarded subject fixture');
      await page.locator('.desktop-nav a[href="/support"]').click();
      await page.locator('#inquiry-leave-dialog').waitFor({ state: 'visible' });
      await page.locator('#inquiry-leave-page').click();
      await page.waitForURL(url => url.pathname === '/support' && !url.search);
      await page.waitForFunction(() => document.querySelector('#inquiry-template')?.value === '');
      assert.equal(await page.locator('#inquiry-subject-details').getAttribute('open'), null, 'same-route discard closes the subject editor');
      assert.equal(await page.locator('#inquiry-subject').inputValue(), `[OSEY 문의] ${await page.locator('#inquiry-topic').inputValue()}`, 'same-route discard restores an automatic subject');
      await page.locator('#inquiry-template').fill('A new inquiry after confirmed query navigation');
      await page.locator('header a.brand').click();
      await page.locator('#inquiry-leave-dialog').waitFor({ state: 'visible' });
      assert.equal(new URL(page.url()).pathname, '/support');
      await page.locator('#inquiry-keep-writing').click();
      assert.equal(await page.locator('#inquiry-template').inputValue(), 'A new inquiry after confirmed query navigation');
    } finally { await context.close(); }
  });

  await check('SPA arrival: enhanced Back cancel or documented native fallback keeps history intact', async () => {
    const { context, page } = await fixture();
    try {
      await page.goto(`${base}/guides`, { waitUntil: 'networkidle' });
      const before = await state(page);
      await page.locator('.desktop-nav a[href="/support"]').click();
      await page.waitForURL(url => url.pathname === '/support');
      await dirty(page);
      const arrived = await state(page);
      assert.equal(arrived.length, before.length + 1, 'normal support arrival creates exactly one entry');
      assert.equal(arrived.activationDocument, before.activationDocument, 'support arrival really was an SPA transition');
      const firstBack = back(page);
      await page.waitForFunction(() => document.querySelector('#inquiry-leave-dialog')?.open || location.pathname !== '/support');
      const modal = page.locator('#inquiry-leave-dialog');
      if (!(await modal.isVisible())) {
        await firstBack;
        const after = await state(page);
        assert.equal(engine, 'webkit', 'Chromium must show the supported enhanced Back guard');
        assert.equal(new URL(after.url).pathname, '/guides', 'WebKit fallback follows the previous entry normally');
        assert.equal(after.length, arrived.length, 'unguarded traversal must not add dummy entries');
        limitations.push({ engine, kind: 'WebKit deliberately retains native SPA Back; custom confirmation covers clicked links and document exits', before: arrived, after });
        console.log(`LIMITATION ${engine}: SPA Back uses ordinary native traversal; custom history enhancement is unavailable`);
        return;
      }
      assert.equal(engine, 'chromium', 'WebKit must avoid its affected Navigation API cancellation path');
      const prompted = await state(page);
      assert.equal(prompted.url, arrived.url, 'blocked traversal keeps the original address');
      assert.equal(prompted.length, arrived.length, 'opening the guard creates no entry');
      const movement = prompted.events.filter(event => event.type === 'traverse').at(-1);
      assert.equal(movement?.sameDocument, true);
      assert.equal(movement?.cancelable, true);
      assert.equal(movement?.prevented, true);
      await page.locator('#inquiry-keep-writing').click();
      await firstBack;
      assert.equal(await page.locator('#inquiry-template').inputValue(), 'Unsent history guard fixture');
      assert.equal((await state(page)).length, arrived.length);
      const secondBack = back(page);
      await page.waitForFunction(() => document.querySelector('#inquiry-leave-dialog')?.open || location.pathname !== '/support');
      if (await modal.isVisible()) {
        await page.locator('#inquiry-keep-writing').click();
      } else {
        const after = await state(page);
        limitations.push({ engine, kind: 'Repeated SPA Back after cancellation is not cancelable', before: prompted, after });
        console.log(`LIMITATION ${engine}: repeated SPA Back after cancel was not blocked`);
      }
      await secondBack;
      const repeated = await state(page);
      assert.equal(repeated.length, arrived.length, 'repeated traversal creates no replacement/dummy entry');
      probes.push({ kind: 'SPA cancel and repeat', before, arrived, prompted, repeated });
    } finally { await context.close(); }
  });

  await check('SPA arrival: fresh first Back follows enhanced confirmation or native fallback exactly once', async () => {
    const { context, page } = await fixture();
    try {
      await page.goto(`${base}/guides`, { waitUntil: 'networkidle' });
      await page.locator('.desktop-nav a[href="/support"]').click();
      await page.waitForURL(url => url.pathname === '/support');
      await dirty(page);
      const arrived = await state(page);
      const firstBack = back(page);
      await page.waitForFunction(() => document.querySelector('#inquiry-leave-dialog')?.open || location.pathname !== '/support');
      const modal = page.locator('#inquiry-leave-dialog');
      if (!(await modal.isVisible())) {
        await firstBack;
        const after = await state(page);
        assert.equal(engine, 'webkit', 'Chromium must show the supported enhanced Back guard');
        assert.equal(new URL(after.url).pathname, '/guides', 'WebKit fallback visits the actual previous entry');
        assert.equal(after.length, arrived.length, 'fallback Back creates no replacement/dummy entry');
        probes.push({ kind: 'fresh SPA native fallback', arrived, after });
        return;
      }
      assert.equal(engine, 'chromium', 'WebKit must avoid its affected Navigation API cancellation path');
      await firstBack;
      await page.locator('#inquiry-leave-page').click();
      try { await page.waitForURL(url => url.pathname === '/guides'); }
      catch (error) { probes.push({ kind: 'SPA confirm failure', arrived, after: await state(page) }); throw error; }
      const confirmed = await state(page);
      assert.equal(confirmed.length, arrived.length, 'confirmation creates no replacement/dummy entry');
      const traversals = confirmed.events.filter(event => event.type === 'traverse');
      assert.equal(traversals.length, 2, 'one blocked attempt plus one allowed replay');
      assert.equal(traversals[0].prevented, true);
      assert.equal(traversals[1].prevented, false);
      probes.push({ kind: 'SPA confirm', arrived, confirmed });
    } finally { await context.close(); }
  });

  await check('same-document hash Back retains draft without a prompt or extra entry', async () => {
    const { context, page } = await fixture();
    try {
      await page.goto(`${base}/support#inquiry`, { waitUntil: 'networkidle' });
      await dirty(page);
      const initial = await state(page);
      await page.locator('a[href="#faq"]').click();
      await page.waitForURL(url => url.hash === '#faq');
      const anchored = await state(page);
      assert.equal(anchored.length, initial.length + 1, 'native hash link creates one expected entry');
      await back(page);
      await page.waitForURL(url => url.hash === '#inquiry');
      assert.equal(await page.locator('#inquiry-leave-dialog').isVisible(), false);
      assert.equal(await page.locator('#inquiry-template').inputValue(), 'Unsent history guard fixture');
      assert.equal((await state(page)).length, anchored.length);
      probes.push({ kind: 'hash Back', initial, anchored, restored: await state(page) });
    } finally { await context.close(); }
  });

  await check('document Back uses native confirmation and adds no history entries', async () => {
    const { context, page } = await fixture();
    try {
      await page.goto(`${base}/guides`, { waitUntil: 'networkidle' });
      await page.goto(`${base}/support`, { waitUntil: 'networkidle' });
      await dirty(page);
      const initial = await state(page);
      const prompts = [];
      let accept = false;
      page.on('dialog', async dialog => {
        prompts.push(dialog.type());
        if (accept) await dialog.accept(); else await dialog.dismiss();
      });
      await back(page);
      assert.deepEqual(prompts, ['beforeunload']);
      assert.equal(new URL(page.url()).pathname, '/support');
      assert.equal(await page.locator('#inquiry-template').inputValue(), 'Unsent history guard fixture');
      assert.equal((await state(page)).length, initial.length);
      accept = true;
      await back(page);
      await page.waitForURL(url => url.pathname === '/guides');
      assert.deepEqual(prompts, ['beforeunload', 'beforeunload']);
      assert.equal((await state(page)).length, initial.length);
      probes.push({ kind: 'document Back', initial, prompts, restored: await state(page) });
    } finally { await context.close(); }
  });
  assert.deepEqual(runtimeErrors, [], 'no browser runtime errors');
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify({ base, engine, cases, limitations, probes, runtimeErrors }, null, 2));
}

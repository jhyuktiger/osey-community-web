import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { chromium, type Browser, type Page } from 'playwright';

type Collector = { route: (pathname: string) => void; stop: () => void };
declare global { interface Window { usageTest: Collector; usageTestMarkBlocked: (event: Event) => void } }
let browser: Browser;
test.before(async () => { browser = await chromium.launch({ channel: process.env.TEST_BROWSER_CHANNEL || 'chrome', headless: true }); });
test.after(async () => { await browser?.close(); });

// Run the production collector in an actual DOM. All URLs are intercepted on
// loopback; these fixtures cannot send synthetic events to the public website.
async function fixture(options: { dnt?: string; gpc?: boolean; failure?: boolean } = {}) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const requests: { headers: Record<string, string>; body: string }[] = [];
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    assert.equal(url.origin, 'http://127.0.0.1:43129');
    if (url.pathname === '/api/usage') {
      requests.push({ headers: await route.request().allHeaders(), body: route.request().postData() ?? '' });
      await route.fulfill({ status: options.failure ? 503 : 204 });
    } else await route.fulfill({ contentType: 'text/html', body: '<html><body></body></html>' });
  });
  await page.goto('http://127.0.0.1:43129/en/academy/05?private=never-send');
  await page.evaluate(({ dnt, gpc }) => {
    Object.defineProperty(navigator, 'doNotTrack', { value: dnt, configurable: true });
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: gpc, configurable: true });
    Object.defineProperty(document, 'cookie', { get() { throw new Error('collector must not access cookies'); }, set() { throw new Error('collector must not write cookies'); } });
    for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { get() { throw new Error('collector must not access storage'); } });
  }, options);
  const source = ['../src/i18n/learning-path-context.ts', '../src/i18n/locales.ts', '../src/i18n/usage-events.ts', '../src/i18n/navigation-outcome.ts', '../src/i18n/usage-client.ts'].map(relative => stripTypeScriptTypes(readFileSync(new URL(relative, import.meta.url), 'utf8')).replace(/^import[^\n]+\n/gm, '').replace(/^export /gm, '')).join('\n');
  await page.addScriptTag({ content: source + '\nwindow.usageTest = createUsageCollector(); window.usageTestMarkBlocked = markNavigationBlocked;' });
  return { context, page, requests, events: () => requests.map(item => JSON.parse(item.body)) };
}
const settle = (page: Page) => page.waitForTimeout(75);

test('collector sends canonical route and whitelisted actions, without URL queries, draft text, referrer or cookie access', async () => {
  const f = await fixture();
  try {
    await f.page.evaluate(() => { window.usageTest.route(location.pathname); window.usageTest.route(location.pathname); });
    await f.page.locator('body').evaluate((body, html) => { body.innerHTML = html; }, `<button data-learning-topic="nodes" aria-pressed="false">Nodes</button><a href="/en/academy/03?from=private" data-learning-recommendation="ods:lesson:03">Learn</a><a href="https://www.youtube.com/watch?v=mBJbeowHO_I">YouTube</a><a href="mailto:private@example.test?body=secret-draft">Email</a><div class="reading-progress"><button aria-pressed="false">Read</button></div><a href="/en/support?inquiry=video-05#inquiry">Inquiry</a><a data-policy-source="node-benefits-2026-11" href="/sources/node-benefits-2026-11.webp">Source</a><div class="academy-video-navigation"><a href="/en/academy/03?from=private">Next video</a></div>`);
    await f.page.evaluate(() => {
      document.querySelector('[data-learning-topic]')!.addEventListener('click', event => (event.currentTarget as Element).setAttribute('aria-pressed', 'true'));
      document.querySelector('.reading-progress button')!.addEventListener('click', event => (event.currentTarget as Element).setAttribute('aria-pressed', 'true'));
      // Keep the fixture document open while exercising native anchor clicks.
      for (const anchor of document.querySelectorAll('a')) anchor.addEventListener('click', event => { if (!anchor.getAttribute('href')?.startsWith('mailto:')) event.preventDefault(); });
    });
    for (const selector of ['[data-learning-topic]', '[data-learning-recommendation]', 'a[href^="https:"]', '.reading-progress button', 'a[href*="#inquiry"]', '[data-policy-source]', '.academy-video-navigation a']) await f.page.locator(selector).click();
    await settle(f.page);
    assert.deepEqual(f.events(), [
      { event: 'page_view', target: '/academy/05', locale: 'en' },
      { event: 'learning_topic', target: 'nodes', locale: 'en' },
      { event: 'learning_link', target: 'ods:lesson:03', locale: 'en' },
      { event: 'youtube_open', target: 'mBJbeowHO_I', locale: 'en' },
      { event: 'read_mark', target: '05', locale: 'en' },
      { event: 'inquiry_open', target: 'form', locale: 'en' },
      { event: 'source_compare_open', target: 'node-benefits-2026-11', locale: 'en' },
      { event: 'next_lesson', target: '03', locale: 'en' },
    ]);
    assert.ok(f.requests.every(item => !item.headers.referer && !item.headers.cookie));
    assert.ok(f.requests.every(item => !/private|secret|draft|example\.test|\?/.test(item.body)));
  } finally { await f.context.close(); }
});

test('a committed topic URL counts once before its deferred pressed state renders', async () => {
  const f = await fixture();
  try {
    await f.page.evaluate(() => {
      history.replaceState(null, '', '/en/start');
      window.usageTest.route(location.pathname);
      document.body.innerHTML = '<button data-learning-topic="nodes" aria-pressed="false">Nodes</button>';
      document.querySelector('button')!.addEventListener('click', event => {
        history.pushState(null, '', '/en/start?topic=nodes#learning-interests');
        const button = event.currentTarget as Element;
        // Native Next history restoration commits the URL before React's transition.
        setTimeout(() => button.setAttribute('aria-pressed', 'true'), 100);
      });
    });
    await f.page.locator('button').click();
    await settle(f.page);
    assert.deepEqual(f.events().filter(item => item.event === 'learning_topic'), [{ event: 'learning_topic', target: 'nodes', locale: 'en' }]);
    await f.page.waitForFunction(() => document.querySelector('button')?.getAttribute('aria-pressed') === 'true');
    await f.page.locator('button').click(); await settle(f.page);
    assert.equal(f.events().filter(item => item.event === 'learning_topic').length, 1);
  } finally { await f.context.close(); }
});

test('uncommitted invalid and guarded topic choices stay excluded while DOM state is pending', async () => {
  const f = await fixture();
  try {
    for (const choice of [
      { href: '/en/start' },
      { href: '/en/start?topic=nodes&topic=nodes' },
      { href: '/en/start?topic=%ZZ' },
      { href: '/en/start?topic=ods' },
      { href: '/en/academy/05?topic=nodes' },
      { href: '/en/start?topic=nodes', blocked: true },
    ]) {
      await f.page.evaluate(({ href, blocked }) => {
        history.replaceState(null, '', '/en/start');
        window.usageTest.route(location.pathname);
        document.body.innerHTML = '<button data-learning-topic="nodes" aria-pressed="false">Nodes</button>';
        document.querySelector('button')!.addEventListener('click', event => {
          history.pushState(null, '', href);
          if (blocked) window.usageTestMarkBlocked(event);
        });
      }, choice);
      await f.page.locator('button').click(); await settle(f.page);
    }
    assert.deepEqual(f.events().filter(item => item.event === 'learning_topic'), []);
  } finally { await f.context.close(); }
});

test('DNT/GPC, disabled actions, undo-read, unknown targets and iframe loading never produce events', async () => {
  for (const options of [{ dnt: '1' }, { gpc: true }, {}]) {
    const f = await fixture(options);
    try {
      await f.page.locator('body').evaluate((body, html) => { body.innerHTML = html; }, '<button data-learning-topic="nodes" aria-pressed="true">Chosen</button><button data-learning-topic="private" aria-pressed="false">Unknown</button><div class="reading-progress"><button aria-pressed="true">Undo</button></div><a aria-disabled="true" href="mailto:private@example.test?body=draft">Disabled</a><iframe srcdoc="<p>embedded video</p>"></iframe>');
      if ('dnt' in options || 'gpc' in options) await f.page.evaluate(() => window.usageTest.route(location.pathname));
      for (const selector of ['[data-learning-topic="nodes"]', '[data-learning-topic="private"]', '.reading-progress button', 'a']) await f.page.locator(selector).click({ force: true });
      await settle(f.page);
      assert.deepEqual(f.events(), []);
    } finally { await f.context.close(); }
  }
});

test('a cancelled dirty inquiry click is excluded; an allowed replay and ordinary SPA cancellation each count once', async () => {
  const f = await fixture();
  try {
    await f.page.evaluate(() => {
      history.replaceState(null, '', '/en/support?inquiry=video-01#inquiry');
      window.usageTest.route(location.pathname);
      document.body.innerHTML = '<a id="other-inquiry" href="/en/support?inquiry=video-05#inquiry">Other context</a><a id="spa" data-learning-recommendation="nodes:lesson:05" href="/en/academy/05">Learn</a>';
      let dirty = true;
      document.addEventListener('click', event => {
        if ((event.target as Element).closest('#other-inquiry') && dirty) {
          window.usageTestMarkBlocked(event); event.preventDefault(); event.stopImmediatePropagation(); dirty = false;
        }
      }, true);
      // Next's legitimate preventDefault must not be confused with a guard.
      document.querySelectorAll('a').forEach(anchor => anchor.addEventListener('click', event => event.preventDefault()));
    });
    await f.page.locator('#other-inquiry').click();
    await settle(f.page);
    assert.deepEqual(f.events(), [{ event: 'page_view', target: '/support', locale: 'en' }]);
    await f.page.locator('#other-inquiry').click();
    await f.page.locator('#spa').click();
    await settle(f.page);
    assert.deepEqual(f.events().slice(1), [{ event: 'inquiry_open', target: 'form', locale: 'en' }, { event: 'learning_link', target: 'nodes:lesson:05', locale: 'en' }]);
  } finally { await f.context.close(); }
});

test('SPA route changes preserve locale without queries; repeated actions dedupe in memory and transport failure never retries', async () => {
  const f = await fixture({ failure: true });
  try {
    await f.page.evaluate(() => { window.usageTest.route(location.pathname); });
    await settle(f.page);
    await f.page.evaluate(() => { history.pushState(null, '', '/ja/nodes?private=never-send'); window.usageTest.route(location.pathname); });
    await settle(f.page);
    assert.equal(f.requests.length, 1, 'failed transport disables collection for the document without retries');
  } finally { await f.context.close(); }
  const healthy = await fixture();
  try {
    await healthy.page.evaluate(() => { window.usageTest.route(location.pathname); history.pushState(null, '', '/ja/nodes?private=never-send'); window.usageTest.route(location.pathname); window.usageTest.route(location.pathname); });
    await settle(healthy.page);
    assert.deepEqual(healthy.events(), [{ event: 'page_view', target: '/academy/05', locale: 'en' }, { event: 'page_view', target: '/nodes', locale: 'ja' }]);
    await healthy.page.evaluate(() => window.usageTest.stop());
    await healthy.page.evaluate(() => window.usageTest.route('/guides'));
    await settle(healthy.page);
    assert.equal(healthy.requests.length, 2);
  } finally { await healthy.context.close(); }
});

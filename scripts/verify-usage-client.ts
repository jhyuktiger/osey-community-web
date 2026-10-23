import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import type { Browser, Page } from 'playwright';
import { launchBrowser } from './browser-engine.mjs';

type Collector = { route: (pathname: string) => void; stop: () => void };
declare global { interface Window { usageTest: Collector; usageTestMarkBlocked: (event: Event) => void } }
let browser: Browser;
test.before(async () => { browser = await launchBrowser(); });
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
    // Publication order crosses from guide06's supplement to EP06 on guide02.
    // The reverse player link must not count as another forward lesson action.
    for (const [current, destination] of [
      ['/en/academy/06#video-05-1', '/en/academy/02?from=private#video-06'],
      ['/en/academy/02#video-06', '/en/academy/06?from=private#video-05-1'],
    ]) {
      await f.page.evaluate(({ current, destination }) => {
        history.replaceState(null, '', current);
        window.usageTest.route(location.pathname);
        document.body.innerHTML = '<div class="academy-video-navigation"><a>Continue video</a></div>';
        const anchor = document.querySelector('a')!;
        anchor.setAttribute('href', destination);
        anchor.addEventListener('click', event => event.preventDefault());
      }, { current, destination });
      await f.page.locator('.academy-video-navigation a').click();
      await settle(f.page);
    }
    assert.deepEqual(f.events().filter(item => item.event === 'next_lesson'), [
      { event: 'next_lesson', target: '03', locale: 'en' },
      { event: 'next_lesson', target: '02', locale: 'en' },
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


// Only the external YouTube SDK is doubled. The actual lifecycle helper,
// collector, DOM, privacy checks and first-party request serialization run here.
async function playbackFixture(options: Parameters<typeof fixture>[0] = {}) {
  const f = await fixture(options);
  await f.page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await f.page.route('https://www.youtube.com/iframe_api', route => route.abort());
  const helper = stripTypeScriptTypes(readFileSync(new URL('../src/i18n/youtube-player.ts', import.meta.url), 'utf8')).replace(/^import[^\n]+\n/gm, '').replace(/^export /gm, '');
  await f.page.addScriptTag({ content: helper + '\nwindow.connectPlayback = connectYouTubePlayback;' });
  await f.page.evaluate(() => {
    window.usageTest.route(location.pathname);
    document.body.innerHTML = '<div id="host"><iframe title="Public video" src="https://www.youtube-nocookie.com/embed/lgdE_U85d4I?enablejsapi=1&origin=http%3A%2F%2F127.0.0.1%3A43129"></iframe></div><a href="https://www.youtube.com/watch?v=lgdE_U85d4I">YouTube</a>';
    window.videoCallbacks = [];
    window.destroyedPlayers = 0;
    window.YT = { Player: class {
      constructor(iframe: HTMLIFrameElement, options: { events: { onStateChange: (event: { data: number }) => void } }) {
        window.videoCallbacks.push(options.events.onStateChange);
        this.iframe = iframe;
      }
      iframe: HTMLIFrameElement;
      destroy() { window.destroyedPlayers++; this.iframe.remove(); }
    } };
  });
  return f;
}

declare global { interface Window {
  connectPlayback: (iframe: HTMLIFrameElement, videoId: string) => () => void;
  stopPlayback: () => void;
  videoCallbacks: ((event: { data: number }) => void)[];
  destroyedPlayers: number;
} }

test('real player state starts once, completes only after play, and stays distinct from YouTube links', async () => {
  const f = await playbackFixture();
  try {
    await f.page.evaluate(() => {
      window.stopPlayback = window.connectPlayback(document.querySelector('iframe')!, 'lgdE_U85d4I');
    });
    await f.page.waitForFunction(() => window.videoCallbacks.length === 1);
    await f.page.evaluate(() => {
      const callback = window.videoCallbacks[0];
      for (const data of [-1, 5, 3, 0]) callback({ data });
    });
    await settle(f.page);
    assert.deepEqual(f.events().filter(item => item.event.startsWith('video_')), []);
    await f.page.evaluate(() => {
      const callback = window.videoCallbacks[0];
      for (const data of [1, 1, 2, 3, 1, 0, 0, 1, 0]) callback({ data });
      document.querySelector('a')!.addEventListener('click', event => event.preventDefault());
    });
    await f.page.locator('a').click();
    await settle(f.page);
    assert.deepEqual(f.events().slice(1), [
      { event: 'video_start', target: 'lgdE_U85d4I', locale: 'en' },
      { event: 'video_complete', target: 'lgdE_U85d4I', locale: 'en' },
      { event: 'youtube_open', target: 'lgdE_U85d4I', locale: 'en' },
    ]);
    assert.ok(f.requests.every(item => !item.headers.referer && !item.headers.cookie));
  } finally { await f.context.close(); }
});

test('player disposal destroys SDK resources, ignores late states and preserves a playable iframe for remounts', async () => {
  const f = await playbackFixture();
  try {
    await f.page.evaluate(() => { window.stopPlayback = window.connectPlayback(document.querySelector('iframe')!, 'lgdE_U85d4I'); });
    await f.page.waitForFunction(() => window.videoCallbacks.length === 1);
    await f.page.evaluate(() => { window.stopPlayback(); window.stopPlayback(); window.videoCallbacks[0]({ data: 1 }); window.videoCallbacks[0]({ data: 0 }); });
    assert.equal(await f.page.locator('#host iframe').count(), 1);
    assert.equal(await f.page.evaluate(() => window.destroyedPlayers), 1);
    await f.page.evaluate(() => { window.stopPlayback = window.connectPlayback(document.querySelector('iframe')!, 'lgdE_U85d4I'); });
    await f.page.waitForFunction(() => window.videoCallbacks.length === 2);
    await f.page.evaluate(() => { window.videoCallbacks[1]({ data: 1 }); window.videoCallbacks[1]({ data: 0 }); });
    await settle(f.page);
    assert.deepEqual(f.events().slice(1).map(item => item.event), ['video_start', 'video_complete']);
    await f.page.evaluate(() => { window.usageTest.stop(); window.videoCallbacks[1]({ data: 1 }); });
  } finally { await f.context.close(); }
});

test('DNT/GPC, hidden or offline playback and failed transport cannot bypass usage exclusions', async () => {
  for (const options of [{ dnt: '1' }, { dnt: 'yes' }, { gpc: true }, { failure: true }, {}]) {
    const f = await playbackFixture(options);
    try {
      if (!Object.keys(options).length) await f.page.evaluate(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }));
      await f.page.evaluate(() => { window.stopPlayback = window.connectPlayback(document.querySelector('iframe')!, 'lgdE_U85d4I'); });
      await settle(f.page);
      await f.page.evaluate(() => { for (const callback of window.videoCallbacks) { callback({ data: 1 }); callback({ data: 0 }); } });
      await settle(f.page);
      assert.deepEqual(f.events().filter(item => item.event.startsWith('video_')), []);
      if ('dnt' in options || 'gpc' in options) assert.equal(await f.page.evaluate(() => window.videoCallbacks.length), 0);
      assert.equal(await f.page.locator('iframe').count(), 1);
      assert.equal(await f.page.locator('a').getAttribute('href'), 'https://www.youtube.com/watch?v=lgdE_U85d4I');
    } finally { await f.context.close(); }
  }
  const hidden = await playbackFixture();
  try {
    await hidden.page.evaluate(() => Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }));
    await hidden.page.evaluate(() => { window.stopPlayback = window.connectPlayback(document.querySelector('iframe')!, 'lgdE_U85d4I'); });
    await hidden.page.waitForFunction(() => window.videoCallbacks.length === 1);
    await hidden.page.evaluate(() => { window.videoCallbacks[0]({ data: 1 }); window.videoCallbacks[0]({ data: 0 }); });
    await settle(hidden.page);
    assert.deepEqual(hidden.events().filter(item => item.event.startsWith('video_')), []);
  } finally { await hidden.context.close(); }
});

test('blocked API or unmount before API readiness leaves the basic iframe and external link usable', async () => {
  for (const cancel of [false, true]) {
    const f = await playbackFixture();
    try {
      await f.page.evaluate(cancel => {
        delete window.YT;
        window.stopPlayback = window.connectPlayback(document.querySelector('iframe')!, 'lgdE_U85d4I');
        if (cancel) window.stopPlayback();
      }, cancel);
      await settle(f.page);
      if (cancel) await f.page.evaluate(() => { window.onYouTubeIframeAPIReady?.(); });
      assert.equal(await f.page.locator('iframe').count(), 1);
      assert.equal(await f.page.locator('a').count(), 1);
      assert.deepEqual(f.events().filter(item => item.event.startsWith('video_')), []);
      assert.equal(await f.page.evaluate(() => window.videoCallbacks.length), 0);
    } finally { await f.context.close(); }
  }
});

test('one shared SDK load connects simultaneous videos after readiness without replaying disposed players', async () => {
  const f = await playbackFixture();
  let apiLoads = 0;
  try {
    await f.page.route('https://www.youtube.com/iframe_api', async route => {
      apiLoads++;
      await route.fulfill({ contentType: 'application/javascript', body: 'window.YT = window.delayedApi; window.onYouTubeIframeAPIReady();' });
    });
    await f.page.evaluate(() => {
      const host = document.querySelector('#host')!;
      const primary = document.querySelector('iframe')!;
      const second = primary.cloneNode(true) as HTMLIFrameElement;
      second.src = 'https://www.youtube-nocookie.com/embed/mBJbeowHO_I?enablejsapi=1&origin=http%3A%2F%2F127.0.0.1%3A43129';
      host.append(second);
      window.delayedApi = window.YT;
      delete window.YT;
      const dispose = window.connectPlayback(primary, 'lgdE_U85d4I');
      dispose();
      window.connectPlayback(primary, 'lgdE_U85d4I');
      window.connectPlayback(second, 'mBJbeowHO_I');
    });
    await f.page.waitForFunction(() => window.videoCallbacks.length === 2);
    await f.page.evaluate(() => { for (const callback of window.videoCallbacks) { callback({ data: 1 }); callback({ data: 0 }); } });
    await settle(f.page);
    assert.equal(apiLoads, 1);
    assert.deepEqual(f.events().slice(1), [
      { event: 'video_start', target: 'lgdE_U85d4I', locale: 'en' },
      { event: 'video_complete', target: 'lgdE_U85d4I', locale: 'en' },
      { event: 'video_start', target: 'mBJbeowHO_I', locale: 'en' },
      { event: 'video_complete', target: 'mBJbeowHO_I', locale: 'en' },
    ]);
    const origins = await f.page.locator('iframe').evaluateAll(frames => frames.map(frame => new URL((frame as HTMLIFrameElement).src).searchParams.get('origin')));
    assert.deepEqual(origins, ['http://127.0.0.1:43129', 'http://127.0.0.1:43129']);
  } finally { await f.context.close(); }
});

declare global { interface Window { delayedApi?: Window['YT'] } }

test('unconfigured or wrong-origin players remain untouched rather than weakening origin checks', async () => {
  const f = await playbackFixture();
  try {
    const sources = [
      'https://www.youtube-nocookie.com/embed/lgdE_U85d4I',
      'https://www.youtube-nocookie.com/embed/lgdE_U85d4I?enablejsapi=1&origin=https%3A%2F%2Felsewhere.test',
    ];
    for (const src of sources) {
      await f.page.evaluate(src => {
        const iframe = document.querySelector('iframe')!;
        iframe.src = src;
        window.stopPlayback = window.connectPlayback(iframe, 'lgdE_U85d4I');
      }, src);
      await settle(f.page);
      assert.equal(await f.page.locator('iframe').getAttribute('src'), src);
      assert.equal(await f.page.evaluate(() => window.videoCallbacks.length), 0);
    }
    assert.deepEqual(f.events().filter(item => item.event.startsWith('video_')), []);
  } finally { await f.context.close(); }
});

import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_REPORT_FILE || path.join(process.env.TEST_REPORT_DIR || 'test-results/browser-navigation', 'results.json'));
const browser = await launchBrowser();
const results = [];
const image = '/brand/osey-academy-ivory-v2.jpg?quiescence-fixture=1';

async function bounded(promise, description) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Timed out waiting for ${description}`)), 5000); })]); }
  finally { clearTimeout(timer); }
}

async function fixture() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const events = [], pageerrors = [], inflight = new Set();
  const note = (type, value = {}) => events.push({ type, ms: Date.now(), ...value });
  let release, upstreamReady, upstreamFailed, responseHandled;
  const released = new Promise(resolve => { release = resolve; });
  const upstream = new Promise((resolve, reject) => { upstreamReady = resolve; upstreamFailed = reject; });
  const handled = new Promise(resolve => { responseHandled = resolve; });
  page.on('request', request => { inflight.add(request); note('request', { url: request.url(), resource: request.resourceType(), inflight: inflight.size }); });
  page.on('requestfinished', request => { inflight.delete(request); note('finished', { url: request.url(), inflight: inflight.size }); });
  page.on('requestfailed', request => { inflight.delete(request); note('failed', { url: request.url(), failure: request.failure(), inflight: inflight.size }); });
  page.on('pageerror', error => { pageerrors.push(error.message); note('pageerror', { message: error.message, stack: error.stack }); });
  const listenerCounts = Object.fromEntries(['request', 'requestfinished', 'requestfailed'].map(event => [event, page.listenerCount(event)]));

  // Browser fetch, upstream bytes and navigation stay real. Only network delivery
  // is held so a resize-created response outlives the previous load-state event.
  await page.route(base + '/__webkit-quiescence-fixture', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="ko"><head><title>Network quiescence fixture</title></head><body><h1>Static fetch navigation fixture</h1><script>window.addEventListener('resize',()=>{if(!window.armed||window.started)return;window.started=true;fetch('${image}').then(response=>response.arrayBuffer()).then(()=>window.probeDone=true).catch(error=>window.probeError=String(error));});</script></body></html>` }));
  await page.route(base + image, async route => {
    try {
      const response = await route.fetch({ timeout: 5000 });
      const bytes = (await response.body()).length;
      note('real-upstream-response', { status: response.status(), contentType: response.headers()['content-type'], bytes });
      assert.equal(response.status(), 200);
      assert.match(response.headers()['content-type'], /^image\/jpeg(?:;|$)/);
      assert.ok(bytes > 0);
      upstreamReady();
      await released;
      await route.fulfill({ response });
      note('held-response-released');
    } catch (error) { upstreamFailed(error); note('held-response-route-error', { error: String(error) }); }
    finally { responseHandled(); }
  });
  return {
    context, page, events, pageerrors, inflight, note, release, handled, listenerCounts,
    async start() {
      await navigateDocument(page, base + '/__webkit-quiescence-fixture', { waitUntil: 'networkidle' });
      await page.evaluate(() => { window.armed = true; });
      await page.setViewportSize({ width: 1440, height: 844 });
      await bounded(upstream, 'the real resize-triggered image response');
    },
  };
}

async function check(name, run) {
  const current = await fixture();
  const result = { name, events: current.events, pageerrors: current.pageerrors, status: 'PENDING' };
  try {
    await current.start();
    await run(current, result);
    assert.deepEqual(current.pageerrors, [], 'browser pageerrors remain strict');
    result.status = 'PASS'; console.log(`PASS ${name}`);
  } catch (error) {
    result.status = 'FAIL'; result.message = error.message; result.stack = error.stack;
    process.exitCode = 1; console.error(`FAIL ${name}: ${error.message}`);
  } finally {
    current.release();
    try {
      await bounded(current.handled, 'held response cleanup');
      assert.deepEqual(current.pageerrors, [], 'late browser pageerrors remain strict');
    } catch (error) {
      result.status = 'FAIL'; result.cleanupError = error.message;
      process.exitCode = 1; console.error(`FAIL ${name} cleanup: ${error.message}`);
    }
    await current.context.close();
    results.push(result);
  }
}

try {
  await check('fixture replacement preserves the real pending response and 500ms quiet', async (current, result) => {
    const { page, note, inflight, release, handled, events } = current;
    const goto = page.goto.bind(page);
    page.goto = (...args) => { note('helper-goto-enter', { destination: args[0], inflight: [...inflight].map(request => request.url()) }); return goto(...args); };
    const timer = setTimeout(() => { note('release-test-network'); release(); }, 300);
    try { await navigateDocument(page, base + '/search?q=node', { waitUntil: 'networkidle' }); }
    finally { clearTimeout(timer); release(); }
    await bounded(handled, 'real response delivery');
    const entered = events.find(event => event.type === 'helper-goto-enter');
    result.navigationStartedWithInflight = entered.inflight.length;
    assert.equal(entered.inflight.length, 0, 'fixture setup must wait until the actual pending response finishes');
    const finished = events.find(event => event.type === 'finished' && event.url === base + image);
    assert.ok(finished, 'the real response must finish without being canceled by replacement');
    result.quietMs = entered.ms - finished.ms;
    assert.ok(result.quietMs >= 500, 'replacement must observe 500ms quiet after the final response');
  });
  await check('a stalled response fails within the bound and identifies its pending URL', async ({ page }, result) => {
    const started = Date.now();
    await assert.rejects(navigateDocument(page, base + '/search?q=node', { waitUntil: 'networkidle' }), error => {
      result.timeoutMs = Date.now() - started;
      result.expectedError = error.message;
      assert.match(error.message, /did not settle within 5000ms/);
      assert.ok(error.message.includes(image), 'the blocked response URL is actionable');
      return true;
    });
    assert.equal(page.url(), base + '/__webkit-quiescence-fixture', 'the helper must not navigate through a stalled fixture');
  });
  await check('explicit preparation preserves the actual native reload interaction', async ({ page, events, release }, result) => {
    const timer = setTimeout(release, 300);
    try {
      await waitForDocumentRequests(page);
      const preparedAt = Date.now();
      const finished = events.find(event => event.type === 'finished' && event.url === base + image);
      assert.ok(finished, 'the pending response must complete before native reload');
      result.quietMs = preparedAt - finished.ms;
      assert.ok(result.quietMs >= 500);
      const response = await page.reload({ waitUntil: 'networkidle' });
      assert.equal(response.status(), 200);
      assert.equal(page.url(), base + '/__webkit-quiescence-fixture');
      assert.equal(await page.getByRole('heading').textContent(), 'Static fetch navigation fixture');
    } finally { clearTimeout(timer); release(); }
  });
  await check('closing a pending page rejects promptly and removes tracker listeners', async ({ page, listenerCounts }, result) => {
    const navigation = navigateDocument(page, base + '/search?q=node', { waitUntil: 'networkidle' });
    const rejection = assert.rejects(navigation, /Page closed while waiting for current browser requests/);
    await page.evaluate(() => document.title);
    const started = Date.now();
    await page.close(); await rejection;
    result.closeRejectionMs = Date.now() - started;
    result.listenerCounts = Object.fromEntries(Object.keys(listenerCounts).map(event => [event, page.listenerCount(event)]));
    for (const [event, count] of Object.entries(listenerCounts)) assert.ok(page.listenerCount(event) <= count, `${event} tracker listener must be removed`);
  });
} finally {
  await browser.close();
  await fs.mkdir(path.dirname(output), { recursive: true });
  await fs.writeFile(output, JSON.stringify({ base, engine: browser.version(), results }, null, 2));
}

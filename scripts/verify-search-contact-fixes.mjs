import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { learningPathLabels } from '../src/i18n/learning-path-labels.ts';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { revealInquirySubject } from './inquiry-fixture.mjs';

const publicReadOnly = process.env.TEST_PUBLIC === '1';
const base = (process.env.TEST_BASE_URL || (publicReadOnly ? 'https://osey.app' : 'http://127.0.0.1:7582')).replace(/\/$/u, '');
const origin = new URL(base).origin;
if (publicReadOnly) {
  assert.equal(origin, 'https://osey.app', 'Public read-only mode only targets the authorized OSEY site');
  assert.equal(new URL(base).pathname, '/', 'Public base is the canonical site root');
} else assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname), 'Active draft fixtures require loopback');
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || fileURLToPath(new URL(`../test-results/search-contact-fixes-2026-11-05/${publicReadOnly ? 'public' : 'qa'}/`, import.meta.url)), engine);
const locales = (process.env.TEST_LOCALES || (publicReadOnly ? 'ko,en' : 'ko,en,zh-CN,ja,es,id,vi')).split(',').filter(Boolean);
assert.ok(locales.every(locale => ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'].includes(locale)));
assert.ok(!publicReadOnly || locales.every(locale => ['ko', 'en'].includes(locale)), 'Bounded public smoke covers KO/EN');
const query = 'zzosey7391 &? # / 😀';
const manual = { subject: 'private-search-contact-fixture subject & ?', body: 'private-search-contact-fixture authored question 😀', situation: 'private-search-contact-fixture manual situation' };
const readingKey = 'odyssey-osey-reading-progress-v1', savedKey = 'odyssey-osey-saved-guides-v1';
const expectedState = { [readingKey]: '["01","02"]', [savedKey]: '["node-basics"]' };
const report = { base, engine, publicReadOnly, date: new Date().toISOString(), results: [], measurements: [], screenshots: [], errors: [], privacy: [], limits: [`${publicReadOnly ? 'Public site' : 'Loopback'} browser viewport emulation, not physical-device or native-reader research.`, 'Temporary browser profile only. Public mode skips authored drafts, clipboard actions and active metadata fixtures.', 'No email launch, external clipboard write, service mutation, media playback, MCP review or Claude Code review.'] };
let activeCase = 'setup', failedScreenshots = 0;
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
report.browserVersion = browser.version();
const local = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const storedMarks = page => page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), [readingKey, savedKey]);
const mailBody = async page => new URL(await page.locator('#inquiry a[href^="mailto:"]').first().getAttribute('href')).searchParams.get('body').replaceAll('\r\n', '\n');

function blockReason(url, request) {
  if (!['GET', 'HEAD'].includes(request.method())) return 'mutation';
  if (/\/api(?:\/|$)|^\/cdn-cgi\//u.test(url.pathname)) return 'API-or-telemetry';
  if (url.origin !== origin || request.resourceType() === 'media' || /\.pdf$/iu.test(url.pathname)) return 'external-or-media';
  return null;
}

async function check(name, width, theme, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  activeCase = name;
  const context = await browser.newContext({
    viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: false,
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
    storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries({ ...expectedState, 'odyssey-concept-theme': theme }).map(([name, value]) => ({ name, value })) }] },
  });
  context.setDefaultTimeout(8000);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    navigator.sendBeacon = () => false;
    window.searchContactQA = { copies: [], emails: [] };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async value => window.searchContactQA.copies.push(value) } });
    // Inspect mailto attributes without ever handing them to an external app.
    window.addEventListener('click', event => {
      const link = event.target.closest?.('a[href^="mailto:"]');
      if (link) { window.searchContactQA.emails.push(link.href); event.preventDefault(); }
    }, true);
  });
  const outgoing = [], blocked = [], errors = [];
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), reason = blockReason(url, request);
    if (reason) { blocked.push({ url: url.href, method: request.method(), resource: request.resourceType(), reason }); return route.abort('blockedbyclient'); }
    const headers = await request.allHeaders();
    outgoing.push({ url: url.href, method: request.method(), dnt: headers.dnt, gpc: headers['sec-gpc'] });
    return route.continue();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ case: name, kind: 'runtime', message: error.stack }));
  page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push({ case: name, kind: 'HTTP', url: response.url(), status: response.status() }); });
  let detail, failure;
  try { detail = await run(page); }
  catch (error) {
    failure = error;
    if (failedScreenshots++ < 4) await capture(page, `failure-${failedScreenshots}`).catch(() => {});
  } finally {
    try {
      await waitForDocumentRequests(page);
      const privacy = await page.evaluate(() => ({ dnt: navigator.doNotTrack, gpc: navigator.globalPrivacyControl, emails: searchContactQA.emails.length }));
      report.privacy.push({ case: name, width, theme, ...privacy, outgoingRequests: outgoing.length, blocked });
      assert.deepEqual(privacy, { dnt: '1', gpc: true, emails: 0 });
      assert.ok(outgoing.length, 'First-party document was requested');
      assert.deepEqual(outgoing.filter(request => request.dnt !== '1' || request.gpc !== '1'), [], 'Privacy headers accompany all outgoing requests');
      assert.ok(outgoing.every(request => !request.url.includes('private-search-contact-fixture')), 'Manual inquiry never enters a network URL');
      assert.deepEqual(await storedMarks(page), expectedState, 'Reading and saved-guide marks survive the focused flows');
      const persisted = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
      assert.doesNotMatch(persisted, /private-search-contact-fixture/u, 'Authored inquiry is not serialized in browser storage');
      report.errors.push(...errors);
      assert.deepEqual(errors, [], 'No runtime or first-party HTTP errors');
    } catch (error) { failure ||= error; }
    await context.close();
  }
  report.results.push({ name, width, theme, status: failure ? 'FAIL' : 'PASS', ...(failure ? { message: failure.stack } : { detail }) });
  if (failure) process.exitCode = 1;
  console.log(`${failure ? 'FAIL' : 'PASS'} ${name}${failure ? ': ' + failure.message : ''}`);
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n');
}

async function go(page, locale, route) {
  const url = base + local(locale, route);
  await assertDocumentResponse(await navigateDocument(page, url, { waitUntil: 'networkidle' }), url);
  await page.waitForFunction(() => !document.querySelector('.global-search-toggle')?.disabled);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}

async function inquiryReady(page) { await page.locator('#inquiry-topic:not(:disabled)').waitFor(); }
async function noOverflow(page, stage, selector = '[data-inquiry-context]') {
  const geometry = await page.locator(selector).evaluateAll(elements => ({
    viewport: innerWidth, documentWidth: document.documentElement.scrollWidth,
    elements: elements.map(element => { const box = element.getBoundingClientRect(); return { x: box.x, right: box.right, width: box.width, clientWidth: element.clientWidth, scrollWidth: element.scrollWidth }; }),
  }));
  report.measurements.push({ case: activeCase, stage, url: page.url(), ...geometry });
  assert.ok(geometry.documentWidth <= geometry.viewport + 1, `${stage}: no horizontal page overflow`);
  for (const element of geometry.elements) assert.ok(element.x >= -1 && element.right <= geometry.viewport + 1 && element.scrollWidth <= element.clientWidth + 1, `${stage}: reference content fits`);
}
async function capture(page, name, selector) {
  if (process.env.TEST_SCREENSHOTS === '0') return;
  const target = path.join(output, `${activeCase.replace(/[^a-zA-Z0-9-]/gu, '-')}-${name}.png`);
  if (selector) { const element = page.locator(selector).first(); await element.scrollIntoViewIfNeeded(); await waitForDocumentRequests(page); await element.screenshot({ path: target, animations: 'disabled' }); }
  else await page.screenshot({ path: target, animations: 'disabled' });
  report.screenshots.push({ case: activeCase, url: page.url(), path: target });
}
async function back(page) { await waitForDocumentRequests(page); await page.goBack({ waitUntil: 'networkidle' }); await waitForDocumentRequests(page); }
async function fields(page) { return { subject: await page.locator('#inquiry-subject').inputValue(), body: await page.locator('#inquiry-template').inputValue(), situation: await page.locator('#inquiry-situation').inputValue() }; }
async function assertQueryReference(page, locale, value) {
  await inquiryReady(page);
  const card = page.locator('[data-inquiry-context]'); await card.waitFor();
  assert.ok((await card.locator('summary').innerText()).includes(value), 'Search query is visibly identified as a reference');
  assert.equal(await page.locator('#inquiry-template').inputValue(), '', 'Query metadata does not fill the user-authored body');
  const returnLink = card.locator('[data-inquiry-reference-link]');
  const destination = new URL(await returnLink.getAttribute('href'), origin);
  assert.equal(destination.pathname, local(locale, '/search'));
  assert.equal(destination.searchParams.get('q'), value);
  assert.deepEqual([...destination.searchParams.keys()], ['q']);
  assert.ok((await mailBody(page)).includes(value), 'Prepared email includes the identified search query');
  const removeBounds = await card.locator('[data-inquiry-context-remove]').boundingBox();
  assert.ok(removeBounds.width >= 44 && removeBounds.height >= 44, 'Reference removal retains a44px target');
  if (locale !== 'ko') assert.doesNotMatch(await card.innerText(), /[가-힣]/u, 'Reference UI is localized');
  await noOverflow(page, 'search-query-reference');
}

async function basicFlow(page, locale, width, theme) {
  await go(page, locale, `/search?q=${encodeURIComponent(query)}`);
  const actions = page.locator('[data-search-empty-actions]'); await actions.waitFor();
  const inquiry = actions.locator('a').nth(1), href = new URL(await inquiry.getAttribute('href'), origin);
  assert.equal(href.pathname, local(locale, '/support')); assert.equal(href.hash, '#inquiry');
  assert.equal(href.searchParams.get('inquiry_q'), query); assert.deepEqual([...href.searchParams.keys()], ['inquiry_q']);
  if (locale === 'ko' && width === 390) { await inquiry.focus(); await pressKey(page, 'Enter'); } else await inquiry.click();
  await page.waitForURL(url => url.pathname === local(locale, '/support') && url.searchParams.get('inquiry_q') === query);
  await assertQueryReference(page, locale, query);
  if ((locale === 'ko' && width === 390) || (locale === 'en' && theme === 'dark')) await capture(page, 'query-reference', '[data-inquiry-context]');
  await back(page);
  await page.waitForFunction(expected => document.querySelector('#search-page-query')?.value === expected, query);
  assert.equal(new URL(page.url()).pathname, local(locale, '/search'));
  await actions.waitFor();

  await go(page, locale, '/guides/node-basics?learning=nodes#section-2');
  const navigation = page.locator('[data-learning-path="nodes"]'); await navigation.waitFor();
  assert.ok((await navigation.innerText()).includes(learningPathLabels[locale].step(2, 3)));
  const entry = page.locator('a[href*="inquiry=guide-node-basics"]').first();
  await page.waitForFunction(() => document.querySelector('a[href*="inquiry=guide-node-basics"]')?.getAttribute('href')?.includes('inquiry_anchor=section-2'));
  const entryUrl = new URL(await entry.getAttribute('href'), origin);
  assert.equal(entryUrl.searchParams.get('inquiry_learning'), 'nodes'); assert.equal(entryUrl.searchParams.get('inquiry_anchor'), 'section-2');
  await entry.click();
  await page.waitForURL(url => url.pathname === local(locale, '/support') && url.searchParams.get('inquiry') === 'guide-node-basics');
  await inquiryReady(page);
  const reference = page.locator('[data-inquiry-context]'); await reference.waitFor();
  const canonical = `https://osey.app${local(locale, '/guides/node-basics')}`;
  const message = await mailBody(page);
  assert.ok(message.includes(canonical)); assert.doesNotMatch(message, /learning=|section-2|inquiry_/u, 'Prepared source remains canonical');
  if (!publicReadOnly && ((locale === 'ko' && width === 390) || (locale === 'en' && width === 1440))) {
    const original = await fields(page);
    await revealInquirySubject(page); await page.locator('#inquiry-subject').fill(manual.subject);
    await page.locator('#inquiry-template').fill(manual.body);
    await page.locator('#inquiry-situation-details > summary').click(); await page.locator('#inquiry-situation').fill(manual.situation);
    await page.locator('#inquiry .copy-feedback-button').click();
    await page.waitForFunction(() => searchContactQA.copies.length === 1);
    const copied = await page.evaluate(() => searchContactQA.copies[0]);
    assert.ok(copied.includes(canonical) && copied.includes(manual.body));
    assert.doesNotMatch(copied, /learning=|section-2|inquiry_/u, 'Copied source remains canonical');
    for (const section of ['section-1', 'section-2']) {
      await page.evaluate(section => {
        const url = new URL(location.href); url.searchParams.set('inquiry_anchor', section);
        history.replaceState({ ...history.state, returnFreshnessFixture: true }, '', url.pathname + url.search + url.hash);
        dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
      }, section);
      await page.waitForFunction(section => document.querySelector('[data-inquiry-reference-link]')?.getAttribute('href')?.endsWith('#' + section), section);
      assert.deepEqual(await fields(page), manual, 'Same-reference return metadata refresh preserves every manual field');
      assert.equal(await page.locator('#inquiry-leave-dialog').isVisible(), false);
    }
    await page.locator('#inquiry-subject').fill(original.subject);
    await page.locator('#inquiry-template').fill(original.body);
    await page.locator('#inquiry-situation').fill(original.situation);
    await page.locator('#inquiry-subject-details > summary').click();
    await page.locator('#inquiry-situation-details > summary').click();
  }
  const returnLink = reference.locator('[data-inquiry-reference-link]');
  assert.equal(await returnLink.getAttribute('href'), local(locale, '/guides/node-basics?learning=nodes#section-2'));
  await reference.locator('summary').click();
  await noOverflow(page, 'guide-reference-expanded');
  if (locale === 'vi' && width === 390 || publicReadOnly && locale === 'ko' && width === 390) await capture(page, 'learning-reference', '[data-inquiry-context]');
  await returnLink.click();
  await page.waitForURL(url => url.pathname === local(locale, '/guides/node-basics') && url.searchParams.get('learning') === 'nodes' && url.hash === '#section-2');
  await navigation.waitFor();
  assert.ok((await navigation.innerText()).includes(learningPathLabels[locale].step(2, 3)), 'Return restores2/3 and selected topic');
  const next = navigation.locator('[data-learning-path-next]');
  assert.equal(await next.getAttribute('href'), local(locale, '/guides/node-conditions?learning=nodes'));
  await next.click();
  await page.waitForURL(url => url.pathname === local(locale, '/guides/node-conditions') && url.searchParams.get('learning') === 'nodes');
  await navigation.waitFor();
  assert.ok((await navigation.innerText()).includes(learningPathLabels[locale].step(3, 3)), 'Next advances to3/3');
  assert.equal(await navigation.locator('[data-learning-path-terminal]').count(), 1);
  await noOverflow(page, 'learning-next', '[data-learning-path="nodes"]');
  if (theme === 'dark') assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  return { queryVisible: true, searchBackRestored: true, canonicalSource: canonical, learningReturn: 'nodes2/3#section-2', next: 'nodes3/3' };
}

async function editableFlow(page, locale) {
  await go(page, locale, '/support#inquiry'); await inquiryReady(page);
  const pristine = await fields(page);
  await revealInquirySubject(page); await page.locator('#inquiry-subject').fill(manual.subject);
  await page.locator('#inquiry-template').fill(manual.body);
  await page.locator('#inquiry-situation-details > summary').click(); await page.locator('#inquiry-situation').fill(manual.situation);
  const topic = await page.locator('#inquiry-topic').inputValue();
  await page.locator('.global-search-toggle').click(); await page.locator('#global-search-input').fill(query);
  const actions = page.locator('#global-search-dialog [data-search-empty-actions]'); await actions.waitFor();
  await actions.locator('a').nth(1).click();
  await page.waitForURL(url => url.searchParams.get('inquiry_q') === query);
  await page.locator('[data-inquiry-context]').waitFor();
  assert.equal(await page.locator('#global-search-dialog').isVisible(), false, 'Accepted metadata handoff closes global search');
  assert.equal(await page.locator('#inquiry-leave-dialog').isVisible(), false, 'Metadata attachment does not discard an active draft');
  assert.deepEqual(await fields(page), manual); assert.equal(await page.locator('#inquiry-topic').inputValue(), topic);
  assert.ok((await page.locator('[data-inquiry-context] summary').innerText()).includes(query));
  assert.equal(await page.locator('#inquiry-subject-details').getAttribute('open'), '');
  assert.equal(await page.locator('#inquiry-situation-details').getAttribute('open'), '');
  const before = page.url();
  await page.locator('header a.brand').click(); await page.locator('#inquiry-leave-dialog[open]').waitFor();
  await page.locator('#inquiry-keep-writing').click();
  assert.equal(page.url(), before); assert.deepEqual(await fields(page), manual);
  const composed = await mailBody(page);
  assert.ok(composed.includes(manual.body) && composed.includes(manual.situation) && composed.includes(query));
  await page.locator('#inquiry .copy-feedback-button').click();
  await page.waitForFunction(() => searchContactQA.copies.length === 1);
  const copy = await page.evaluate(() => searchContactQA.copies[0]);
  assert.ok(copy.includes(manual.subject) && copy.includes(manual.body) && copy.includes(query), 'Copy uses an in-memory clipboard stub');
  await page.evaluate(() => { const url = new URL(location.href); url.searchParams.set('from', 'qa-local'); history.replaceState({ ...history.state, searchContactFixture: 'preserved' }, '', url.pathname + url.search + url.hash); });
  const historyLength = await page.evaluate(() => history.length);
  await page.locator('[data-inquiry-context-remove]').focus(); await pressKey(page, 'Enter');
  await page.locator('[data-inquiry-context]').waitFor({ state: 'hidden' });
  assert.deepEqual(await fields(page), manual);
  const removed = new URL(page.url());
  for (const key of ['inquiry', 'inquiry_q', 'inquiry_learning', 'inquiry_anchor']) assert.equal(removed.searchParams.has(key), false);
  assert.equal(removed.searchParams.get('from'), 'qa-local');
  assert.equal(await page.evaluate(() => history.length), historyLength);
  assert.equal(await page.evaluate(() => history.state.searchContactFixture), 'preserved');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'inquiry-topic');
  assert.ok(!(await mailBody(page)).includes(query), 'Excluded query is absent from prepared email');
  await page.locator('a[href="#faq"]').first().click(); await page.waitForURL(url => url.hash === '#faq');
  await back(page); await page.waitForURL(url => url.hash === '#inquiry');
  assert.equal(await page.locator('[data-inquiry-context]').count(), 0, 'Hash Back does not resurrect an excluded query');
  assert.deepEqual(await fields(page), manual);
  assert.equal(await page.locator('#inquiry-leave-dialog').isVisible(), false);
  await noOverflow(page, 'manual-draft-after-removal', '.inquiry-template');
  if (locale === 'ko') {
    await page.locator('#inquiry-subject').fill(pristine.subject);
    await page.locator('#inquiry-template').fill(pristine.body);
    await page.locator('#inquiry-situation').fill(pristine.situation);
    await go(page, locale, '/staking?period=360#staking-selection-title');
    await page.waitForFunction(() => document.querySelector('input[name="staking-period"]:checked')?.value === '360');
    const selectionEntry = page.locator('[data-selection-inquiry="staking"]');
    await selectionEntry.waitFor();
    assert.equal(await selectionEntry.getAttribute('href'), '/support?inquiry=staking-360#inquiry');
    await selectionEntry.click();
    await page.waitForURL(url => url.pathname === '/support' && url.searchParams.get('inquiry') === 'staking-360');
    await inquiryReady(page); await page.locator('[data-inquiry-context]').waitFor();
    assert.ok((await page.locator('[data-inquiry-context] summary').innerText()).includes('360'));
    await page.locator('[data-inquiry-context-remove]').click();
    await page.locator('[data-inquiry-context]').waitFor({ state: 'hidden' });
    await back(page);
    await page.waitForURL(url => url.pathname === '/staking' && url.searchParams.get('period') === '360');
    await selectionEntry.waitFor(); await selectionEntry.click();
    await page.waitForURL(url => url.pathname === '/support' && url.searchParams.get('inquiry') === 'staking-360');
    await inquiryReady(page); await page.locator('[data-inquiry-context]').waitFor();
    assert.ok((await page.locator('[data-inquiry-context] summary').innerText()).includes('360'), 'Explicit legacy staking re-entry restores the requested reference');
    assert.ok((await mailBody(page)).includes('period=360'));
  }
  return { modalDraftPreserved: true, leaveGuardRetained: true, inMemoryCopyChecked: true, referenceRemovalPreservesDraftAndHistory: true, ...(locale === 'ko' ? { legacyStakingExplicitReentry: true } : {}) };
}

try {
  for (const locale of locales) {
    for (const width of [390, 1440]) await check(`${locale}-${width}-light-search-learning`, width, 'light', page => basicFlow(page, locale, width, 'light'));
    if (!publicReadOnly && ['ko', 'en'].includes(locale)) await check(`${locale}-320-dark-search-learning`, 320, 'dark', page => basicFlow(page, locale, 320, 'dark'));
  }
  for (const locale of publicReadOnly ? [] : ['ko', 'en'].filter(value => locales.includes(value))) {
    const width = locale === 'ko' ? 390 : 1440;
    await check(`${locale}-${width}-editable-modal-removal`, width, 'light', page => editableFlow(page, locale));
  }
  assert.ok(report.results.length, 'At least one selected check ran');
} finally {
  await browser.close();
  report.counts = { passed: report.results.filter(result => result.status === 'PASS').length, failed: report.results.filter(result => result.status === 'FAIL').length, runtimeOrHttpErrors: report.errors.length, screenshots: report.screenshots.length };
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report.counts));
}

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { revealInquirySubject } from './inquiry-fixture.mjs';

// Focused acceptance checks for approved recommendations 4–5. The only
// transport fixture is YouTube; documents, assets, scripts and the shared
// five-second browser request deadline remain real. Valid mailto links are
// decoded for inspection, never launched or sent.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/, '');
const output = path.resolve(process.env.TEST_REPORT_DIR || process.env.TEST_SCREENSHOT_DIR || 'test-results/node-summary-video-inquiry');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',').filter(Boolean);
const widths = (process.env.TEST_WIDTHS || '320,390,1440').split(',').map(Number);
const supportedLocales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'];
assert.ok(locales.length && locales.every(locale => supportedLocales.includes(locale)), 'TEST_LOCALES must contain supported page editions');
assert.ok(widths.length && widths.every(width => Number.isInteger(width) && width >= 320), 'TEST_WIDTHS must contain viewport widths of at least 320px');
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const translated = (locale, source) => locale === 'ko' ? source : dictionaries[locale][source] ?? source;
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const source = '/sources/odyssey-node-benefits-notice-2026-10-16.png';
const videos = {
  '01': { embed: 'https://www.youtube-nocookie.com/embed/lgdE_U85d4I', watch: 'https://www.youtube.com/watch?v=lgdE_U85d4I', referenceUrl: 'https://www.youtube.com/shorts/lgdE_U85d4I', episode: 'EP.01' },
  '05': { embed: 'https://www.youtube-nocookie.com/embed/ZnJChR1Oc10', watch: 'https://www.youtube.com/watch?v=ZnJChR1Oc10', referenceUrl: 'https://www.youtube.com/shorts/ZnJChR1Oc10', episode: 'EP.02' },
};
const readingKey = 'odyssey-osey-reading-progress-v1';
const savedKey = 'odyssey-osey-saved-guides-v1';
const privateMarker = 'node-inquiry-private-fixture';
const draft = { subject: `${privateMarker} custom subject 📨 & ?`, body: `${privateMarker} my own question 📨 & ?`, situation: `${privateMarker} my own steps and time` };
const results = [], measurements = [], errors = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try {
    const detail = await run();
    results.push({ name, status: 'PASS', detail });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack });
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

async function fixture(width, options = {}) {
  const context = await browser.newContext({
    viewport: { width, height: 900 }, reducedMotion: 'reduce', ...options,
    storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: [
      { name: readingKey, value: '["01"]' }, { name: savedKey, value: '["node-basics"]' },
    ] }] },
  });
  context.setDefaultTimeout(5000);
  await context.route('https://www.youtube-nocookie.com/embed/*', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Player transport fixture</title><body>Player</body></html>',
  }));
  await context.addInitScript(() => {
    window.__nodeInquiryCheck = { mailAttempts: [] };
    // Only the empty-draft validation is clicked. This final event listener
    // prevents an OS email app even if validation regresses, while recording
    // whether the application itself already prevented the click.
    window.addEventListener('click', event => {
      const anchor = event.target.closest?.('a[href^="mailto:"]');
      if (!anchor) return;
      window.__nodeInquiryCheck.mailAttempts.push({ href: anchor.href, prevented: event.defaultPrevented });
      event.preventDefault();
    });
  });
  const page = await context.newPage();
  const requests = [];
  page.on('request', request => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400) errors.push({ url: response.url(), status: response.status() });
  });
  return { context, page, requests };
}

async function go(page, locale, route) {
  const pathname = routeFor(locale, route);
  await assertDocumentResponse(await navigateDocument(page, base + pathname, { waitUntil: 'networkidle' }), pathname);
  await waitForDocumentRequests(page);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}

async function closeFixture(context, page) {
  try { await waitForDocumentRequests(page); } finally { await context.close(); }
}

async function noOverflow(page, label) {
  const geometry = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth }));
  assert.ok(geometry.documentWidth <= geometry.width + 1, `${label} fits the viewport: ${JSON.stringify(geometry)}`);
  return geometry;
}

async function learningState(page) {
  return page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), [readingKey, savedKey]);
}

async function verifyVideo(page, locale, id) {
  const expected = videos[id];
  const iframe = page.locator('.youtube-player iframe');
  assert.equal(await iframe.count(), 1, 'A published video loads its player immediately');
  assert.equal(await iframe.getAttribute('src'), expected.embed);
  const title = await iframe.getAttribute('title');
  assert.ok(title.includes(expected.episode), 'The actual publication episode is retained');
  assert.equal(new URL(await iframe.getAttribute('src')).searchParams.has('autoplay'), false);
  assert.equal((await iframe.getAttribute('allow')).split(';').some(value => value.trim() === 'autoplay'), false);
  assert.equal(await page.locator(`a[href="${expected.watch}"]`).count(), 1);
  assert.equal(await page.locator('#video-original-language').getAttribute('data-media-language'), 'ko');
  const bounds = await iframe.boundingBox();
  assert.ok(Math.abs(bounds.width / bounds.height - 9 / 16) < 0.02, 'The original portrait aspect ratio is retained');
  const inquiry = page.locator('[data-video-inquiry]');
  assert.equal(await inquiry.count(), 1, 'Published video exposes one inquiry CTA');
  assert.equal(await inquiry.getAttribute('href'), routeFor(locale, `/support?inquiry=video-${id}#inquiry`));
  assert.ok((await inquiry.boundingBox()).height >= 44, 'Video inquiry keeps a 44px touch target');
  return title;
}

async function verifySummary(page, locale, width, { keyboard = true, screenshot = true } = {}) {
  const summary = page.locator('[data-node-learning-summary]');
  assert.equal(await summary.count(), 1, 'Guide 05 has one structured node summary');
  const text = await summary.innerText();
  for (const name of ['Explorer', 'Warrior', 'Sage', 'Captain']) assert.ok(text.includes(name), `${name} remains visible`);
  assert.equal(await summary.locator('details').count(), 0, 'Critical summary information requires no expansion');
  const policy = summary.locator('[data-node-policy-change]');
  assert.equal(await policy.count(), 1);
  assert.equal(await policy.locator('time[datetime="2026-11-01"]').innerText(), '2026.11.01');
  const rows = policy.locator('li');
  assert.equal(await rows.count(), 2, 'Exactly the two named computing benefits change');
  const benefitNames = ['ODYSSEY 컴퓨팅 파워 인센티브', 'BOT 클라우드 컴퓨팅 파워 혜택'].map(name => translated(locale, name));
  for (let index = 0; index < benefitNames.length; index++) {
    const row = rows.nth(index);
    assert.ok(await row.isVisible());
    assert.ok((await row.innerText()).includes(benefitNames[index]), `Benefit ${index + 1} is named in ${locale}`);
    assert.match(await row.innerText(), /25%\s*→\s*20%/u);
    assert.equal(await row.evaluate(element => Boolean(element.closest('details:not([open])'))), false);
  }
  if (locale !== 'ko') assert.doesNotMatch(text, /[가-힣]/u, 'Structured summary and caveats are localized');
  const original = summary.locator(`a[href="${source}"]`);
  assert.equal(await original.count(), 1, 'The independent dated notice is linked once');
  assert.equal(await original.getAttribute('target'), '_blank');
  assert.match(await original.getAttribute('rel'), /noopener/u);
  assert.ok((await original.boundingBox()).height >= 44, 'The original notice has a 44px touch target');
  const article = page.locator('article#lesson-summary');
  assert.equal(await article.getAttribute('tabindex'), '-1');
  assert.equal(await article.locator('.source-note a[href$="#page=39"]').count(), 1, 'The V5 page 39 source remains separate');
  assert.equal(await article.locator('.reading-progress button[aria-pressed]').count(), 1, 'The manual reading control remains');
  const before = await learningState(page);
  assert.equal(await article.locator('.reading-progress button[aria-pressed]').getAttribute('aria-pressed'), 'false');
  const jump = page.locator('a[href="#lesson-summary"]');
  assert.equal(await jump.count(), 1);
  if (keyboard) { await jump.focus(); await pressKey(page, 'Enter'); }
  else await jump.click();
  await page.waitForURL(url => url.hash === '#lesson-summary');
  await page.waitForFunction(() => document.activeElement?.id === 'lesson-summary');
  await page.waitForFunction(() => {
    const target = document.querySelector('#lesson-summary').getBoundingClientRect();
    const header = document.querySelector('.site-header').getBoundingClientRect();
    return target.top >= header.bottom + 8 && target.top < header.bottom + 200;
  });
  if (keyboard) {
    const focus = await article.evaluate(element => ({ visible: element.matches(':focus-visible'), width: parseFloat(getComputedStyle(element).outlineWidth), style: getComputedStyle(element).outlineStyle }));
    assert.ok(focus.visible && focus.width >= 2 && focus.style !== 'none', 'The native summary jump keeps visible keyboard focus');
  }
  assert.deepEqual(await learningState(page), before, 'Summary navigation does not mark read or change saved guide IDs');
  assert.equal(await article.locator('.reading-progress button[aria-pressed]').getAttribute('aria-pressed'), 'false');
  const geometry = await noOverflow(page, `${locale} summary at ${width}`);
  measurements.push({ locale, width, stage: 'summary', ...geometry });
  if (screenshot && ['ko', 'en'].includes(locale) && [390, 1440].includes(width)) await article.screenshot({ path: path.join(output, `${locale}-${width}-summary.png`), style: '.site-header,.skip-link{visibility:hidden!important}' });
  return { benefits: benefitNames, effectiveFrom: '2026-11-01', notice: source, v5Page: 39 };
}

function decodedMail(href) {
  const mail = new URL(href);
  assert.equal(mail.protocol, 'mailto:');
  return { recipient: mail.pathname, subject: mail.searchParams.get('subject'), body: (mail.searchParams.get('body') || '').replaceAll('\r\n', '\n') };
}

async function writeDraft(page) {
  await (await revealInquirySubject(page)).fill(draft.subject);
  await page.locator('#inquiry-template').fill(draft.body);
  if (!await page.locator('#inquiry-situation').isVisible()) await page.locator('#inquiry-situation-details > summary').click();
  await page.locator('#inquiry-situation').fill(draft.situation);
}

async function assertDraft(page) {
  assert.equal(await page.locator('#inquiry-subject').inputValue(), draft.subject);
  assert.equal(await page.locator('#inquiry-template').inputValue(), draft.body);
  assert.equal(await page.locator('#inquiry-situation').inputValue(), draft.situation);
}

async function assertPrivate(page, requests) {
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }])), new RegExp(privateMarker));
  assert.ok(requests.every(request => !request.url.includes(privateMarker) && !request.body?.includes(privateMarker)), 'Authored text is absent from all network requests');
}

const inquiryWidths = widths.filter(width => width >= 390);
const compactWidth = Math.min(...widths);
try {
  for (const locale of locales) for (const width of widths) await check(`${locale} ${width}: structured node summary and visible policy`, async () => {
    const { context, page } = await fixture(width);
    try {
      await go(page, locale, '/academy/05');
      const detail = await verifySummary(page, locale, width);
      await verifyVideo(page, locale, '05');
      return detail;
    }
    finally { await closeFixture(context, page); }
  });

  for (const locale of locales) for (const width of inquiryWidths) await check(`${locale} ${width}: published video inquiry trusted email and removable context`, async () => {
    const { context, page, requests } = await fixture(width);
    try {
      await go(page, locale, '/academy/01');
      await verifyVideo(page, locale, '01');
      assert.equal(await page.locator('[data-node-learning-summary]').count(), 0, 'Other lesson summaries retain their existing content');
      await go(page, locale, '/academy/05');
      const title = await verifyVideo(page, locale, '05');
      const before = await learningState(page);
      await page.locator('[data-video-inquiry]').click();
      await page.waitForURL(url => url.pathname === routeFor(locale, '/support') && url.searchParams.get('inquiry') === 'video-05');
      await page.locator('#inquiry-topic:not(:disabled)').waitFor();
      const reference = page.locator('[data-inquiry-context]');
      await reference.waitFor();
      assert.equal(await reference.locator('a').innerText(), title, 'The actual title includes EP.02 despite stable guide ID 05');
      assert.equal(await reference.locator('a').getAttribute('href'), routeFor(locale, '/academy/05'));
      if (locale !== 'ko') assert.doesNotMatch(await reference.innerText(), /[가-힣]/u, 'Reference title and explanation are localized');
      assert.equal(await page.locator('#inquiry-template').inputValue(), '');
      assert.equal(await page.locator('#inquiry-situation').inputValue(), '');
      const send = page.locator('#inquiry a[href^="mailto:"]').first();
      await send.click();
      assert.deepEqual(await page.evaluate(() => window.__nodeInquiryCheck.mailAttempts.map(attempt => attempt.prevented)), [true], 'The application blocks email for an empty authored question');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'inquiry-template');
      await writeDraft(page);
      const prepared = decodedMail(await send.getAttribute('href'));
      assert.equal(prepared.subject, draft.subject);
      for (const value of [draft.body, draft.situation, title, 'https://osey.app' + routeFor(locale, '/academy/05'), videos['05'].referenceUrl]) assert.ok(prepared.body.includes(value), `Decoded email carries ${value}`);
      assert.doesNotMatch(prepared.body, /inquiry=|\?from=|\?q=/u, 'No incoming browser query is forwarded');
      const geometry = await noOverflow(page, `${locale} inquiry at ${width}`);
      measurements.push({ locale, width, stage: 'inquiry', ...geometry });
      if (['ko', 'en'].includes(locale) && [390, 1440].includes(width)) await page.locator('.inquiry-template').screenshot({ path: path.join(output, `${locale}-${width}-inquiry.png`), style: '.site-header,.skip-link{visibility:hidden!important}' });
      const remove = page.locator('[data-inquiry-context-remove]');
      const rect = await remove.boundingBox();
      assert.ok(rect.width >= 44 && rect.height >= 44);
      await remove.focus(); await pressKey(page, 'Enter');
      await reference.waitFor({ state: 'hidden' });
      await assertDraft(page);
      const removed = decodedMail(await send.getAttribute('href'));
      assert.equal(removed.subject, draft.subject);
      assert.ok(removed.body.includes(draft.body) && removed.body.includes(draft.situation));
      for (const value of [title, 'https://osey.app', videos['05'].referenceUrl]) assert.ok(!removed.body.includes(value), 'Reference removal removes only trusted reference metadata');
      assert.equal(new URL(page.url()).searchParams.has('inquiry'), false);
      assert.deepEqual(await learningState(page), before);
      await assertPrivate(page, requests);
      return { title, sourcePage: routeFor(locale, '/academy/05'), videoUrl: videos['05'].referenceUrl, emailLaunched: false };
    } finally { await closeFixture(context, page); }
  });

  for (const locale of locales.filter(locale => ['ko', 'en'].includes(locale))) await check(`${locale} ${compactWidth}: summary and native email fallback without JavaScript`, async () => {
    const { context, page } = await fixture(compactWidth, { javaScriptEnabled: false });
    try {
      await go(page, locale, '/academy/05');
      await verifyVideo(page, locale, '05');
      await verifySummary(page, locale, compactWidth, { keyboard: false, screenshot: false });
      await page.locator('[data-video-inquiry]').click();
      await page.waitForURL(url => url.pathname === routeFor(locale, '/support'));
      assert.equal(await page.locator('#inquiry-topic').isDisabled(), true);
      assert.equal(await page.locator('#inquiry noscript a[href^="mailto:"]').count(), 1, 'The native operator email fallback remains useful');
      await noOverflow(page, 'No-JavaScript inquiry fallback');
    } finally { await closeFixture(context, page); }
  });

  for (const locale of locales.filter(locale => ['ko', 'en'].includes(locale))) await check(`${locale} ${compactWidth}: video reference keeps dirty navigation protection`, async () => {
    const { context, page, requests } = await fixture(compactWidth);
    try {
      await go(page, locale, '/support?inquiry=video-05#inquiry');
      await page.locator('[data-inquiry-context]').waitFor();
      const title = await page.locator('[data-inquiry-context] a').innerText();
      await writeDraft(page);
      const before = page.url();
      const leave = page.locator('.site-header .brand').first();
      await leave.click();
      const dialog = page.locator('#inquiry-leave-dialog[open]');
      await dialog.waitFor();
      await page.locator('#inquiry-keep-writing').click();
      assert.equal(page.url(), before);
      await assertDraft(page);
      assert.equal(await page.locator('[data-inquiry-context] a').innerText(), title);
      await leave.click(); await dialog.waitFor();
      await pressKey(page, 'Escape');
      await assertDraft(page);
      assert.equal(await page.locator('#inquiry-leave-dialog').isVisible(), false);
      await assertPrivate(page, requests);
      return { canceled: true, escaped: true, draftRetained: true };
    } finally { await closeFixture(context, page); }
  });

  for (const locale of locales.filter(locale => ['ko', 'en'].includes(locale))) await check(`${locale} ${compactWidth}: EP02 discovery Back manual reading and stable orders`, async () => {
    const { context, page } = await fixture(compactWidth);
    try {
      await go(page, locale, '/academy');
      assert.deepEqual(await page.locator('[data-published-videos] [data-video-guide-id]').evaluateAll(items => items.map(item => item.dataset.videoGuideId)), ['01', '05', '03', '04', '06']);
      assert.deepEqual(await page.locator('.lesson-list [data-lesson-id]').evaluateAll(items => items.map(item => item.dataset.lessonId)), ['01', '02', '03', '04', '05', '06', '07', '08']);
      await page.locator('#academy-search').fill('EP.02');
      await page.waitForFunction(() => document.querySelectorAll('.lesson-list article').length === 1);
      assert.equal(await page.locator('.lesson-list article').getAttribute('data-lesson-id'), '05');
      await page.locator('[data-lesson-id="05"] .lesson-link').click();
      await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/05'));
      const title = await verifyVideo(page, locale, '05');
      assert.deepEqual(await learningState(page), { [readingKey]: '["01"]', [savedKey]: '["node-basics"]' });
      assert.equal(await page.locator('.reading-progress button[aria-pressed]').getAttribute('aria-pressed'), 'false');
      assert.deepEqual(await page.locator('.academy-video-navigation a').evaluateAll(links => links.map(link => new URL(link.href).pathname)), [routeFor(locale, '/academy/01'), routeFor(locale, '/academy/03')]);
      assert.deepEqual(await page.locator('.lesson-pagination a').evaluateAll(links => links.map(link => new URL(link.href).pathname)), [routeFor(locale, '/academy/04'), routeFor(locale, '/academy/06')]);
      await page.locator('.reading-progress button[aria-pressed]').click();
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '[]').includes('05'), readingKey);
      assert.deepEqual(await learningState(page), { [readingKey]: '["01","05"]', [savedKey]: '["node-basics"]' });
      await page.locator('.back-link').click();
      await page.waitForURL(url => url.pathname === routeFor(locale, '/academy'));
      await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'EP.02');
      assert.equal(await page.locator('.lesson-list article').getAttribute('data-lesson-id'), '05');
      await go(page, locale, '/search?q=' + encodeURIComponent(title));
      assert.equal(await page.locator(`main a[href="${routeFor(locale, '/academy/05')}"]`).count(), 1);
      assert.equal(await page.locator(`main a[href="${routeFor(locale, '/academy/02')}"]`).count(), 0);
      return { publishedVideoOrder: ['01', '05', '03', '04', '06'], readingGuideOrder: ['01', '02', '03', '04', '05', '06', '07', '08'], markedManually: true };
    } finally { await closeFixture(context, page); }
  });

  await check(`pending video 02 has no inquiry CTA and rejects source metadata`, async () => {
    const locale = locales[0];
    const { context, page } = await fixture(compactWidth);
    try {
      await go(page, locale, '/academy/02');
      assert.equal(await page.locator('[data-video-inquiry]').count(), 0);
      assert.equal(await page.locator('.youtube-player iframe').count(), 0);
      assert.equal(await page.locator('article#lesson-summary').count(), 1);
      await go(page, locale, '/support?inquiry=video-02&title=UNTRUSTED_VIDEO_TITLE&from=https%3A%2F%2Fexample.com#inquiry');
      await page.locator('#inquiry-topic:not(:disabled)').waitFor();
      assert.equal(await page.locator('[data-inquiry-context]').count(), 0, 'Pending videos fail closed');
      assert.doesNotMatch(decodedMail(await page.locator('#inquiry a[href^="mailto:"]').first().getAttribute('href')).body, /UNTRUSTED_VIDEO_TITLE|example\.com|video-02/u);
    } finally { await closeFixture(context, page); }
  });

  await check('approved portrait bytes and original notice remain available', async () => {
    const { context, page } = await fixture(compactWidth);
    try {
      const provenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-gesture-v1-provenance.json', 'utf8'));
      const hash = bytes => createHash('sha256').update(bytes).digest('hex');
      assert.equal(hash(await fs.readFile(provenance.privateOriginal)), provenance.sha256);
      for (const item of provenance.outputs) assert.equal(hash(await fs.readFile(item.file)), item.sha256);
      await go(page, locales[0], '/academy');
      const portrait = page.locator('.academy-brand-visual img');
      await portrait.evaluate(element => element.decode());
      const currentSrc = await portrait.evaluate(element => element.currentSrc);
      const selected = provenance.outputs.find(item => new URL(currentSrc).pathname === item.file.replace(/^public/u, ''));
      assert.ok(selected, 'The browser retains the approved portrait variant');
      const image = await context.request.get(currentSrc);
      assert.equal(image.status(), 200);
      assert.equal(hash(await image.body()), selected.sha256);
      const notice = await context.request.get(base + source);
      assert.equal(notice.status(), 200);
      assert.match(notice.headers()['content-type'], /image\/png/u);
      assert.equal(hash(await notice.body()), hash(await fs.readFile('public' + source)));
      return { portraitSha256: selected.sha256, noticeSha256: hash(await notice.body()) };
    } finally { await closeFixture(context, page); }
  });

  await check('no runtime or first-party transport errors', async () => assert.deepEqual(errors, []));
  assert.ok(results.length > 0, 'TEST_CASE must select at least one check');
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine: process.env.TEST_BROWSER_ENGINE || 'chromium', locales, widths, results, measurements, errors }, null, 2) + '\n');
}

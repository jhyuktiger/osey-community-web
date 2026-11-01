import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { launchBrowser, navigateDocument, assertDocumentResponse, waitForDocumentRequests, pressKey } from './browser-engine.mjs';
import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';

// Run against the settled static export, separately with chromium and webkit.
// TEST_BASE_URL=http://127.0.0.1:7600 TEST_BROWSER_ENGINE=webkit node --experimental-strip-types scripts/verify-beginner-answer-clarity.mjs
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:7600';
assertLocalThemeFixture(base);
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = process.env.TEST_REPORT_DIR || `test-results/beginner-answer-clarity/${engine}`;
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'];
const links = [['address', 'wallet-check', 1], ['network', 'wallet-check', 2], ['referrer', 'signup-guide', 4], ['subscription', 'signup-guide', 5], ['withdrawal', 'rewards-and-withdrawals', 2], ['withdrawal', 'staking-howto', 1]];
const results = [], errors = [], observations = [];
const guides = JSON.parse(await fs.readFile('src/data/guides.json', 'utf8'));
const dictionaries = Object.fromEntries(await Promise.all(locales.slice(1).map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const { participationChecklist } = await import('../src/data/participation-checklist.ts');
const translated = (locale, value) => {
  if (locale === 'ko') return value;
  assert.ok(dictionaries[locale][value], `${locale}: missing translation for ${value}`);
  return dictionaries[locale][value];
};
const prefix = locale => locale === 'ko' ? '' : `/${locale}`;
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
let currentCase = 'setup';
async function fixture(width = 390, scheme = 'light', javaScriptEnabled = true) {
  const context = await browser.newContext({ viewport: { width, height: width >= 1000 ? 1000 : 844 }, colorScheme: scheme, reducedMotion: 'reduce', javaScriptEnabled });
  await protectThemeFixture(context);
  // Active learning fixtures never send requests off loopback or load media/API data.
  await context.route('**/*', route => {
    const request = route.request();
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(request.url()).hostname) || request.resourceType() === 'media' || /\/api\//u.test(request.url())) return route.abort();
    return route.fallback();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push({ case: currentCase, message: error.message, url: page.url() }));
  return { context, page };
}
async function close({ context, page }) { try { await waitForDocumentRequests(page); } finally { await context.close(); } }
async function go(page, route) { await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route); }
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  if (process.env.TEST_CASE_PATTERN && !new RegExp(process.env.TEST_CASE_PATTERN, 'u').test(name)) return;
  currentCase = name;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { process.exitCode = 1; results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}
async function fits(page, selector = '[data-checklist-item] a, .quick-paths a') {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Document fits viewport');
  const width = await page.evaluate(() => innerWidth);
  const boxes = await page.locator(selector).evaluateAll(nodes => nodes.filter(node => node.getClientRects().length).map(node => {
    const r = node.getBoundingClientRect(); return { left: r.left, right: r.right, height: r.height, scroll: node.scrollWidth, client: node.clientWidth };
  }));
  for (const box of boxes) {
    assert.ok(box.left >= -1 && box.right <= width + 1, 'Changed controls fit viewport');
    assert.ok(box.height >= 43.9, 'Changed links retain 44px target');
    assert.ok(box.scroll <= box.client + 1, 'Changed controls do not clip their contents');
  }
}
async function doubleText(page, selector) {
  const sizes = await page.locator(selector).evaluateAll(nodes => nodes.filter(node => node.getClientRects().length).map(node => {
    const before = parseFloat(getComputedStyle(node).fontSize);
    node.style.fontSize = `${before * 2}px`;
    return { before, after: parseFloat(getComputedStyle(node).fontSize) };
  }));
  assert.ok(sizes.length > 0 && sizes.every(size => size.after >= size.before * 1.99), 'Actual changed computed px text doubles');
  await fits(page);
  observations.push({ case: currentCase, doubledTextNodes: sizes.length, sizes });
}
async function screenshot(page, name, locator) {
  await fits(page);
  if (locator) await locator.screenshot({ path: `${output}/${name}.png` });
  else await page.screenshot({ path: `${output}/${name}.png`, fullPage: true });
}
async function checklist(page, locale) {
  await go(page, prefix(locale) + '/start#participation-checklist');
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  assert.equal(await page.locator('[data-checklist-item]').count(), 5);
  assert.equal(await page.locator('[data-checklist-item] a').count(), 6);
  for (const item of participationChecklist) {
    const row = page.locator(`[data-checklist-item="${item.id}"]`);
    assert.equal(await row.locator(':scope > div > p').count(), 1, 'Original first direct p remains title only');
    assert.equal((await row.locator(':scope > div > p').innerText()).trim(), translated(locale, item.title));
    const answer = row.locator(`[data-checklist-answer="${item.id}"]`);
    const condition = row.locator(`[data-checklist-current-check="${item.id}"]`);
    assert.equal(await answer.count(), 1);
    assert.equal(await condition.count(), 1);
    assert.ok(await answer.isVisible() && await condition.isVisible(), 'The combined instruction and official-check status are visible');
    assert.equal(await answer.getAttribute('data-checklist-current-check'), item.id, 'Both hooks identify one visible instruction');
    assert.ok((await answer.innerText()).includes(translated(locale, item.answer)));
    assert.ok((await condition.innerText()).includes(translated(locale, '공식 확인 필요:')));
    const answerText = (await answer.innerText()).trim();
    assert.ok(answerText.length >= 10 && answerText.length <= 550, 'Answer is concise and substantive');
    if (locale !== 'ko') assert.doesNotMatch(answerText + await condition.innerText(), /[가-힣]/u, 'New answer and condition are localized');
  }
  for (const [id, guide, section] of links) assert.equal(await page.locator(`[data-checklist-item="${id}"] a[href*="/${guide}?"]`).getAttribute('href'), `${prefix(locale)}/guides/${guide}?checklist=${id}#section-${section}`);
  await fits(page);
}
async function homePolicy(page, locale) {
  await go(page, prefix(locale) + '/');
  const compact = page.locator('.quick-paths a').first();
  assert.match(await compact.innerText(), /2026\.11\.01/u);
  assert.match(await compact.innerText(), /25%\s*→\s*20%/u);
  if (locale === 'ko') {
    assert.match(await compact.innerText(), /신규.*노드|노드.*신규/u);
    assert.match(await compact.innerText(), /현금.*수익률.*아/u);
  }
  await fits(page);
}
async function policyRates(page) {
  const cells = await page.locator('#node-policy tbody td').evaluateAll(nodes => nodes.map(node => {
    const range = document.createRange(); range.selectNodeContents(node);
    const box = node.getBoundingClientRect();
    return { text: node.textContent, font: parseFloat(getComputedStyle(node).fontSize), box: box.toJSON(), textRects: [...range.getClientRects()].map(rect => rect.toJSON()) };
  }));
  assert.deepEqual(cells.map(cell => cell.text), ['25%', '20%', '25%', '20%']);
  for (const cell of cells) {
    assert.equal(cell.textRects.length, 1, `${cell.text} stays on one line inside its semantic cell`);
    const text = cell.textRects[0];
    assert.ok(text.left >= cell.box.left - 1 && text.right <= cell.box.right + 1, `${cell.text} text remains inside its own rate cell`);
  }
  observations.push({ case: currentCase, route: new URL(page.url()).pathname, policyRateCells: cells });
}
async function sourceAndScope(page, locale, capture = false, enlarged = false) {
  const path = prefix(locale);
  await go(page, path + '/guides/reading-sources#section-4');
  const sourceGuide = guides.find(guide => guide.id === 'reading-sources');
  assert.equal(await page.locator('.guide-section').count(), 5, 'Source anchors remain stable');
  for (const [selector, sourceText] of [['#section-4 > p', sourceGuide.sections[3].text], ['#guide-source > div > p', sourceGuide.source]]) {
    const rendered = await page.locator(selector).innerText();
    assert.equal(rendered, translated(locale, sourceText));
    assert.doesNotMatch(rendered, /도메인\.txt|직접 확인하지|확인 없음|연결할 예정/u);
    if (locale !== 'ko') assert.doesNotMatch(rendered, /[가-힣]/u);
  }
  if (locale === 'ko') {
    const source = await page.locator('#section-4').innerText();
    assert.match(source, /공식 홈페이지/u);
    assert.match(source, /현재.*참여 주소.*확인된 것이 아닙니다/u);
  }
  await fits(page, '#section-4 a, #guide-source a');
  if (enlarged) await doubleText(page, '#section-4 h2, #section-4 p, #guide-source h2, #guide-source p');
  if (capture) await screenshot(page, `${locale}-sources${enlarged ? '-enlarged' : ''}`, page.locator('#section-4'));
  for (const id of ['node-purchase', 'rewards-and-withdrawals']) {
    await go(page, path + `/guides/${id}`);
    const guide = guides.find(guide => guide.id === id);
    assert.equal(await page.locator('.guide-section').count(), guide.sections.length);
    const body = await page.locator('.guide-body').innerText();
    if (locale === 'ko') {
      assert.match(body, /해당 프로젝트의 공식 서비스 창구/u, `${id}: account/payment/withdrawal processing belongs to project official service`);
      assert.match(body, /(?:사이트|OSEY|이 사이트).*(?:안내|콘텐츠)/u, `${id}: OSEY inquiry is guidance/content`);
    } else assert.doesNotMatch(body, /[가-힣]/u);
    for (const [index, section] of guide.sections.entries()) if (section.text) assert.equal(await page.locator(`#section-${index + 1} > p`).innerText(), translated(locale, section.text));
    assert.equal(await page.locator('.guide-inquiry a[href*="/support?"]').last().getAttribute('href'), path + `/support?inquiry=guide-${id}#inquiry`);
    await fits(page);
    if (enlarged) await doubleText(page, '.guide-section > p');
    if (capture) await screenshot(page, `${locale}-${id}${enlarged ? '-enlarged' : ''}`);
  }
}
try {
  for (const locale of locales) for (const width of [320, 390]) await check(`${locale}@${width}: concise answers, current boundary, native routes, Home and node policy`, async () => {
    const f = await fixture(width);
    try {
      await checklist(f.page, locale);
      await screenshot(f.page, `${locale}-${width}-checklist`, f.page.locator('[data-participation-checklist]'));
      if (width === 320) {
        await doubleText(f.page, '[data-checklist-answer], [data-checklist-current-check]');
        await screenshot(f.page, `${locale}-320-enlarged-checklist`, f.page.locator('[data-participation-checklist]'));
      }
      await homePolicy(f.page, locale);
      if (locale === 'ko') await screenshot(f.page, `ko-${width}-home`);
      await go(f.page, prefix(locale) + '/nodes#node-policy');
      await policyRates(f.page); await fits(f.page);
    } finally { await close(f); }
  });
  for (const locale of locales) await check(`${locale}@390: clean source and official processing scope`, async () => {
    const f = await fixture();
    try { await sourceAndScope(f.page, locale, locale === 'ko'); } finally { await close(f); }
  });
  for (const scheme of ['light', 'dark']) await check(`KO@1440-${scheme}: changed editorial surfaces`, async () => {
    const f = await fixture(1440, scheme);
    try {
      await checklist(f.page, 'ko'); await screenshot(f.page, `ko-1440-${scheme}-checklist`, f.page.locator('[data-participation-checklist]'));
      await homePolicy(f.page, 'ko'); await screenshot(f.page, `ko-1440-${scheme}-home`);
      await go(f.page, '/nodes#node-policy');
      assert.match(await f.page.locator('#node-policy').innerText(), /현금.*수익률.*아/u);
      await policyRates(f.page);
      await screenshot(f.page, `ko-1440-${scheme}-node-policy`, f.page.locator('#node-policy'));
      await sourceAndScope(f.page, 'ko');
    } finally { await close(f); }
  });
  await check('KO@320: actual doubled source, processing and policy text', async () => {
    const f = await fixture(320);
    try {
      await sourceAndScope(f.page, 'ko', true, true);
      await homePolicy(f.page, 'ko'); await doubleText(f.page, '.quick-paths a:first-child strong, .quick-paths a:first-child span');
      await screenshot(f.page, 'ko-320-enlarged-home-policy', f.page.locator('.quick-paths'));
      await go(f.page, '/nodes#node-policy'); await policyRates(f.page); await doubleText(f.page, '#node-policy p, #node-policy th, #node-policy td'); await policyRates(f.page);
      await screenshot(f.page, 'ko-320-enlarged-node-policy', f.page.locator('#node-policy'));
    } finally { await close(f); }
  });
  await check('KO: polite complete questions reach correct topics in page and modal; qualifiers remain strict', async () => {
    const f = await fixture(), { page } = f;
    try {
      const questions = [['오디세이가 뭐예요', ['/academy/01#video-01', '/guides/project-overview', '/about'], ['lesson-01', 'guide-project-overview', 'page-about']], ['노드가 뭐예요', ['/academy/05#video-02', '/guides/node-basics', '/nodes'], ['lesson-05', 'guide-node-basics', 'page-nodes']]];
      for (const [query, expected] of questions) {
        await go(page, '/search?q=' + encodeURIComponent(query)); await page.locator('.search-page-result').first().waitFor();
        const hrefs = await page.locator('.search-page-result').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
        for (const href of expected) assert.ok(hrefs.includes(href), `${query}: ${href}`);
        assert.equal(await page.locator('[data-search-related-topics]').count(), 0);
        assert.equal(await page.locator('#search-page-input').count() ? await page.locator('#search-page-input').inputValue() : new URL(page.url()).searchParams.get('q'), query);
      }
      const blocked = ['오디세이가 뭐예요 EP99', '오디세이가 뭐예요 99999', '오디세이가 뭐예요 아니다', '노드가 뭐예요 EP05-2', '노드가 뭐예요 아니다'];
      for (const query of blocked) {
        await go(page, '/search?q=' + encodeURIComponent(query));
        await page.locator('main [role=status]').waitFor();
        assert.equal(await page.locator('.search-page-result').count(), 0, query);
        assert.equal(await page.locator('[data-search-related-topics]').count(), 0, query);
      }
      await go(page, '/'); await page.locator('.global-search-toggle').click();
      const input = page.locator('#global-search-input');
      for (const [query, , ids] of questions) {
        await input.fill(query); await page.locator(`#search-result-${ids[0]}`).waitFor();
        for (const id of ids) assert.equal(await page.locator(`#search-result-${id}`).count(), 1, query);
        assert.equal(await input.inputValue(), query);
        assert.equal(await page.locator('[data-search-related-topics]').count(), 0);
      }
      await screenshot(page, 'ko-390-polite-modal');
      for (const query of blocked) {
        await input.fill(query); await page.waitForFunction(() => !document.querySelector('#global-search-results [role=option]'));
        assert.equal(await page.locator('[data-search-related-topics]').count(), 0, query);
        assert.equal(await input.inputValue(), query);
      }
      await input.fill('노드 zzzz'); await page.locator('[data-search-related-topics] button').first().waitFor();
      assert.equal(await page.locator('#global-search-results [role=option]').count(), 0);
      await page.locator('[data-search-related-topics] button').first().click();
      await page.locator('#global-search-results [role=option]').first().waitFor();
      assert.notEqual(await input.inputValue(), '노드 zzzz');
      await pressKey(page, 'Escape');
      await go(page, '/search?q=EP05-1');
      assert.deepEqual(await page.locator('.search-page-result').evaluateAll(nodes => nodes.map(node => node.getAttribute('href'))), ['/academy/06#video-05-1']);
    } finally { await close(f); }
  });
  await check('KO: exact-row return, reading, bookmarks and approved portrait bytes remain', async () => {
    const f = await fixture(), { page, context } = f;
    try {
      await checklist(page, 'ko'); await page.locator('[data-checklist-item="network"] a').click();
      await page.waitForURL('**/guides/wallet-check?checklist=network#section-2'); await page.waitForFunction(() => document.activeElement?.id === 'section-2');
      await page.locator('[data-checklist-return="network"]').last().click(); await page.waitForURL('**/start#checklist-network');
      await page.waitForFunction(() => document.activeElement?.id === 'checklist-network');
      await go(page, '/academy/01?learning=overview#lesson-summary');
      await page.locator('.reading-progress > button').click(); assert.equal(await page.locator('.reading-progress > button').getAttribute('aria-pressed'), 'true');
      await page.locator('[data-learning-path-next]').click(); await page.waitForURL('**/academy/02?learning=overview#lesson-summary');
      await go(page, '/guides?q=node'); const save = page.locator('.library-guide button').first(); await save.click(); assert.equal(await save.getAttribute('aria-pressed'), 'true');
      await go(page, '/'); const image = page.locator('[data-home-academy] img'); await image.evaluate(node => node.decode());
      const src = await image.evaluate(node => node.currentSrc), provenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json', 'utf8'));
      const expected = provenance.outputs.find(item => new URL(src).pathname === item.file.replace(/^public/u, '')); assert.ok(expected);
      assert.equal(createHash('sha256').update(await (await context.request.get(src)).body()).digest('hex'), expected.sha256);
    } finally { await close(f); }
  });
  await check('no-JS@320: visible answers and six native section routes', async () => {
    const f = await fixture(320, 'light', false);
    try {
      await checklist(f.page, 'ko'); await f.page.locator('[data-checklist-item="withdrawal"] a').last().click();
      await f.page.waitForURL('**/guides/staking-howto?checklist=withdrawal#section-1'); await fits(f.page);
    } finally { await close(f); }
  });
  assert.ok(results.length > 0, 'No test case matched');
  assert.deepEqual(errors, [], 'No uncaught page errors');
} finally {
  await browser.close();
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, engine, results, errors, observations, limitations: ['Active fixtures are loopback-only; off-loopback requests, media, API, telemetry and non-GET requests are blocked.', 'Synthetic viewport and computed-text checks, not physical-device or novice comprehension testing.', 'Official operational conditions and service processing are not exercised or independently verified.'] }, null, 2) + '\n');
}

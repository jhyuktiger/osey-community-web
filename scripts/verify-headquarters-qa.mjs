import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { faqs, resolveFaq } from '../src/data/faq-catalog.ts';
import { launchBrowser, pressKey } from './browser-engine.mjs';

if (process.argv.includes('--webkit')) process.env.TEST_BROWSER_ENGINE = 'webkit';
if (process.argv.includes('--case')) process.env.TEST_CASE = process.argv[process.argv.indexOf('--case') + 1];
const dev = process.argv.includes('--dev');
const passive = process.argv.includes('--passive');
const base = process.env.TEST_BASE_URL || (passive ? 'https://osey.app' : `http://127.0.0.1:${dev ? 3000 : 3001}`);
if (passive) {
  assert.ok(new URL(base).protocol === 'https:' && ['osey.app', 'www.osey.app'].includes(new URL(base).hostname), 'Passive publication checks only target the two existing production domains');
  const receipts = [];
  const metadata = JSON.parse(await fs.readFile('src/data/resource-previews.json', 'utf8'));
  for (const host of ['https://osey.app', 'https://www.osey.app']) {
    for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
      const url = `${host}${locale === 'ko' ? '' : `/${locale}`}/support`;
      const response = await fetch(url, { headers: { DNT: '1', 'Sec-GPC': '1', 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(20000) });
      assert.equal(response.status, 200, url);
      const html = await response.text();
      assert.ok(html.includes(`lang="${locale}"`), url);
      assert.equal((html.match(/<details class="faq-item /g) || []).length, faqs.length, url);
      for (const faq of faqs) assert.ok(html.includes(`id="${faq.id}"`), `${url}: ${faq.id}`);
      for (let n = 1; n <= 20; n++) assert.ok(html.includes(`id="faq-${n}"`), `${url}: legacy ${n}`);
      assert.ok(html.includes('data-faq-policy') && html.includes('2026-11-01'), url);
      assert.ok(html.includes('/sources/odyssey-headquarters-qa-2026-10.pdf'), url);
      assert.ok(html.includes('noindex, nofollow'), url);
      receipts.push({ url, status: response.status, questions: faqs.length, sha256: createHash('sha256').update(html).digest('hex'), etag: response.headers.get('etag') });
      console.log(`PASS passive ${locale}: ${host}/support`);
    }
    const source = metadata.find(item => item.id === 'headquarters-qa').source;
    const response = await fetch(host + source.href, { headers: { DNT: '1', 'Sec-GPC': '1' }, signal: AbortSignal.timeout(30000) });
    assert.equal(response.status, 200);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.equal(bytes.length, source.bytes);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    assert.equal(sha256, source.sha256);
    receipts.push({ url: host + source.href, status: response.status, bytes: bytes.length, sha256 });
    console.log(`PASS passive original PDF: ${host}`);
  }
  const directory = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/headquarters-qa/public');
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, 'results.json'), JSON.stringify({ checkedAt: new Date().toISOString(), receipts, privacy: 'GET-only public HTML/PDF; no browser, scripts, media, telemetry, form or API interaction.' }, null, 2) + '\n');
  process.exit(0);
}
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Active tests are loopback-only');
const locales = dev ? ['ko'] : ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/headquarters-qa/${dev ? 'dev-' : ''}${engine}`);
await fs.mkdir(output, { recursive: true });
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(x => x !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const label = (locale, key) => locale === 'ko' ? key : dictionaries[locale][key] || key;
const route = (locale, suffix) => `${base}${locale === 'ko' ? '' : `/${locale}`}${suffix}`;
const results = [], errors = [], hydrationErrors = [];
const browser = await launchBrowser();
async function check(name, fn) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await fn(); assert.deepEqual(hydrationErrors, [], 'No hydration diagnostics'); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function fixture({ width = 390, theme = 'light', javaScriptEnabled = true, deniedStorage = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', javaScriptEnabled, colorScheme: theme });
  await context.addInitScript(({ theme, deniedStorage }) => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, value: '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true });
    try { localStorage.setItem('odyssey-concept-theme', theme); } catch {}
    if (deniedStorage) for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { configurable: true, get() { throw new DOMException('denied', 'SecurityError'); } });
  }, { theme, deniedStorage });
  await context.route('**/*', request => {
    const url = new URL(request.request().url());
    if (url.origin !== new URL(base).origin || url.pathname.startsWith('/api/') || /\.(?:pdf|mp4)$/i.test(url.pathname) || request.request().method() !== 'GET') return request.abort();
    return request.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /hydrat|Minified React error|invalid.*html/i.test(message.text())) hydrationErrors.push(message.text());
  });
  return { context, page };
}
async function go(page, url, enhanced = true) {
  const previous = new URL(page.url());
  const response = await page.goto(url, { waitUntil: 'networkidle' });
  if (response) assert.equal(response.status(), 200);
  else {
    const next = new URL(url);
    assert.equal(previous.origin + previous.pathname + previous.search, next.origin + next.pathname + next.search, 'Only a same-document fragment navigation has no HTTP response');
    assert.equal(page.url(), url);
  }
  if (enhanced && new URL(url).pathname.endsWith('/support')) await page.locator('#faq-search:enabled').waitFor();
}
async function noOverflow(page) { assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'No horizontal overflow'); }
async function focusedQuestion(page, id) {
  await page.waitForFunction(id => document.querySelector(`#${id}`)?.open && document.activeElement === document.querySelector(`#${id} > summary`), id);
}

try {
  for (const locale of locales) await check(`${locale}: featured answers, all/topic/search and source links at 390px`, async () => {
    const { context, page } = await fixture();
    try {
      await go(page, route(locale, '/support'));
      assert.equal(await page.locator('.faq-item').count(), 8);
      assert.equal(await page.locator('[data-faq-fallback]').count(), 0);
      for (const faq of faqs.filter(item => item.featured)) {
        const summary = page.locator(`#${faq.id} > summary`);
        assert.ok((await summary.innerText()).includes(label(locale, faq.a)));
        if (faq.caution) assert.ok((await summary.innerText()).includes(label(locale, faq.caution)));
        if (faq.id === 'qa-node-benefit-comparison') {
          assert.ok((await summary.innerText()).includes('20%'));
          assert.equal(await summary.locator('[data-faq-policy] time').getAttribute('datetime'), '2026-11-01');
        }
      }
      await noOverflow(page);
      const previewButton = page.locator('[data-resource-id="headquarters-qa"] .source-preview-enlarge');
      await previewButton.click();
      const lightbox = page.locator('#resource-lightbox');
      await lightbox.waitFor({ state: 'visible' });
      assert.equal(await lightbox.locator('footer a').getAttribute('href'), '/sources/odyssey-headquarters-qa-2026-10.pdf');
      await lightbox.locator('img').evaluate(image => image.decode());
      const geometry = await lightbox.locator('img').evaluate(image => ({ width: image.naturalWidth, height: image.naturalHeight }));
      assert.deepEqual(geometry, { width: 679, height: 960 });
      await pressKey(page, 'Escape');
      await lightbox.waitFor({ state: 'hidden' });
      assert.equal(await previewButton.evaluate(node => node === document.activeElement), true);
      await go(page, route(locale, '/'));
      const materials = page.getByRole('group', { name: label(locale, '학습 자료 둘러보기'), exact: true });
      assert.equal(await materials.locator('img').count(), 3);
      await noOverflow(page);
      await go(page, route(locale, '/support'));
      await page.locator('#faq').screenshot({ path: path.join(output, `${locale}-390-featured.png`) });
      await page.getByRole('button', { name: label(locale, '전체 질문'), exact: true }).click();
      assert.equal(await page.locator('.faq-item').count(), faqs.length);
      assert.deepEqual(hydrationErrors, [], 'Direct fragment entry and hydration agree');
      const ids = await page.locator('[id]').evaluateAll(nodes => nodes.map(node => node.id));
      assert.equal(ids.length, new Set(ids).size, 'Every DOM identity is unique');
      const nodeLabel = label(locale, '노드');
      await page.locator('[data-faq-topics] > summary').click();
      await page.getByRole('group', { name: label(locale, 'FAQ 카테고리') }).getByRole('button', { name: nodeLabel, exact: true }).click();
      assert.equal(await page.locator('.faq-item').count(), faqs.filter(item => item.group === '노드').length);
      await page.getByRole('group', { name: label(locale, 'FAQ 카테고리') }).getByRole('button', { name: label(locale, '전체'), exact: true }).click();
      const withdrawal = { ko: '돈 언제 뺄 수 있어요', en: 'when can I withdraw my money', 'zh-CN': '什么时候可以提现', ja: 'いつ出金できますか', es: 'cuándo puedo retirar mi dinero', id: 'kapan saya bisa menarik dana', vi: 'khi nào có thể rút tiền' }[locale];
      await page.locator('#faq-search').fill(withdrawal);
      assert.ok(await page.locator('#qa-staking-principal-release').isVisible());
      await page.locator('#qa-reward-withdrawal > summary').click();
      const sourceLinks = page.locator('#qa-reward-withdrawal a[data-source-ref]');
      assert.equal(await sourceLinks.count(), 3);
      for (const href of await sourceLinks.evaluateAll(nodes => nodes.map(node => node.getAttribute('href')))) assert.match(href, /^\/sources\/odyssey-headquarters-qa-2026-10\.pdf#page=(?:11|13)$/);
      await page.locator('#faq-search').fill('zzzz-no-match-991');
      assert.equal(await page.locator('.faq-item').count(), 0);
      await page.getByRole('button', { name: label(locale, '전체 질문 보기'), exact: true }).click();
      assert.equal(await page.locator('.faq-item').count(), faqs.length);
      assert.equal(await page.locator('#faq-search').evaluate(node => node === document.activeElement), true);
      await noOverflow(page);
    } finally { await context.close(); }
  });

  await check('Korean: all original question aliases find their one canonical answer', async () => {
    const { context, page } = await fixture({ width: 1440 });
    try {
      await go(page, route('ko', '/support'));
      for (const faq of faqs.filter(item => item.sources.length)) {
        for (const alias of faq.aliases.slice(0, faq.sourceIds.length)) {
          await page.locator('#faq-search').fill(alias);
          assert.equal(await page.locator(`#${faq.id}`).count(), 1, `${faq.id}: ${alias}`);
        }
      }
    } finally { await context.close(); }
  });

  await check('Korean: every legacy FAQ URL opens the intended stable answer', async () => {
    const { context, page } = await fixture();
    try {
      for (let n = 1; n <= 20; n++) {
        const id = `faq-${n}`, faq = resolveFaq(id);
        await go(page, route('ko', `/support#${id}`));
        await focusedQuestion(page, faq.id);
        assert.equal(new URL(page.url()).hash, `#${id}`);
        assert.ok(await page.locator(`#${faq.id} > summary`).isVisible());
      }
    } finally { await context.close(); }
  });

  for (const width of [390, 1440]) for (const deniedStorage of [false, true]) await check(`${width}: Back restores filters, open answers and origin focus${deniedStorage ? ' with denied storage' : ''}`, async () => {
    const { context, page } = await fixture({ width, deniedStorage });
    try {
      await go(page, route('ko', '/support#faq'));
      await page.locator('#faq-search').fill('노드');
      await page.locator('[data-faq-topics] > summary').click();
      await page.getByRole('group', { name: 'FAQ 카테고리' }).getByRole('button', { name: '노드', exact: true }).click();
      await page.locator('#qa-node-price-supply > summary').click();
      await page.locator('#qa-node-price-supply a[href="/guides/node-basics"]').click();
      await page.waitForURL(route('ko', '/guides/node-basics'));
      assert.ok(await page.locator('[data-related-faqs] a').count() > 0);
      await page.goBack();
      await page.waitForURL(route('ko', '/support#faq'));
      await focusedQuestion(page, 'qa-node-price-supply');
      assert.equal(await page.locator('#faq-search').inputValue(), '노드');
      if (!await page.locator('[data-faq-topics]').evaluate(node => node.open)) await page.locator('[data-faq-topics] > summary').click();
      assert.equal(await page.getByRole('group', { name: 'FAQ 카테고리' }).getByRole('button', { name: '노드', exact: true }).getAttribute('aria-pressed'), 'true');
    } finally { await context.close(); }
  });

  await check('Korean: same-page global search clears filters and reaches a canonical answer', async () => {
    const { context, page } = await fixture();
    try {
      await go(page, route('ko', '/support#faq-9'));
      await focusedQuestion(page, 'qa-node-price-supply');
      await page.locator('#faq-search').fill('노드');
      await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
      const title = resolveFaq('qa-faq-03-01').q;
      await page.locator('#global-search-input').fill(title);
      await page.getByRole('option').filter({ hasText: title }).click();
      await page.waitForURL(route('ko', '/support#qa-faq-03-01'));
      await focusedQuestion(page, 'qa-faq-03-01');
      assert.equal(await page.locator('#faq-search').inputValue(), '');
      assert.equal(await page.locator('.faq-item').count(), faqs.length);
    } finally { await context.close(); }
  });

  for (const locale of [locales[0], ...(!dev ? ['en', 'es', 'vi'] : [])]) await check(`${locale}: native no-JavaScript access to all questions, source and legacy targets`, async () => {
    const { context, page } = await fixture({ width: 320, javaScriptEnabled: false });
    try {
      await go(page, route(locale, '/support'), false);
      assert.equal(await page.locator('.faq-item').count(), faqs.length);
      await page.locator('[data-faq-fallback] > summary').click();
      assert.ok(await page.locator('#qa-reward-withdrawal > summary').isVisible());
      await page.locator('#qa-reward-withdrawal > summary').click();
      assert.ok(await page.locator('#qa-reward-withdrawal a[data-source-ref]').first().isVisible());
      assert.equal(await page.locator('#faq-9').count(), 1);
      assert.equal(await page.locator('.source-preview-action').count(), 3);
      await noOverflow(page);
    } finally { await context.close(); }
  });

  for (const [width, theme] of [[320, 'light'], [390, 'dark'], [1440, 'light'], [1440, 'dark']]) await check(`${width} ${theme}: keyboard, enlarged text and accessibility`, async () => {
    const { context, page } = await fixture({ width, theme });
    try {
      await go(page, route('ko', '/support'));
      const summary = page.locator('#qa-project-structure > summary');
      await summary.focus(); await pressKey(page, 'Enter');
      assert.equal(await page.locator('#qa-project-structure').evaluate(node => node.open), true);
      await pressKey(page, 'Space');
      assert.equal(await page.locator('#qa-project-structure').evaluate(node => node.open), false);
      const violations = (await new AxeBuilder({ page }).include('#faq').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations;
      assert.deepEqual(violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) })), []);
      if (width === 320) await page.evaluate(() => {
        for (const node of document.querySelectorAll('#faq summary, #faq p, #faq button, #faq input, #faq small, #faq summary span')) {
          const size = parseFloat(getComputedStyle(node).fontSize); node.style.fontSize = `${size * 2}px`;
        }
      });
      await noOverflow(page);
      await page.locator('#faq').screenshot({ path: path.join(output, `ko-${width}-${theme}${width === 320 ? '-200text' : ''}.png`) });
    } finally { await context.close(); }
  });

  await check('no browser runtime errors', async () => { assert.deepEqual(errors, []); assert.deepEqual(hydrationErrors, []); });
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine, checkedAt: new Date().toISOString(), results, errors, hydrationErrors, privacy: 'Disposable loopback contexts; DNT/GPC; remote, API, PDF, media and non-GET transport blocked.' }, null, 2) + '\n');
}

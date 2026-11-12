import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { faqs, resolveFaq } from '../src/data/faq-catalog.ts';
import { matchesQuery } from '../src/lib/search.ts';
const nodeCount = faqs.filter(faq => faq.group === '노드' && matchesQuery([faq.q,faq.a,faq.detail||'',faq.caution||'',...faq.aliases].join(' '),'노드')).length;
const featuredCount = faqs.filter(faq=>faq.featured).length;
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/reading-context/faq-browser');
const results = [], errors = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function goto(page, route) {
  await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
}
async function filtered(page) {
  await page.locator('#faq-search').fill('노드');
  await page.getByRole('group', { name: 'FAQ 카테고리' }).getByRole('button', { name: '노드', exact: true }).click();
  await page.waitForFunction(count => document.querySelector('.faq-count')?.textContent === `${count}개 질문`, nodeCount);
}
async function assertReturned(page) {
  await page.waitForFunction(() => document.querySelector('#faq-search')?.value === '노드', null, { timeout: 4000 });
  assert.equal(await page.getByRole('group', { name: 'FAQ 카테고리' }).getByRole('button', { name: '노드', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.faq-count').innerText(), `${nodeCount}개 질문`);
  assert.deepEqual(await page.locator('.faq-item[open]').evaluateAll(items => items.map(item => item.id)), ['qa-node-price-supply', 'qa-node-benefit-comparison']);
  await page.waitForFunction(() => {
    const summary = document.querySelector('#qa-node-price-supply summary');
    const box = summary?.getBoundingClientRect();
    const header = document.querySelector('.site-header')?.getBoundingClientRect();
    return document.activeElement === summary && box && box.top >= (header?.bottom || 0) && box.top < innerHeight - 50;
  }, null, { timeout: 4000 });
  assert.equal(new URL(page.url()).search, '', 'local FAQ context keeps the public URL clean');
}
async function browseAndReturn(page, fragment = '#faq') {
  await goto(page, '/support' + fragment);
  const initialUrl = page.url(), initialLength = await page.evaluate(() => history.length);
  await filtered(page);
  if (!await page.locator('#qa-node-price-supply').evaluate(item => item.open)) await page.locator('#qa-node-price-supply summary').click();
  await page.locator('#qa-node-benefit-comparison summary').click();
  assert.equal(page.url(), initialUrl);
  assert.equal(await page.evaluate(() => history.length), initialLength, 'editing FAQ does not add history entries');
  await page.locator('#qa-node-price-supply a[href="/guides/node-basics"]').click();
  await page.waitForURL(base + '/guides/node-basics');
  await page.goBack(); await page.waitForURL(initialUrl);
  try { await assertReturned(page); }
  finally { await page.screenshot({ path: `${output}/back-${page.viewportSize().width}.png`, fullPage: true }); }
  await page.goForward(); await page.waitForURL(base + '/guides/node-basics');
  await page.goBack(); await page.waitForURL(initialUrl);
  await assertReturned(page);
}

try {
  for (const width of [1440, 390]) {
    await check(`${width}: browser Back restores query, category, both open questions and origin focus`, async () => {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
      try { await browseAndReturn(page); } finally { await context.close(); }
    });
    await check(`${width}: Back to a previously deep-linked FAQ preserves subsequent browsing edits`, async () => {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
      try { await browseAndReturn(page, '#faq-9'); } finally { await context.close(); }
    });
    await check(`${width}: native support section anchors preserve FAQ browsing and each history entry`, async () => {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
      const assertBrowse = async () => {
        assert.equal(await page.locator('#faq-search').inputValue(), '노드', 'section anchors keep the current FAQ query');
        assert.equal(await page.locator('.faq-count').innerText(), `${nodeCount}개 질문`);
        assert.equal(await page.getByRole('group', { name: 'FAQ 카테고리' }).getByRole('button', { name: '노드', exact: true }).getAttribute('aria-pressed'), 'true');
        assert.deepEqual(await page.locator('.faq-item[open]').evaluateAll(items => items.map(item => item.id)), ['qa-node-price-supply', 'qa-node-benefit-comparison']);
      };
      try {
        await goto(page, '/support#faq'); await filtered(page);
        await page.locator('#qa-node-price-supply summary').click(); await page.locator('#qa-node-benefit-comparison summary').click();
        const nav = page.getByRole('navigation', { name: '도움말 바로가기' });
        for (const [label, hash] of [['이메일 문의', '#inquiry'], ['공식 자료·링크 확인', '#resources-title'], ['질문 검색', '#faq']]) {
          await nav.getByRole('link', { name: label, exact: true }).click();
          await page.waitForURL(base + '/support' + hash);
          await page.waitForFunction(id => document.activeElement?.id === id, hash === '#inquiry' ? 'inquiry-title' : hash.slice(1));
          await assertBrowse();
        }
        await page.locator('#faq-search').fill('노드 종류');
        await page.waitForFunction(() => document.querySelector('.faq-count')?.textContent === '1개 질문');
        await page.goBack(); await page.waitForURL(base + '/support#resources-title');
        await assertBrowse();
        await page.goForward(); await page.waitForURL(base + '/support#faq');
        assert.equal(await page.locator('#faq-search').inputValue(), '노드 종류', 'Forward restores the edits belonging to that entry');
        await page.screenshot({ path: `${output}/section-anchors-${width}.png`, fullPage: true });
      } finally { await context.close(); }
    });
    await check(`${width}: explicit FAQ deep link and global search override browsing context`, async () => {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
      try {
        await goto(page, '/support#faq-9');
        await page.waitForFunction(() => document.activeElement === document.querySelector('#qa-node-price-supply summary'));
        assert.equal(await page.locator('#qa-node-price-supply').evaluate(item => item.open), true);
        await filtered(page);
        await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
        await page.locator('#global-search-input').fill('오디세이와 OneAI는 어떤 관계인가요?');
        await page.getByRole('option').filter({ hasText: resolveFaq('faq-1').q }).click();
        await page.waitForURL(base + '/support#qa-project-structure');
        await page.waitForFunction(() => document.activeElement === document.querySelector('#qa-project-structure summary'));
        assert.equal(await page.locator('#faq-search').inputValue(), '');
        assert.equal(await page.getByRole('group', { name: 'FAQ 카테고리' }).getByRole('button', { name: '전체', exact: true }).getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('.faq-count').innerText(), `${faqs.length}개 질문`);
        assert.equal(await page.locator('#qa-project-structure').evaluate(item => item.open), true);
        await waitForDocumentRequests(page);
        await page.reload({ waitUntil: 'networkidle' });
        await page.waitForFunction(() => document.activeElement === document.querySelector('#qa-project-structure summary'));
      } finally { await context.close(); }
    });
    await check(`${width}: empty result reset and query clear keep their existing focus and category behavior`, async () => {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      try {
        await goto(page, '/support#faq'); await filtered(page);
        await page.locator('#faq-search').fill('no-match-zzzz');
        await page.getByRole('button', { name: '질문 검색어 지우기', exact: true }).click();
        assert.equal(await page.locator('#faq-search').inputValue(), '');
        assert.equal(await page.locator('.faq-count').innerText(), `${nodeCount}개 질문`);
        assert.equal(await page.locator('#faq-search').evaluate(item => item === document.activeElement), true);
        await page.locator('#faq-search').fill('no-match-zzzz');
        await page.getByRole('button', { name: '전체 질문 보기', exact: true }).click();
        assert.equal(await page.locator('.faq-count').innerText(), `${faqs.length}개 질문`);
        assert.equal(await page.locator('#faq-search').evaluate(item => item === document.activeElement), true);
        assert.equal(await page.getByRole('group', { name: 'FAQ 카테고리' }).getByRole('button', { name: '전체', exact: true }).getAttribute('aria-pressed'), 'true');
      } finally { await context.close(); }
    });
    await check(`${width}: browser Back works when local and session storage are unavailable`, async () => {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      await context.addInitScript(() => {
        for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { configurable: true, get() { throw new DOMException('denied', 'SecurityError'); } });
      });
      const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
      try { await browseAndReturn(page); } finally { await context.close(); }
    });
    await check(`${width}: malformed history is ignored and a fresh support entry does not inherit another entry`, async () => {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
      try {
        await goto(page, '/support#faq'); await filtered(page);
        await page.locator('#qa-node-price-supply summary').click(); await page.locator('#qa-node-price-supply a[href="/guides/node-basics"]').click();
        await page.waitForURL(base + '/guides/node-basics');
        await goto(page, '/support#faq');
        assert.equal(await page.locator('#faq-search').inputValue(), '');
        assert.equal(await page.locator('.faq-count').innerText(), `${featuredCount}개 질문`);
        await page.evaluate(() => history.replaceState({ ...history.state, odysseyFaqBrowseV1: { query: 12, category: 'private', openIds: 'faq-9', inquiry: 'discard' } }, ''));
        await waitForDocumentRequests(page); await page.reload({ waitUntil: 'networkidle' });
        assert.equal(await page.locator('#faq-search').inputValue(), '');
        assert.equal(await page.locator('.faq-count').innerText(), `${featuredCount}개 질문`);
      } finally { await context.close(); }
    });
  }
  await check('JavaScript-disabled FAQ retains native questions and guide links', async () => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      await goto(page, '/support#faq');
      assert.equal(await page.locator('.faq-item').count(), faqs.length);
      await page.locator('[data-faq-fallback] > summary').click();
      await page.locator('#qa-node-price-supply summary').click();
      assert.equal(await page.locator('#qa-node-price-supply').evaluate(item => item.open), true);
      await page.locator('#qa-node-price-supply a[href="/guides/node-basics"]').click(); await page.waitForURL(base + '/guides/node-basics');
    } finally { await context.close(); }
  });
  await check('FAQ return has no browser runtime errors', async () => assert.deepEqual(errors, []));
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, results, errors }, null, 2));
  await browser.close();
}

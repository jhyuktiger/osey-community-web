import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { launchBrowser, navigateDocument, assertDocumentResponse, waitForDocumentRequests, pressKey } from './browser-engine.mjs';
import { participationChecklist } from '../src/data/participation-checklist.ts';

// Read-only native acceptance. No DOM/style/state fixtures are injected.
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:7615';
const origin = new URL(base);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname), 'Acceptance must run against loopback');
assert.equal(origin.protocol, 'http:');
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const baseline = process.env.TEST_BASELINE === '1';
const output = process.env.TEST_REPORT_DIR || `test-results/beginner-refinement-2026-10-29/native-${baseline ? 'baseline' : engine}`;
await fs.mkdir(output, { recursive: true });
const results = [], observations = [], diagnostics = [], blocked = [];
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const prefix = locale => locale === 'ko' ? '' : `/${locale}`;
const dictionaries = Object.fromEntries(await Promise.all(locales.slice(1).map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const translated = (locale, source) => { if (locale === 'ko') return source; assert.ok(dictionaries[locale][source], `${locale}: source key is translated`); return dictionaries[locale][source]; };
// Approved source statements captured from ae90110004d9d8f04cae05ec34d53af3618d9422.
// Keep immutable: later editorial changes must not silently change acceptance facts.
const originalChecklist = [
  { id: 'address', title: '어느 사이트에 접속하고 누가 운영하나요?', detail: '이 사이트에 연결된 주소는 ODYSSEY 공식 홈페이지입니다. 현재 가입·결제 창구로 확인된 주소는 아닙니다.', currentCheck: '실제 참여 주소와 해당 서비스의 운영 주체.', links: [['wallet-check', 1]] },
  { id: 'network', title: '결제와 수수료에는 어떤 지갑·네트워크·코인을 쓰나요?', detail: '본사 Q&A(2026년 10월 기준, 제3장 2번·PDF 6쪽)는 BOT Chain·BSC 입금을 지원하며 가스용 BNB 보유를 권장한다고 설명합니다. 지원 지갑과 이용 시점의 자산·네트워크는 다시 대조하세요.', currentCheck: '이용할 서비스의 지원 지갑·네트워크와 결제·수수료 자산.', links: [['wallet-check', 2]] },
  { id: 'referrer', title: '추천인은 언제 정하고 나중에 바꿀 수 있나요?', detail: '추천 보상 구조는 발표자료에 설명되어 있지만, 추천인 지정·변경 규칙은 확인되지 않았습니다.', currentCheck: '추천인 필수 여부, 입력 시점과 가입 후 변경 가능 여부.', links: [['signup-guide', 4]] },
  { id: 'subscription', title: '구독·교육을 계속 이용하려면 무엇을 유지해야 하나요?', detail: 'V5는 OneAI Plus 유지와 월 20달러를 제시합니다. 본사 Q&A(2026년 10월 기준, 제9장 7번·PDF 16쪽)는 노드 보유자의 교육·트레이닝·커뮤니티 참여 의무와 장기 미활동 시 자격 회수 가능성도 설명합니다.', currentCheck: '현행 요금, 필수 교육·자격 유지 기준과 구독 만료 후 처리.', links: [['signup-guide', 5]] },
  { id: 'withdrawal', title: '출금 시점·수수료·중도 해제 조건은 무엇인가요?', detail: '본사 Q&A(2026년 10월 기준, 제7장 3–6번·PDF 12–13쪽)는 원금의 기간별 선형 해제와 중도 해지 불가를 구분합니다. 리워드는 출금 시점별 수수료가 다르고 USDT 동적 리워드는 T+1만 가능하므로 보상 종류별로 확인하세요.', currentCheck: '출금 가능 시점·수수료와 선택한 기간의 중도 해제·만기 처리.', links: [['rewards-and-withdrawals', 2], ['staking-howto', 1]] },
];
let activeCase = 'setup';
const browser = await launchBrowser();

async function fixture(width = 390, scheme = 'light', javaScriptEnabled = true) {
  const context = await browser.newContext({ viewport: { width, height: width >= 1000 ? 1000 : 844 }, colorScheme: scheme, reducedMotion: 'reduce', javaScriptEnabled, serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    const forbidden = url.origin !== origin.origin || !['GET', 'HEAD'].includes(request.method()) || request.resourceType() === 'media' || /\/api(?:\/|$)|cloudflareinsights|\/cdn-cgi\/rum|google-analytics|googletagmanager|youtube.*\/embed/iu.test(url.href);
    if (forbidden) { blocked.push({ case: activeCase, url: url.href, method: request.method(), type: request.resourceType() }); return route.abort('blockedbyclient'); }
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => diagnostics.push({ case: activeCase, kind: 'pageerror', message: error.message, url: page.url() }));
  page.on('console', message => { if (message.type() === 'error') diagnostics.push({ case: activeCase, kind: 'console', message: message.text(), location: message.location() }); });
  page.on('response', response => { if (response.status() >= 400) diagnostics.push({ case: activeCase, kind: 'response', status: response.status(), url: response.url() }); });
  page.on('requestfailed', request => diagnostics.push({ case: activeCase, kind: 'requestfailed', message: request.failure()?.errorText, url: request.url(), method: request.method() }));
  return { context, page };
}
async function close({ context, page }) { try { await waitForDocumentRequests(page); } finally { await context.close(); } }
async function go(page, route) { await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route); }
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  activeCase = name;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { process.exitCode = 1; results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}
async function fits(page, selector = '.node-choice, .node-comparison-jump, .comparison-actions > *, .node-comparison-summary button, [data-checklist-item] a, [data-checklist-detail] > summary') {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Document has no horizontal overflow');
  const width = await page.evaluate(() => innerWidth);
  const controls = await page.locator(selector).evaluateAll(nodes => nodes.filter(node => node.getClientRects().length).map(node => {
    const r = node.getBoundingClientRect(); return { text: node.textContent.trim(), x: r.x, right: r.right, height: r.height, client: node.clientWidth, scroll: node.scrollWidth };
  }));
  for (const control of controls) {
    assert.ok(control.height >= 43.9, `44px control target: ${control.text} (${control.height})`);
    assert.ok(control.x >= -1 && control.right <= width + 1, `Control fits viewport: ${control.text}`);
    assert.ok(control.scroll <= control.client + 1, `Control text wraps without clipping: ${control.text}`);
  }
}
async function measureJump(page) {
  await page.locator('.node-comparison-jump').click();
  await page.waitForFunction(() => document.activeElement?.id === 'node-comparison-title');
  const measurement = await page.evaluate(() => {
    const rect = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
    const header = document.querySelector('header');
    const h = header.getBoundingClientRect();
    const sticky = ['fixed', 'sticky'].includes(getComputedStyle(header).position) && h.bottom > 0 && h.top < innerHeight ? h.bottom : 0;
    return { viewport: { width: innerWidth, height: innerHeight }, heading: rect('#node-comparison-title'), region: rect('.node-comparison-scroll'), firstActualRow: rect('.node-comparison-table tbody tr'), firstPrice: rect('.node-comparison-table tbody tr td'), tableHead: rect('.node-comparison-table thead'), stickyHeaderBottom: sticky, focused: document.activeElement?.id };
  });
  observations.push({ case: activeCase, jump: measurement });
  return measurement;
}
async function jumpAcceptance(page) {
  const m = await measureJump(page);
  assert.ok(m.heading.top >= m.stickyHeaderBottom - 1 && m.heading.bottom <= m.viewport.height, 'Comparison heading is visible below the sticky header');
  assert.ok(m.firstActualRow.top >= m.region.top - 1 && m.firstActualRow.bottom <= m.region.bottom + 1, 'First real tbody row is not clipped by comparison overflow region');
  assert.ok(m.firstActualRow.bottom <= 780, `First actual price row ends by y=780; measured ${m.firstActualRow.bottom}`);
  assert.ok(m.firstPrice.top >= m.stickyHeaderBottom && m.firstPrice.bottom <= 780, 'Actual data values, not table header, are visible in the viewport');
}
async function screenshot(page, name) { await page.screenshot({ path: `${output}/${name}.png` }); }

async function verifyChecklist(page, locale, keyboard = false) {
  assert.equal(await page.locator('[data-checklist-item]').count(), 5, 'Five original checklist questions remain');
  assert.equal(await page.locator('[data-checklist-item] a').count(), 6, 'Six original guide destinations remain');
  const reports = [];
  for (const item of originalChecklist) {
    const row = page.locator(`[data-checklist-item="${item.id}"]`), answer = row.locator(`[data-checklist-answer="${item.id}"]`), detail = row.locator('details[data-checklist-detail]'), condition = row.locator(`[data-checklist-current-check="${item.id}"]`);
    assert.equal(await row.getAttribute('id'), `checklist-${item.id}`);
    assert.ok((await row.textContent()).includes(translated(locale, item.title)), 'Original question retained');
    assert.equal(await detail.count(), 1, 'Each source answer is in native details');
    assert.equal(await detail.evaluate(element => element.open), false, 'Technical detail is initially closed');
    assert.ok(await answer.isVisible() && await condition.isVisible(), 'Everyday action and current check are visible before expanding');
    const answerText = (await answer.innerText()).trim();
    assert.ok(answerText.length >= 8 && answerText.length <= 350, 'Everyday action is concise and substantive');
    assert.notEqual(answerText, translated(locale, item.detail), 'The initial answer is shorter plain guidance');
    assert.ok((await detail.textContent()).includes(translated(locale, item.detail)), 'Complete original statement, dates, numbers and qualifications remain verbatim');
    const merged = participationChecklist.find(current => current.id === item.id);
    assert.ok(merged);
    assert.equal(await answer.getAttribute('data-checklist-current-check'), item.id, 'Official-check status and action form one visible instruction');
    assert.ok((await condition.innerText()).includes(translated(locale, '공식 확인 필요:')), 'Official verification is still required');
    assert.ok((await condition.innerText()).includes(translated(locale, merged.answer)), 'All merged verification conditions remain visible');
    if (locale === 'ko') assert.doesNotMatch(answerText, /Q&A|PDF|BSC|BNB|T\+1|선형/u, 'Technical shorthand is explained after opening detail');
    else assert.doesNotMatch(answerText + await condition.innerText() + await detail.textContent(), /[가-힣]/u, 'Changed checklist surface has no Korean fallback');
    for (const [guide, section] of item.links) assert.equal(await row.locator(`a[href*="/${guide}?"]`).getAttribute('href'), `${prefix(locale)}/guides/${guide}?checklist=${item.id}#section-${section}`);
    const summary = detail.locator(':scope > summary');
    assert.equal(await summary.count(), 1);
    if (keyboard) { await summary.focus(); await pressKey(page, 'Enter'); }
    else await summary.click();
    assert.equal(await detail.evaluate(element => element.open), true, 'Native disclosure opens');
    assert.ok((await detail.innerText()).includes(translated(locale, item.detail)), 'Full source answer is visible when expanded');
    await fits(page);
    if (keyboard) { assert.equal(await summary.evaluate(element => element === document.activeElement), true, 'Keyboard focus stays on summary'); await pressKey(page, 'Space'); }
    else await summary.click();
    assert.equal(await detail.evaluate(element => element.open), false, 'Native disclosure closes');
    reports.push({ id: item.id, answer: answerText, oldStatementRetained: true, guideRoutesRetained: true });
  }
  observations.push({ case: activeCase, checklist: reports });
  await fits(page);
}
async function verifyNodeIntro(page, locale) {
  const lead = await page.locator('.page-intro .lead').innerText();
  if (locale === 'ko') assert.match(lead, /참여금액과 혜택 조건이 다른 네 가지 참여 유형/u);
  else {
    assert.doesNotMatch(lead, /[가-힣]/u);
    const source = '자료에서 노드는 참여금액과 혜택 조건이 다른 네 가지 참여 유형으로 제시됩니다.';
    assert.equal(lead, translated(locale, source), 'Existing plain definition leads translated intro');
  }
  const position = await page.locator('.page-intro .lead').boundingBox(), policy = await page.locator('#node-policy').boundingBox();
  assert.ok(position.y < policy.y, 'Plain definition precedes policy details');
  assert.equal(await page.locator('.node-choice').count(), 4);
  const policyCells = await page.locator('#node-policy tbody td').allTextContents();
  assert.deepEqual(policyCells, ['25%', '20%', '25%', '20%']);
  assert.equal(await page.locator('#node-policy time[datetime="2026-11-08"]').count(), 1);
  assert.equal(await page.locator('#node-policy time[datetime="2026-10-16"]').count(), 1);
  assert.equal(await page.locator('#node-policy [data-policy-source]').getAttribute('href'), '/sources/odyssey-node-benefits-postponement-notice.jpg');
  if (locale === 'ko') assert.match(await page.locator('#node-policy').innerText(), /컴퓨팅.*현금 수익률이 아닙니다/u, 'Policy keeps computing-benefit scope');
  else assert.doesNotMatch(await page.locator('#node-policy').innerText(), /[가-힣]/u);
  const table = page.locator('.node-comparison-table');
  assert.equal(await table.locator(':scope > caption').count(), 1, 'Semantic table caption remains associated');
  const caption = await table.locator(':scope > caption').textContent();
  const sourceCaption = translated(locale, 'V5 발표자료 39쪽의 노드별 조건 · 두 컴퓨팅 혜택의 조정 시행은 2026.11.01에서 2026.11.08로 연기');
  assert.ok(caption.includes(sourceCaption), 'Complete original caption retains source, dated conditions and new-registration scope');
  const snapshot = await table.ariaSnapshot();
  assert.ok(snapshot.includes(sourceCaption.slice(0, 30)) && snapshot.includes('2026'), 'Visually compact caption remains exposed with table in accessibility tree');
  const cellSizes = await table.locator('tbody th, tbody td').evaluateAll(cells => cells.map(cell => parseFloat(getComputedStyle(cell).fontSize)));
  assert.ok(cellSizes.every(size => size >= 14), 'Comparison body type remains at least 14px');
  await fits(page);
}
async function allRows(page) {
  const toggle = page.locator('.node-comparison-summary button');
  if (await toggle.count() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
  assert.equal(await page.locator('.node-comparison-table tbody tr:visible').count(), 9, 'All nine rows are available');
  return page.locator('.node-comparison-table tbody tr').evaluateAll(rows => rows.map(row => ({ label: row.querySelector('th').textContent, values: [...row.querySelectorAll('td')].map(cell => cell.textContent) })));
}
async function verifyKoreanFacts(page) {
  const snapshot = await allRows(page);
  assert.deepEqual(snapshot.map(row => row.values), [
    ['1,000 U', '5,000 U', '10,000 U', '30,000 U'], ['10,000개', '1,000개', '300개', '100개'], ['제공 표기', '제공 표기', '제공 표기', '제공 표기'],
    ['25% → 20%', '25% → 20%', '25% → 20%', '25% → 20%'], ['25% → 20%', '25% → 20%', '25% → 20%', '25% → 20%'],
    ['100%', '100%', '150%', '200%'], ['항목 미기재', '항목 미기재', '제공 표기', '제공 표기'], ['1개월', '6개월', '12개월', '36개월'], ['100% 상당', '100% 상당', '150% 상당', '200% 상당'],
  ], 'All original price/quantity/benefit/subscription values remain');
  const qualifiers = [
    /원문 U 단위 · 환산 별도 확인/u, /현재 잔량 아님/u, null,
    /컴퓨팅 혜택 · 현금 수익률 아님 · 2026\.11\.01 신규 가입부터 20%/u,
    /컴퓨팅 혜택 · 현금 수익률 아님 · 2026\.11\.01 신규 가입부터 20%/u,
    /상대 가중치 · 현금 수익률 아님/u, /실제 분배 조건 확인 필요/u, null, /실제 부여 조건 확인 필요/u,
  ];
  qualifiers.forEach((qualification, index) => { if (qualification) assert.match(snapshot[index].label, qualification); });
  return snapshot;
}

try {
  if (baseline) {
    await check('RED OSEY1: plain node definition appears in PageIntro lead', async () => {
      const f = await fixture(390);
      try { await go(f.page, '/nodes'); const lead = await f.page.locator('.page-intro .lead').innerText(); observations.push({ case: activeCase, lead }); assert.match(lead, /참여금액과 혜택 조건이 다른 네 가지 참여 유형/u); }
      finally { await close(f); }
    });
    await check('RED OSEY2: technical checklist statements live in closed native details', async () => {
      const f = await fixture(390);
      try { await go(f.page, '/start#participation-checklist'); const count = await f.page.locator('details[data-checklist-detail]').count(); observations.push({ case: activeCase, nativeTechnicalDetails: count, answer: await f.page.locator('[data-checklist-answer="network"]').innerText() }); assert.equal(count, 5, 'Each answer retains source material inside closed native details'); }
      finally { await close(f); }
    });
    await check('RED OSEY3: 320 native jump shows real price row by y780', async () => {
      const f = await fixture(320);
      try { await go(f.page, '/nodes'); await screenshot(f.page, 'ko-320-before-jump'); await jumpAcceptance(f.page); }
      finally { await screenshot(f.page, 'ko-320-after-jump'); await close(f); }
    });
  } else {
    for (const [width, scheme] of [[320, 'light'], [390, 'light'], [390, 'dark'], [1440, 'light']]) await check(`KO nodes@${width}-${scheme}: plain definition, native comparison visibility, controls and source`, async () => {
      const f = await fixture(width, scheme);
      try {
        await go(f.page, '/nodes');
        assert.equal(await f.page.locator('html').getAttribute('data-theme'), scheme);
        await verifyNodeIntro(f.page, 'ko');
        if (width <= 760) await jumpAcceptance(f.page);
        else { await f.page.locator('#node-comparison-title').scrollIntoViewIfNeeded(); await allRows(f.page); }
        if (width === 320 || width === 390 && scheme === 'dark' || width === 1440) await screenshot(f.page, `ko-nodes-${width}-${scheme}`);
        await fits(f.page);
      } finally { await close(f); }
    });
    for (const [width, scheme] of [[320, 'light'], [390, 'dark'], [1440, 'light']]) await check(`KO start@${width}-${scheme}: action first, source preservation and native keyboard disclosures`, async () => {
      const f = await fixture(width, scheme);
      try {
        await go(f.page, '/start#participation-checklist');
        assert.equal(await f.page.locator('html').getAttribute('data-theme'), scheme);
        await verifyChecklist(f.page, 'ko', true);
        await f.page.locator('#participation-checklist').scrollIntoViewIfNeeded();
        if (width === 320 || width === 390) await screenshot(f.page, `ko-start-${width}-${scheme}-closed`);
      } finally { await close(f); }
    });
    for (const locale of locales.slice(1)) await check(`${locale}@390: translated nodes and checklist wrap with 44px controls`, async () => {
      const f = await fixture();
      try {
        await go(f.page, `${prefix(locale)}/nodes`);
        assert.equal(await f.page.locator('html').getAttribute('lang'), locale);
        await verifyNodeIntro(f.page, locale);
        const m = await measureJump(f.page);
        assert.ok(m.heading.top >= m.stickyHeaderBottom - 1 && m.heading.bottom <= m.viewport.height, 'Localized comparison heading clears sticky header');
        await allRows(f.page); await fits(f.page);
        await go(f.page, `${prefix(locale)}/start#participation-checklist`);
        assert.equal(await f.page.locator('html').getAttribute('lang'), locale);
        await verifyChecklist(f.page, locale);
      } finally { await close(f); }
    });
    await check('KO@390: query, keyboard selection, history, all nine values, policy qualifiers and empty recovery', async () => {
      const f = await fixture();
      try {
        const { page } = f;
        await go(page, '/nodes?nodes=explorer,warrior,sage,captain');
        await page.waitForFunction(() => document.querySelectorAll('.node-choice input:checked').length === 4);
        const full = await verifyKoreanFacts(page);
        const toggle = page.locator('.node-comparison-summary button');
        await toggle.click();
        assert.equal(await page.locator('.node-comparison-table tbody tr:visible').count(), 6, 'Difference filter shows six differing rows for all types');
        const filtered = await page.locator('.node-comparison-table tbody tr').evaluateAll(rows => rows.map(row => ({ label: row.querySelector('th').textContent, values: [...row.querySelectorAll('td')].map(cell => cell.textContent) })));
        assert.deepEqual(filtered, full, 'Filtering never changes source values or qualifications');
        await toggle.click();
        const captain = page.locator('.node-choice input').nth(3); await captain.focus(); await pressKey(page, 'Space');
        await page.waitForFunction(() => new URL(location.href).searchParams.get('nodes') === 'explorer,warrior,sage');
        assert.equal(new URL(page.url()).searchParams.get('nodes'), 'explorer,warrior,sage');
        await page.goBack();
        await page.waitForFunction(() => document.querySelectorAll('.node-choice input:checked').length === 4);
        assert.deepEqual(await verifyKoreanFacts(page), full, 'Back restores all four types and exact values');
        await page.goForward();
        await page.waitForFunction(() => document.querySelectorAll('.node-choice input:checked').length === 3);
        await page.locator('.comparison-actions button').nth(1).click();
        assert.equal(new URL(page.url()).searchParams.get('nodes'), '');
        assert.ok(await page.locator('.node-comparison-empty').isVisible());
        await page.locator('.node-comparison-empty button').click();
        assert.equal(new URL(page.url()).searchParams.get('nodes'), 'explorer,warrior');
        assert.equal(await page.locator('.node-choice input:checked').count(), 2);
        await page.locator('.comparison-actions button').first().click();
        assert.equal(new URL(page.url()).searchParams.get('nodes'), 'explorer,warrior,sage,captain');
        await verifyKoreanFacts(page);
        const region = page.locator('.node-comparison-scroll');
        await region.scrollIntoViewIfNeeded(); await region.focus();
        await region.hover(); await page.mouse.wheel(200, 0);
        await page.waitForFunction(() => document.querySelector('.node-comparison-scroll').scrollLeft > 0);
        await page.mouse.wheel(0, 230);
        await page.waitForFunction(() => document.querySelector('.node-comparison-scroll').scrollTop > 0);
        assert.equal(await region.evaluate(element => element === document.activeElement), true, 'Scrollable comparison retains keyboard focus');
        assert.equal(await page.locator('.node-comparison-table thead th').first().evaluate(element => getComputedStyle(element).position), 'sticky');
        assert.equal(await page.locator('.node-comparison-table tbody th').first().evaluate(element => getComputedStyle(element).position), 'sticky');
        await fits(page);
        await go(page, '/start#participation-checklist');
        await page.locator('[data-checklist-item="network"] a').click();
        await page.waitForURL('**/guides/wallet-check?checklist=network#section-2');
        await page.waitForFunction(() => document.activeElement?.id === 'section-2');
        await page.locator('[data-checklist-return="network"]').last().click();
        await page.waitForURL('**/start#checklist-network');
        await page.waitForFunction(() => document.activeElement?.id === 'checklist-network');
        assert.equal(await page.locator('[data-checklist-item="network"] details').evaluate(element => element.open), false, 'Native guide return retains closed source detail');
      } finally { await close(f); }
    });
    await check('KO@320 no-JavaScript: native details, original source text, six guide links and all nine node rows', async () => {
      const f = await fixture(320, 'light', false);
      try {
        const { page } = f;
        await go(page, '/start#participation-checklist');
        await verifyChecklist(page, 'ko', true);
        await page.locator('[data-checklist-item="withdrawal"] a').last().click();
        await page.waitForURL('**/guides/staking-howto?checklist=withdrawal#section-1');
        await go(page, '/nodes');
        await verifyNodeIntro(page, 'ko');
        assert.equal(await page.locator('.node-comparison-table tbody tr:visible').count(), 9);
        assert.equal(await page.locator('.node-comparison-table tbody td:visible').count(), 18);
        await page.locator('.node-comparison-jump').click();
        assert.equal(new URL(page.url()).hash, '#node-comparison-title', 'Native anchor works without JavaScript');
        await fits(page);
      } finally { await close(f); }
    });
    await check('native browser diagnostics retain ordinary RSC failures and have no uncaught or HTTP errors', async () => {
      const important = diagnostics.filter(item => item.kind === 'pageerror' || item.kind === 'response' || item.kind === 'console' && !blocked.some(request => item.location?.url === request.url));
      assert.deepEqual(important, [], 'No uncaught page, HTTP, or unguarded console errors. Full request diagnostics are saved.');
    });
    assert.ok(results.length > 0, 'Refuse empty acceptance success');
  }
} finally {
  await browser.close();
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, engine, baseline, results, observations, diagnostics, blocked, limitations: ['Native Chromium/WebKit automation on loopback; no off-origin, media, API, telemetry or mutation requests.', 'Synthetic viewport and prefers-color-scheme exercise CSS/native controls; no physical device, screen reader or external-service testing.', 'Console, HTTP and request diagnostics are retained, including ordinary RSC failures; intentional guarded requests are listed separately.'] }, null, 2) + '\n');
}

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';

const { chromium } = createRequire(path.resolve('package.json'))('playwright');
const origin = new URL(process.env.SEA_TEST_BASE_URL || 'http://127.0.0.1:3043');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname)
  && ['http:', 'https:'].includes(origin.protocol) && origin.pathname === '/'
  && !origin.search && !origin.hash && !origin.username && !origin.password,
'Active return-summary checks are loopback-only');
const base = origin.origin;
const dir = process.env.SEA_RETURN_ARTIFACTS || '/private/tmp/osey-sea-return-summary';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const errors = [], gpuErrors = [], pages = new Map(), log = [];
const action = name => '[data-action="' + name + '"]';
const returnAction = name => '#sea-return-summary [data-return-action="' + name + '"]';
const summary = page => page.locator('#sea-return-summary');
const pass = message => { log.push('PASS ' + message); console.log('PASS', message); };

async function panel(page, name) {
  await page.locator('#sea-app[data-panel="' + name + '"]').waitFor({ state: 'attached' });
}
async function closePanel(page) {
  await page.locator('.sea-sheet-close').click();
  await page.locator('#sea-app:not([data-panel])').waitFor({ state: 'attached' });
}
async function enter(name, url = '/sea', { saved, width = 390, height = 844, touch = true } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch,
    serviceWorkers: 'block', ...(saved ? { storageState: saved } : {}) });
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  const observations = { packets: [], reads: 0, acknowledgements: 0 };
  pages.set(page, observations);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /Shader|WebGL|GL_INVALID/i.test(message.text())) gpuErrors.push(message.text());
  });
  page.on('request', request => {
    if (request.method() !== 'POST' || !new URL(request.url()).pathname.startsWith('/api/sea/')) return;
    const body = request.postDataJSON();
    if (body?.action === 'reply-read') observations.reads++;
    if (body?.action === 'ack-results') observations.acknowledgements++;
  });
  page.on('websocket', socket => socket.on('framereceived', frame => {
    try { observations.packets.push(JSON.parse(frame.payload)); } catch { /* Non-JSON frames are not game events. */ }
  }));
  await page.goto(new URL(url, base).href, { waitUntil: 'domcontentloaded' });
  await page.locator('#sea-enter-button:enabled').click();
  if (!saved) {
    await panel(page, 'profile');
    await page.locator('#sea-name-input').fill(name);
    await page.locator(action('save-profile')).click();
  }
  await page.locator('#sea-app[data-connection="connected"]:not([data-panel="profile"])').waitFor({ state: 'attached' });
  return page;
}
async function api(page, room, endpoint, body) {
  const result = await page.evaluate(async ({ url, body }) => {
    const response = await fetch(url, { method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, value: await response.json() };
  }, { url: '/api/sea/rooms/' + room + endpoint, body });
  assert.ok(result.status >= 200 && result.status < 300, 'local fixture API accepted ' + (body?.action || endpoint) + ': ' + result.status);
  return result.value;
}
async function unread(page, room) {
  const replies = await api(page, room, '/boats', { action: 'reply-list' });
  const sled = await api(page, room, '/sled');
  return { replies: replies.threads.filter(thread => thread.role === 'owner' && thread.unread).length,
    sled: sled.inbox.unreadCount };
}
function assertNoAcknowledgement(page) {
  const observed = pages.get(page);
  assert.equal(observed.reads, 0, 'showing summary or opening a list must not mark a reply read');
  assert.equal(observed.acknowledgements, 0, 'showing summary or opening a list must not acknowledge sled receipts');
}
async function readySummary(page) {
  assert.equal(await summary(page).count(), 1, 'returning visitor has the nonmodal #sea-return-summary');
  await summary(page).waitFor({ state: 'visible' });
  await page.locator('#sea-unread-replies:not([hidden])').waitFor({ state: 'visible' });
  await page.locator('#sea-sled-inbox-badge:not([hidden])').waitFor({ state: 'visible' });
  assert.equal((await page.locator('#sea-unread-replies').innerText()).trim(), '1');
  assert.equal((await page.locator('#sea-sled-inbox-badge').innerText()).trim(), '1');
  assert.match(await page.locator(returnAction('boat-replies')).innerText(), /\b1\b/, 'reply action displays exactly one confirmed unread reply');
  assert.match(await page.locator(returnAction('sled-inbox')).innerText(), /\b1\b/, 'result action displays exactly one confirmed unread result');
  for (const name of ['boat-replies', 'sled-inbox']) assert.equal(await page.locator(returnAction(name)).isVisible(), true, name + ' is directly available');
  assert.equal(await page.locator('#sea-app').getAttribute('data-panel'), null, 'summary does not open a sheet');
  assert.equal(await summary(page).getAttribute('role'), null, 'summary is an ordinary nonmodal section');
  assert.equal(await summary(page).getAttribute('aria-modal'), null);
  assert.equal(await summary(page).evaluate(element => element.contains(document.activeElement)), false, 'arrival summary does not steal focus');
  assert.equal(await page.locator('#sea-first-step').isVisible(), false);
  assertNoAcknowledgement(page);
}
async function reachableSummary(page, label) {
  const viewport = page.viewportSize();
  const box = await summary(page).boundingBox();
  assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width + 1
    && box.y + box.height <= viewport.height + 1, label + ' summary fits the viewport');
  for (const button of await summary(page).locator('button:visible').all()) {
    assert.ok(await button.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return rect.height >= 44 && rect.width >= 44 && rect.left >= 0 && rect.top >= 0
        && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1
        && document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest('button') === element;
    }), label + ' summary control is visible, 44px and unobstructed');
  }
  assert.ok(await summary(page).evaluate(element => {
    const card = element.getBoundingClientRect();
    return ['#sea-joystick', '#sea-context-button'].every(selector => {
      const other = document.querySelector(selector);
      if (!other || !other.getClientRects().length) return true;
      const rect = other.getBoundingClientRect();
      return card.bottom <= rect.top || card.top >= rect.bottom || card.right <= rect.left || card.left >= rect.right;
    });
  }), label + ' summary does not cover movement or the context action');
  await page.screenshot({ path: path.join(dir, label + '.png') });
}
async function visibleFocus(page) {
  assert.ok(await page.evaluate(() => {
    const node = document.activeElement;
    return node && node !== document.body && node.isConnected && node.getClientRects().length > 0
      && !node.closest('[hidden],[inert],#sea-return-summary');
  }), 'closing the destination restores focus to an existing visible control');
}
async function challengeRun(page) {
  await panel(page, 'sled-records');
  const before = pages.get(page).packets.length;
  await page.locator(action('sled-record-start')).click();
  const deadline = Date.now() + 10000;
  while (!pages.get(page).packets.slice(before).some(event => event.type === 'sled-race' && event.race?.ghost)) {
    const blocked = pages.get(page).packets.slice(before).find(event => ['sled-blocked', 'travel-blocked'].includes(event.type));
    assert.equal(blocked, undefined, 'real friend challenge start was rejected: ' + JSON.stringify(blocked));
    assert.ok(Date.now() < deadline, 'real friend challenge start produced no acceptance or rejection');
    await page.waitForTimeout(50);
  }
  await page.locator('#sea-app[data-sled-riding]').waitFor({ state: 'attached' });
  await panel(page, 'sled-result');
  const result = pages.get(page).packets.filter(event => event.type === 'sled-result').at(-1);
  assert.ok(result?.ghost && Number.isFinite(result.results[0]?.timeMs), 'a real completed ghost challenge produced the receipt');
  return result;
}
async function hiddenLifecycle(page) {
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal(await summary(page).isVisible(), false, 'background document keeps summary hidden');
  const before = pages.get(page).packets.length;
  const repliesRefreshed = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/boats') && response.request().postDataJSON()?.action === 'reply-list');
  const sledRefreshed = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/sled'));
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.locator('#sea-app[data-connection="connected"]').waitFor({ state: 'attached' });
  await Promise.all([repliesRefreshed, sledRefreshed].map(async response => (await response).finished()));
  assert.ok(pages.get(page).packets.slice(before).some(event => event.type === 'snapshot'), 'foreground received a fresh world snapshot');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  assert.equal(await summary(page).isVisible(), false, 'reconnection does not resurrect dismissed summary');
}

try {
  let owner = await enter('Return owner');
  await owner.locator('#sea-first-step [data-go="dock"]').click();
  await panel(owner, 'compose');
  await owner.locator('#sea-letter-input').fill('Local return-summary fixture');
  const launched = owner.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/boats') && Boolean(response.request().postDataJSON()?.launchId));
  await owner.locator(action('launch')).click();
  const { boat } = await (await launched).json();
  await owner.locator('#sea-app:not([data-panel])').waitFor({ state: 'attached' });
  const room = new URL(owner.url()).searchParams.get('room');
  assert.ok(room && boat?.id);
  const { thread } = await api(owner, room, '/boats', { action: 'reply-create', boatId: boat.id });
  assert.ok(thread?.token);
  await owner.locator('#sea-map-button').click();
  await panel(owner, 'map');
  await owner.locator('.sea-map-pin').filter({ hasText: '썰매장' }).click();
  await owner.locator('#sea-context-button').filter({ hasText: '썰매 타기' }).click();
  await panel(owner, 'sled');
  await owner.locator(action('sled-solo')).click();
  await panel(owner, 'sled-result');
  await owner.locator(action('sled-records')).click();
  await panel(owner, 'sled-records');
  await owner.locator(action('sled-record-share')).click();
  await owner.locator('#sea-sled-challenge-link').waitFor();
  const challengeUrl = await owner.locator('#sea-sled-challenge-link').inputValue();
  const ownerState = await owner.context().storageState();
  await owner.context().close();
  pass('owner launched a real boat, completed a real sled run and went offline');

  let friend = await enter('Return friend', challengeUrl, { width: 844, height: 390 });
  await api(friend, room, '/boats', { action: 'reply-open', token: thread.token });
  await api(friend, room, '/boats', { action: 'reply-send', threadId: thread.threadId, text: 'Local fixture reply' });
  await challengeRun(friend);
  const friendState = await friend.context().storageState();
  await friend.context().close();
  pass('friend replied and completed the shared ghost run while owner was offline');

  owner = await enter('Return owner', '/sea', { saved: ownerState });
  await readySummary(owner);
  assert.deepEqual(await unread(owner, room), { replies: 1, sled: 1 });
  for (const [width, height] of [[390,844], [844,390], [568,320]]) {
    await owner.setViewportSize({ width, height });
    await reachableSummary(owner, 'return-' + width + 'x' + height);
  }
  await owner.setViewportSize({ width: 390, height: 844 });
  await owner.locator(returnAction('boat-replies')).click();
  await panel(owner, 'boat-replies');
  await owner.locator('.sea-boat-replies .sea-boat-row').waitFor();
  assert.deepEqual(await unread(owner, room), { replies: 1, sled: 1 }, 'opening a list preserves both unread sources');
  assertNoAcknowledgement(owner);
  await closePanel(owner);
  await visibleFocus(owner);
  assert.equal(await summary(owner).isVisible(), false, 'summary action consumes the card before its sheet closes');
  await hiddenLifecycle(owner);
  assertNoAcknowledgement(owner);
  await owner.context().close();
  pass('portrait/short landscape summary, reply list, preserved unread state and stable closing focus');

  const desktop = await enter('Return owner', '/sea', { saved: ownerState, width: 1440, height: 900, touch: false });
  await readySummary(desktop);
  await reachableSummary(desktop, 'return-desktop');
  await desktop.locator(returnAction('sled-inbox')).click();
  await panel(desktop, 'sled-inbox');
  await desktop.locator('.sea-sled-inbox[aria-busy="false"]').waitFor();
  assert.deepEqual(await unread(desktop, room), { replies: 1, sled: 1 });
  assertNoAcknowledgement(desktop);
  await closePanel(desktop);
  await visibleFocus(desktop);
  assert.equal(await summary(desktop).isVisible(), false);
  await desktop.context().close();
  pass('fine-pointer desktop summary routes to results without acknowledging them');

  const backgrounded = await enter('Return owner', '/sea', { saved: ownerState });
  await readySummary(backgrounded);
  await hiddenLifecycle(backgrounded);
  assertNoAcknowledgement(backgrounded);
  await backgrounded.context().close();
  pass('a visible summary is suppressed on backgrounding and stays consumed after confirmed reconnect refresh');

  owner = await enter('Return owner', '/sea', { saved: ownerState });
  await readySummary(owner);
  await owner.locator('#sea-return-summary ' + action('return-summary-dismiss')).click();
  await visibleFocus(owner);
  assert.equal(await summary(owner).isVisible(), false);
  // The owner ended the seed run at the landing; keep that real landing clear for the friend's next run.
  await owner.locator('#sea-map-button').click();
  await panel(owner, 'map');
  await owner.locator('.sea-map-pin').filter({ hasText: '달빛바다' }).click();
  await owner.locator('#sea-app[data-zone="shore"]:not([data-travelling])').waitFor({ state: 'attached' });
  const beforeLive = pages.get(owner).packets.length;
  friend = await enter('Return friend', challengeUrl, { saved: friendState, width: 844, height: 390 });
  await challengeRun(friend);
  await owner.waitForFunction(() => document.querySelector('#sea-sled-inbox-badge')?.textContent === '1');
  const deadline = Date.now() + 10000;
  while (!pages.get(owner).packets.slice(beforeLive).some(event => event.type === 'sled-inbox'
    && event.inbox?.entries.some(entry => entry.version >= 2 && entry.unread))) {
    assert.ok(Date.now() < deadline, 'owner received the newer real private sled receipt');
    await owner.waitForTimeout(50);
  }
  assert.equal(await summary(owner).isVisible(), false, 'live unread updates cannot resurrect the dismissed card');
  await friend.context().close();
  await hiddenLifecycle(owner);
  assert.deepEqual(await unread(owner, room), { replies: 1, sled: 1 });
  assertNoAcknowledgement(owner);
  await owner.screenshot({ path: path.join(dir, 'dismissed-after-live-reconnect.png') });
  await owner.context().close();
  pass('explicit dismissal survives newer live receipt, visibility lifecycle and reconnect without losing unread state');

  const invited = await enter('Return owner', challengeUrl, { saved: ownerState });
  await panel(invited, 'sled-records');
  await invited.locator(action('sled-record-start')).waitFor({ state: 'visible' });
  assert.equal(await summary(invited).isVisible(), false, 'accepted invitation suppresses returning summary');
  await closePanel(invited);
  assert.equal(await summary(invited).isVisible(), false, 'closing invited activity does not reveal returning summary');
  await hiddenLifecycle(invited);
  assertNoAcknowledgement(invited);
  await invited.context().close();
  pass('accepted invitation keeps priority over ordinary returning news, including after close/reconnect');

  const cleared = await enter('Return owner', '/sea', { saved: ownerState });
  await readySummary(cleared);
  await cleared.locator('#sea-return-summary ' + action('return-summary-dismiss')).click();
  // Explicit fixture cleanup, after all no-auto-read checks, creates a real confirmed-zero return.
  await api(cleared, room, '/boats', { action: 'reply-read', threadId: thread.threadId });
  const { inbox } = await api(cleared, room, '/sled');
  await api(cleared, room, '/sled', { action: 'ack-results', receipts: inbox.entries.filter(entry => entry.unread).map(({ id, version }) => ({ id, version })) });
  assert.deepEqual(await unread(cleared, room), { replies: 0, sled: 0 });
  await cleared.context().close();
  const empty = await enter('Return owner', '/sea', { saved: ownerState });
  await summary(empty).waitFor({ state: 'visible' });
  assert.equal(await empty.locator(returnAction('boat-replies')).isVisible(), false);
  assert.equal(await empty.locator(returnAction('sled-inbox')).isVisible(), false);
  assert.equal(await empty.locator(returnAction('sled-records')).isVisible(), true, 'both confirmed zero counts offer the saved-record route');
  assertNoAcknowledgement(empty);
  await empty.locator(returnAction('sled-records')).click();
  await panel(empty, 'sled-records');
  await empty.locator(action('sled-record-share')).waitFor({ state: 'visible' });
  await closePanel(empty);
  await visibleFocus(empty);
  assert.equal(await summary(empty).isVisible(), false);
  assertNoAcknowledgement(empty);
  await empty.context().close();
  pass('both confirmed zero counts offer existing saved records without auto-read or repeated summary');

  const focusedOwner = await enter('Return owner', '/sea', { saved: ownerState, width: 1440, height: 900, touch: false });
  await summary(focusedOwner).waitFor({ state: 'visible' });
  await focusedOwner.locator(returnAction('sled-records')).waitFor({ state: 'visible' });
  assert.equal(await focusedOwner.locator('#sea-app').getAttribute('data-zone'), 'shore', 'persisted shore position keeps the next real landing clear');
  assert.deepEqual(await unread(focusedOwner, room), { replies: 0, sled: 0 });
  const acknowledgedInbox = await api(focusedOwner, room, '/sled');
  const acknowledgedVersion = Math.max(0, ...acknowledgedInbox.inbox.entries.map(entry => entry.version));
  await focusedOwner.locator(returnAction('sled-records')).focus();
  assert.equal(await focusedOwner.locator(returnAction('sled-records')).evaluate(element => element === document.activeElement), true);
  const beforeFocusedUpdate = pages.get(focusedOwner).packets.length;
  friend = await enter('Return friend', challengeUrl, { saved: friendState, width: 844, height: 390 });
  await challengeRun(friend);
  const focusedUpdateDeadline = Date.now() + 10000;
  while (!pages.get(focusedOwner).packets.slice(beforeFocusedUpdate).some(event => event.type === 'sled-inbox'
    && event.inbox?.entries.some(entry => entry.version > acknowledgedVersion && entry.unread))) {
    assert.ok(Date.now() < focusedUpdateDeadline, 'focused owner received the third real private challenge receipt');
    await focusedOwner.waitForTimeout(50);
  }
  await focusedOwner.waitForFunction(() => {
    const previous = document.querySelector('#sea-return-summary [data-return-action="sled-records"]');
    const next = document.querySelector('#sea-return-summary [data-return-action="sled-inbox"]');
    return previous?.hidden && next && !next.hidden && next === document.activeElement && next.getClientRects().length > 0;
  });
  assert.equal(await summary(focusedOwner).isVisible(), true, 'live replacement keeps the nonmodal summary visible');
  assert.deepEqual(await unread(focusedOwner, room), { replies: 0, sled: 1 });
  assertNoAcknowledgement(focusedOwner);
  await focusedOwner.screenshot({ path: path.join(dir, 'focused-record-replaced-by-live-result.png') });
  await friend.context().close();
  pass('a third real challenge replaces the focused records fallback with a visible focused result action without acknowledgement');

  await focusedOwner.locator('#sea-world').focus();
  assert.equal(await summary(focusedOwner).isVisible(), true, 'focusing the world alone does not consume returning news');
  await focusedOwner.keyboard.press('G');
  await focusedOwner.locator('#sea-emote-popover').waitFor({ state: 'visible' });
  assert.equal(await summary(focusedOwner).isVisible(), false, 'keyboard emote menu consumes the visible return summary');
  await focusedOwner.keyboard.press('Escape');
  await focusedOwner.locator('#sea-emote-popover').waitFor({ state: 'hidden' });
  assert.equal(await summary(focusedOwner).isVisible(), false, 'closing the keyboard emote menu does not resurrect returning news');
  const afterEmoteReplies = focusedOwner.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/boats') && response.request().postDataJSON()?.action === 'reply-list');
  const afterEmoteSled = focusedOwner.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/sled'));
  await focusedOwner.evaluate(() => {
    if (document.hidden) throw new Error('foreground refresh must not background/dismiss the summary');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await Promise.all([afterEmoteReplies, afterEmoteSled].map(async response => (await response).finished()));
  await focusedOwner.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  assert.equal(await summary(focusedOwner).isVisible(), false, 'fresh foreground counts do not resurrect news after the keyboard menu closes');
  assert.deepEqual(await unread(focusedOwner, room), { replies: 0, sled: 1 });
  assertNoAcknowledgement(focusedOwner);
  await focusedOwner.context().close();
  pass('PC G opens the emote menu and dismisses returning news; Escape closes it without resurrection or acknowledgement');

  assert.deepEqual(errors, [], 'zero page errors');
  assert.deepEqual(gpuErrors, [], 'zero shader errors');
  pass('zero page or shader errors; synthetic fixture content stayed in loopback storage');
  await writeFile(path.join(dir, 'results.json'), JSON.stringify({ passed: true, checks: log, errors, gpuErrors }, null, 2));
  console.log(dir);
} catch (error) {
  for (const [index, page] of browser.contexts().flatMap(context => context.pages()).entries()) {
    await page.screenshot({ path: path.join(dir, 'failure-' + index + '.png') }).catch(() => {});
    console.error('STATE', await page.evaluate(() => ({ root: { ...document.querySelector('#sea-app')?.dataset },
      summary: document.querySelector('#sea-return-summary')?.innerText,
      panel: document.querySelector('#sea-sheet-body')?.innerText,
      notice: document.querySelector('#sea-notice')?.textContent })).catch(() => null));
    console.error('RECENT GAME EVENTS', pages.get(page)?.packets.filter(event => /^(sled-|travel|snapshot)/.test(event.type))
      .slice(-8).map(event => ({ type: event.type, reason: event.reason, version: event.inbox?.entries?.[0]?.version })));
  }
  await writeFile(path.join(dir, 'results.json'), JSON.stringify({ passed: false, checks: log, error: error.message, errors, gpuErrors }, null, 2));
  throw error;
} finally {
  await browser.close();
}

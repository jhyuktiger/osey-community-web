import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';
import { isMeetInviteToken } from '../public/sea/meet-invite.js';

const app = readFileSync(new URL('../public/sea/app.js', import.meta.url), 'utf8');
const token = '0fd88926-39d6-4fe8-aebb-b98b3d1088c8';

function fixture() {
  const dom = Object.fromEntries(['#sea-meet-status', '[data-action="create-meet"]', '#sea-invite-link', '[data-action="copy-invite"]', '[data-action="native-share"]']
    .map(key => [key, { disabled: false, value: '', setAttribute() {} }]));
  const pose = { x: 2, z: 5 };
  const sent: { type: string; requestId: string }[] = [];
  let now = 1000;
  let click: (event: { target: { closest: (selector: string) => { dataset: { action: string } } | null } }) => Promise<void>;
  const context = createContext({
    URL, Date: { now: () => now }, location: new URL('https://osey.example/sea'), greeting: 'rest', roomId: 'beach-one', me: { id: 'guest-one' },
    panel: 'invite', ready: true, connected: true, destroyed: false, saving: false,
    meetLinkSelected: false, meetInvite: null, meetRequest: null, meetTimer: null, meetExpiryTimer: null, photoBooth: null,
    crypto: { randomUUID: () => `request-${sent.length + 1}` },
    WebSocket: { OPEN: 1 }, socket: { readyState: 1, send: (value: string) => sent.push(JSON.parse(value)) },
    isMeetInviteToken, setTimeout() {}, clearTimeout() {}, sendPose() {},
    $: (selector: string) => dom[selector] || {},
    sheetBody: { replaceChildren() {} }, sheetFooter: { querySelector: (selector: string) => dom[selector], replaceChildren() {} },
    world: { getPosition: () => pose, getPose: () => pose, setControlsLocked() {}, setPaused() {} },
    root: { dataset: {}, addEventListener: (_type: string, listener: typeof click) => { click = listener; } },
    cover: {}, chrome: {}, document: { activeElement: null, hidden: false },
    harborAudio: { play() {} }, panelScope: { advance() {}, capture: () => () => true },
    exitOpen: () => false, skippingOpen: () => false, stargazing: false, waitingForSled: () => true,
    ownSled: () => false, sledRequest: null, sledLocked: () => true, worldControlsLocked: () => true,
    rememberComposeDraft() {}, disposeMuseum() {}, resumeIncomingExperienceSoon() {},
    dismissReturnSummary() {}, suppressDockGuidance() {}, mining: { cancel() {} }, closeCameraMenu() {}, closeChatMenu() {},
    emoteMenu: null, requestAnimationFrame() {}, stopWalking() {}, renderPanel: () => context.refreshMeetInvite(),
  });
  for (const [start, end] of [
    ['function closePanel(', 'function paragraph('],
    [app.includes('function isCurrentMeetSpot(') ? 'function isCurrentMeetSpot(' : 'function inviteUrl(', 'function refreshVerification('],
    ['function shareableInviteUrl(', "root.addEventListener('input',"],
  ]) {
    const from = app.indexOf(start), to = app.indexOf(end, from);
    assert.ok(from >= 0 && to > from);
    runInContext(app.slice(from, to), context);
  }
  const press = (action: string) => click({ target: { closest: selector => selector === '[data-action]' ? { dataset: { action } } : null } });
  const reply = (requestId = sent.at(-1)?.requestId) => context.receiveMeetReply({ type: 'meet-created', requestId, token, expiresAt: now + 60000 });
  const shown = () => new URL(dom['#sea-invite-link'].value).searchParams.get('meet');
  const expire = () => { now += 60001; };
  return { context, pose, press, reply, shown, sent, expire, input: dom['#sea-invite-link'] };
}

test('reopening a sled invitation in the same spot keeps the pending request and reuses its live link', async () => {
  const f = fixture();
  await f.press('sled-invite');
  assert.equal(f.input.disabled, true);
  f.context.closePanel(false);
  await f.press('sled-invite');
  assert.equal(f.sent.length, 1, 'quick reopening must not hit the room creation cooldown');
  assert.equal(f.input.disabled, true, 'keep sharing disabled until the pending reply arrives');
  f.context.closePanel(false);
  f.reply();
  await f.press('sled-invite');
  assert.equal(f.sent.length, 1, 'a reply received with the sheet closed is still usable');
  assert.equal(f.shown(), token);
  assert.equal(new URL(f.context.shareableInviteUrl()).searchParams.get('meet'), token);
  f.context.closePanel(false);
  f.context.sledLocked = () => false;
  await f.press('invite');
  assert.equal(f.shown(), null, 'the general beach invite does not expose a cached spot');
  await f.press('create-meet');
  assert.equal(f.sent.length, 1, 'deliberately selecting the current spot reuses its live link');
  assert.equal(f.shown(), token);
});

test('an old spot link survives a failed refresh and is never shared after the host moves or changes room', async () => {
  const f = fixture();
  await f.press('sled-invite');
  f.reply();
  await f.press('create-meet');
  f.context.receiveMeetReply({ type: 'meet-error', requestId: f.sent.at(-1)?.requestId, reason: 'rate' });
  assert.equal(f.shown(), token, 'a rate-limited refresh keeps the live link');
  f.pose.x += 2;
  assert.equal(f.context.shareableInviteUrl(), null, 'a stale link already on screen cannot be shared');
  f.context.closePanel(false);
  await f.press('sled-invite');
  assert.equal(f.sent.length, 3, 'a different spot needs its own request');
  f.reply();
  f.context.closePanel(false);
  f.context.roomId = 'beach-two';
  await f.press('sled-invite');
  assert.equal(f.sent.length, 4, 'a new room cannot reuse a spot token');
  assert.equal(f.input.disabled, true);
  f.reply();
  f.context.closePanel(false);
  f.expire();
  await f.press('sled-invite');
  assert.equal(f.sent.length, 5, 'an expired link is recreated even if its expiry timer was suspended');
  assert.equal(f.input.disabled, true);
});
